import { Injectable } from "@angular/core";
import { ApiError } from "../api";

/**
 * Runs the loaders that a newer call of the same loader supersedes. A call that a newer call supersedes publishes nothing and
 * joins the newer call's result through `newest()`, so a foreground reload during a live reconcile neither fails it nor
 * acknowledges it early.
 */
@Injectable({ providedIn: "root" })
export class NewestLoads {
  private readonly latest = new Map<string, Promise<boolean>>();
  private reporter: ((error: unknown) => void) | undefined;
  private errorClearer: (() => void) | undefined;
  private disposed: () => boolean = () => false;

  /** The shell sets once how errors are reported and when everything is torn down. */
  configure(options: { report: (error: unknown) => void; clearError: () => void; isDisposed: () => boolean }) {
    if (this.reporter) throw new Error("NewestLoads is already configured.");
    this.reporter = options.report;
    this.errorClearer = options.clearError;
    this.disposed = options.isDisposed;
  }

  /** Reports a load failure to the shell; an error that nobody would hear must not vanish, so it throws before `configure`. */
  report(error: unknown) {
    if (!this.reporter) throw new Error("NewestLoads is not configured.");
    this.reporter(error);
  }

  /** Clears the shell's current error for loaders whose existing behavior did so at start. */
  clearError() {
    if (!this.errorClearer) throw new Error("NewestLoads is not configured.");
    this.errorClearer();
  }

  /**
   * Runs one call of a loader. With no newer call (the epoch was bumped by a clear, a close or a teardown) `newest()` yields
   * `whenAlone`.
   */
  run(name: string, run: (newest: (error?: unknown) => Promise<boolean>) => Promise<boolean>, whenAlone = false): Promise<boolean> {
    let call!: Promise<boolean>;
    const newest = (error?: unknown) => {
      // A 401 is session-wide: report it even from a superseded call.
      if (error instanceof ApiError && error.status === 401) {
        this.report(error);
        return Promise.resolve(false);
      }
      const latest = this.latest.get(name);
      return this.disposed() || !latest || latest === call ? Promise.resolve(whenAlone) : latest;
    };
    call = run(newest);
    this.latest.set(name, call);
    return call;
  }
}
