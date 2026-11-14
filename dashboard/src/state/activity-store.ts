import { inject, Injectable, signal } from "@angular/core";
import { api } from "../api";
import { activityFor } from "../archive";
import { Change, ChangeActivity } from "../models";
import { CatalogStore } from "./catalog-store";
import { LiveSyncService } from "./live-sync";

/** What only the dashboard shell can answer or do for the activity store. */
export interface ActivityHost {
  /** Runs one call of a loader that a newer call of the same loader supersedes (see `App.joined`). */
  joined(name: string, run: (newest: (error?: unknown) => Promise<boolean>) => Promise<boolean>): Promise<boolean>;
  report(error: unknown): void;
  /** Whether History is open: it does not show activity, so nothing is loaded for it. */
  historyOpen(): boolean;
  /** The activity changed, so the quiet indicators and the clock boundaries move. */
  loaded(): void;
}

/** First and latest recorded observation of every change name in the selected repositories. */
@Injectable({ providedIn: "root" })
export class ActivityStore {
  private readonly catalogStore = inject(CatalogStore);
  private readonly liveSync = inject(LiveSyncService);
  readonly activity = signal<ChangeActivity[]>([]);
  /** The repository selection (as JSON) the loaded activity covers; null until the first load. */
  readonly scope = signal<string | null>(null);
  private key = "";
  private epoch = 0;
  private host?: ActivityHost;

  attach(host: ActivityHost) {
    this.host = host;
  }

  /** Registers the activity part of the journal view refresh with live sync. */
  registerRefresh() {
    this.liveSync.register({
      name: "journal-view",
      depends: ["journal"],
      run: () => (this.host!.historyOpen() ? Promise.resolve(true) : this.load()),
    });
  }

  /** Whether the recorded activity covers the current repository selection. */
  ready() {
    const scope = this.scope();
    return scope !== null && (scope === "[]" || scope === JSON.stringify(this.catalogStore.selectedRepos() ?? []));
  }

  activityFor(change: Change) {
    return activityFor(change, this.activity());
  }

  /**
   * Loads the recorded activity of the selected repositories for the Archive view and the quiet indicators of Ongoing work.
   * Skipped while History is open, and when neither the journal nor the selection moved since the last load.
   */
  async load() {
    if (this.host!.historyOpen()) return true;
    const repositories = this.catalogStore.selectedRepos() ?? [];
    const key = this.liveSync.journalSnapshot + "|" + JSON.stringify(repositories);
    if (key === this.key) return true;
    return this.host!.joined("activity", (newest) => this.loadNow(newest, repositories, key));
  }

  private async loadNow(newest: (error?: unknown) => Promise<boolean>, repositories: readonly string[], key: string) {
    const epoch = ++this.epoch;
    try {
      const list = await api<ChangeActivity[]>("activity/changes", { repositories });
      if (epoch !== this.epoch) return newest();
      this.activity.set(list);
      this.scope.set(JSON.stringify(repositories));
      this.key = key;
      this.host!.loaded();
      return true;
    } catch (error) {
      if (epoch !== this.epoch) return newest(error);
      this.host!.report(error);
      return false;
    }
  }
}
