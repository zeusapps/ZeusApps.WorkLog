import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { NewestLoads } from "./newest-loads";

afterEach(() => TestBed.resetTestingModule());

function deferred() {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>((r) => (resolve = r));
  return { promise, resolve };
}

describe("NewestLoads", () => {
  it("yields to the newest call: a superseded call publishes nothing and joins the newer call's result", async () => {
    const loads = TestBed.inject(NewestLoads);
    const gate = deferred();
    let supersededJoined: Promise<boolean> | undefined;
    const first = loads.run("a", (newest) => gate.promise.then(() => (supersededJoined = newest())));
    const second = loads.run("a", async () => true);
    gate.resolve(true);
    expect(await second).toBe(true);
    expect(await first).toBe(true);
    expect(supersededJoined).toBe(second);
  });

  it("yields whenAlone when no newer call exists, and false by default", async () => {
    const loads = TestBed.inject(NewestLoads);
    expect(await loads.run("a", (newest) => newest())).toBe(false);
    expect(await loads.run("b", (newest) => newest(), true)).toBe(true);
  });

  it("keeps separate names independent", async () => {
    const loads = TestBed.inject(NewestLoads);
    const gate = deferred();
    const a = loads.run("a", (newest) => gate.promise.then(() => newest()));
    await loads.run("b", async () => true);
    gate.resolve(true);
    expect(await a).toBe(false);
  });

  it("reports a 401 even from a superseded call, and fails it", async () => {
    const loads = TestBed.inject(NewestLoads);
    const report = vi.fn();
    loads.configure({ report, clearError: vi.fn(), isDisposed: () => false });
    const error = new ApiError("no", 401);
    expect(await loads.run("a", async (newest) => { await Promise.resolve(); return newest(error); })).toBe(false);
    expect(report).toHaveBeenCalledWith(error);
    report.mockClear();
    expect(await loads.run("a", async (newest) => { await Promise.resolve(); return newest(new Error("other")); }, true)).toBe(true);
    expect(report).not.toHaveBeenCalled();
  });

  it("yields whenAlone after teardown even when a newer call exists", async () => {
    const loads = TestBed.inject(NewestLoads);
    let disposed = false;
    loads.configure({ report: vi.fn(), clearError: vi.fn(), isDisposed: () => disposed });
    const gate = deferred();
    const first = loads.run("a", (newest) => gate.promise.then(() => newest()), true);
    void loads.run("a", () => new Promise<boolean>(() => undefined));
    disposed = true;
    gate.resolve(true);
    expect(await first).toBe(true);
  });

  it("fails loudly when it is configured twice, and when an error is reported before it is configured", () => {
    const loads = TestBed.inject(NewestLoads);
    expect(() => loads.report(new Error("lost"))).toThrow("NewestLoads is not configured.");
    const report = vi.fn();
    loads.configure({ report, clearError: vi.fn(), isDisposed: () => false });
    expect(() => loads.configure({ report: vi.fn(), clearError: vi.fn(), isDisposed: () => false })).toThrow("NewestLoads is already configured.");
    const error = new Error("kept");
    loads.report(error);
    expect(report).toHaveBeenCalledWith(error);
  });

  it("fails a 401 joined through newest() before configuration instead of dropping it", async () => {
    const loads = TestBed.inject(NewestLoads);
    await expect(loads.run("a", async (newest) => newest(new ApiError("no", 401)))).rejects.toThrow("NewestLoads is not configured.");
  });
});
