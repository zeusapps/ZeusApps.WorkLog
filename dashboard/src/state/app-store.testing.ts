import { TestBed } from "@angular/core/testing";
import { patchState } from "@ngrx/signals";
import { unprotected } from "@ngrx/signals/testing";
import { ChangeActivity, Catalog } from "../models";
import { AppStore } from "./app-store";
import { LiveSyncService } from "./live-sync";
import type { LiveDomain, RevisionSnapshot } from "../live-updates";
import { DASHBOARD_CLOCK } from "./with-clock";
import { ViewName } from "./with-view-state";

/**
 * The test seam for the store: specs seed state the intents do not offer (no production intent exists for them) and replace the
 * time source here, and nowhere else.
 */
export function seed(patch: {
  preferences?: import("../models").Preferences;
  theme?: "dark" | "light";
  editor?: import("../models").EditorPreset;
  catalog?: Catalog | null;
  selectedRepos?: string[] | null;
  view?: ViewName;
  navigationEpoch?: number;
  activity?: ChangeActivity[];
  activityScope?: string | null;
  activityKey?: string;
  ongoing?: import("../models").Row[];
  unlinked?: import("../models").Entry[];
  unlinkedTruncated?: boolean;
  ongoingQuery?: import("../models").TimelineQuery | null;
  ongoingScope?: string | null;
  boardFilter?: string;
  boardOrder?: string[];
  boardAnnouncement?: string;
  dragged?: { key: string; stage: import("../board").Stage } | null;
  dropMark?: { key: string; after: boolean } | null;
  expandedCards?: ReadonlySet<string>;
  inboxScope?: import("../reviews").ReviewScope;
  timezone?: string;
  dailyDay?: string | null;
  historyTimeline?: import("../models").Timeline | null;
}) {
  patchState(unprotected(TestBed.inject(AppStore)), patch);
}

/** Replaces the catalog by a function of the current one. */
export function updateCatalog(update: (catalog: Catalog | null) => Catalog | null) {
  const store = TestBed.inject(AppStore);
  patchState(unprotected(store), { catalog: update(store.catalog()) });
}

/** Moves the navigation epoch as a navigation would, without changing the view. */
export function bumpNavigationEpoch() {
  TestBed.inject(AppStore).invalidateNavigation();
}

/** Replaces the time source for the rest of the test: the same instant reaches every reader. */
export function setNow(now: () => Date) {
  TestBed.inject(DASHBOARD_CLOCK).now = now;
}

/** Seeds the live revision baseline for a test without exposing writable service fields to test cases. */
export function seedLiveSnapshot(journal: number | undefined, digests?: number) {
  TestBed.inject(LiveSyncService).seedSnapshot(journal, digests);
}

/** Seeds an already-applied service revision for tests of the transport/controller boundary. */
export function seedLiveRevision(snapshot: RevisionSnapshot) {
  const sync = TestBed.inject(LiveSyncService);
  sync.revisionTracker.accept(snapshot);
  sync.revisionTracker.markApplied(snapshot.instance, snapshot, ["catalog", "documents", "journal", "digests", "reads"] satisfies LiveDomain[]);
  sync.seedSnapshot(snapshot.journal, snapshot.digests);
}

/**
 * Registers no-op parts for the refresh slots the shell (`App`) still owns, so that a spec of a slice can run the declared jobs
 * without the shell. The slots the slices own (activity, daily-digest, search) are registered by the store itself. When the shell gives
 * a slot up, remove it here.
 */
export function registerShellParts() {
  const sync = TestBed.inject(LiveSyncService);
  const slot = (name: "catalog-and-reader" | "reviews" | "read-summary" | "open-read-baseline" | "journal-view", part: string, scope?: () => string | null) =>
    sync.register({ name, part, ...(scope ? { scope } : {}), run: () => Promise.resolve(true) });
  slot("catalog-and-reader", "shell", () => "s");
  slot("reviews", "shell", () => "s");
  slot("read-summary", "shell", () => "s");
  slot("open-read-baseline", "shell", () => "s");
  slot("journal-view", "detail");
}

/** The time source object, for spying. */
export function clockSource() {
  return TestBed.inject(DASHBOARD_CLOCK);
}
