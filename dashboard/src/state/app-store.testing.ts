import { TestBed } from "@angular/core/testing";
import { patchState } from "@ngrx/signals";
import { unprotected } from "@ngrx/signals/testing";
import { ChangeActivity, Catalog } from "../models";
import { AppStore } from "./app-store";
import { DashboardCoordinator } from "../dashboard-coordinator";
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
  selectedChange?: import("../models").Change | null;
  documentFilter?: string;
  mobileDocumentNavigationOpen?: boolean;
  copies?: import("../models").Change[];
  copyPath?: string;
  document?: import("../models").DocumentContent | null;
  html?: import("@angular/platform-browser").SafeHtml;
  headings?: import("../markdown").Heading[];
  reviews?: import("../markdown").Review[];
  documentLoading?: boolean;
  baseline?: import("../models").ReadBaseline | null;
  readMarks?: import("../diff").ReadMarks | null;
  removedComments?: import("../markdown").Review[];
  changeCount?: number;
  changePosition?: number;
  editingReview?: (import("../markdown").Review & { revision: string }) | null;
  deletingReview?: (import("../markdown").Review & { revision: string }) | null;
  sourceView?: boolean;
  selection?: import("../models").Selection | null;
  comment?: string;
  commentStatus?: string;
  readerCopyFallback?: string;
  saving?: boolean;
  activity?: ChangeActivity[];
  activityScope?: string | null;
  activityKey?: string;
  ongoing?: import("../models").Row[];
  unlinked?: import("../models").Entry[];
  unlinkedTruncated?: boolean;
  ongoingQuery?: import("../models").TimelineQuery | null;
  historyQuery?: import("../models").TimelineQuery | null;
  ongoingScope?: string | null;
  boardFilter?: string;
  boardOrder?: string[];
  boardAnnouncement?: string;
  dragged?: { key: string; stage: import("../board").Stage } | null;
  dropMark?: { key: string; after: boolean } | null;
  expandedCards?: ReadonlySet<string>;
  inboxScope?: import("../reviews").ReviewScope;
  inbox?: import("../models").ReviewList | null;
  readSummary?: import("../models").ReadSummary["entries"];
  timezone?: string;
  dailyDay?: string | null;
  historyFrom?: string;
  historyTo?: string;
  historyTimeline?: import("../models").Timeline | null;
  detail?: (Partial<import("../models").Row> & { id: string; title: string; repository: string }) | null;
  detailDay?: string | null;
  detailQuery?: import("../models").TimelineQuery | null;
  detailSnapshot?: number | null;
  observations?: import("../models").Entry[];
  observationNext?: number | null;
  observationTotal?: number;
  detailLoading?: boolean;
  markdownBusy?: boolean;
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

/** Seeds the coordinator's post-start data boundary without adding a production setter. */
export function seedCoordinatorDataLoaded() {
  (TestBed.inject(DashboardCoordinator) as unknown as { dataLoaded: boolean }).dataLoaded = true;
}

/** The time source object, for spying. */
export function clockSource() {
  return TestBed.inject(DASHBOARD_CLOCK);
}
