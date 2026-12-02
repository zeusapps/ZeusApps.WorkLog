import { inject, InjectionToken, Injector } from "@angular/core";
import { signalStore, signalStoreFeature, type } from "@ngrx/signals";
import { withActivity } from "./with-activity";
import { withCatalog } from "./with-catalog";
import { withClock } from "./with-clock";
import { withDaily } from "./with-daily";
import { withDailyPresentation } from "./with-daily-presentation";
import { withDisplay } from "./with-display";
import { withFeedback } from "./with-feedback";
import { withHistory } from "./with-history";
import { withOngoingData } from "./with-ongoing-data";
import { withSearch } from "./with-search";
import { withSession } from "./with-session";
import { withReviewState } from "./with-review-state";
import { withDetail } from "./with-detail";
import { withReader } from "./with-reader";
import type { Catalog, Change, Preferences, ReviewList, TimelineQuery } from "../models";
import type { ViewName } from "./with-view-state";

/** Keep the root store's feature list within its type overload while preserving reader-before-detail dependencies. */
function withReaderAndDetail() {
  return signalStoreFeature(
    {
      state: type<{
        selectedRepos: string[] | null;
        boardOrder: string[];
        dailyFormat: "text" | "markdown";
        dailyLinks: boolean;
        catalog: Catalog | null;
        inbox: ReviewList | null;
        readSummary: Record<string, string>;
        sessionIsDisposed: boolean;
        navigationEpoch: number;
        view: ViewName;
        historyQuery: TimelineQuery | null;
        ongoingQuery: TimelineQuery | null;
        timezone: string;
      }>(),
      props: type<{ filteredChanges: import("@angular/core").Signal<Change[]> }>(),
      methods: type<{
        historyPreference(): Preferences["history"];
        fitBoardOrder(order: string[]): void;
        reportError(error: unknown): void;
        notify(message: string): void;
        catalogLoaded(catalog: Catalog): void;
        noteReadFingerprint(key: string, fingerprint: string): void;
        loadReviews(): Promise<boolean>;
        sessionDisposed(): boolean;
        repositoryLabel(repository: string): string;
        formatDate(value: string): string;
        formatTime(value: string): string;
        statusLabel(value: string): string;
        day(value: string): string;
      }>(),
    },
    withReader(),
    withDetail(),
  );
}
import { withTimeRefresh } from "./with-time-refresh";
import { withViewState } from "./with-view-state";

/**
 * The dashboard's one state tree. Each feature adds a slice: state, computed selectors and the intent methods that are the only
 * writers of that state (state is protected, so nothing else can patch it). The composition order is the dependency graph: a slice
 * that reads another one declares it as input and comes after it.
 */
export const AppStore = signalStore(
  { providedIn: "root" },
  withDisplay(),
  withCatalog(),
  withClock(),
  withViewState(),
  withFeedback(),
  withActivity(),
  withDaily(),
  withHistory(),
  withOngoingData(),
  withDailyPresentation(),
  withTimeRefresh(),
  withSearch(),
  withSession(),
  withReviewState(),
  withReaderAndDetail(),
);
export type AppStore = InstanceType<typeof AppStore>;

/** The injected store instance, for the features whose closures must see it rather than the store under construction. */
const APP_STORE_SELF: InjectionToken<object> = new InjectionToken<object>("APP_STORE_SELF", {
  providedIn: "root",
  factory: () => inject(AppStore),
});

/**
 * The one way to reach the injected store instance from inside a slice. Call it in an injection context (a `withMethods` or
 * `withHooks` factory); the returned function resolves the instance on each call, when the store is complete, so a method replaced
 * on it (a spec's spy) is the one that runs. Nothing else resolves `APP_STORE_SELF`.
 */
export function injectStoreSelf<T>(): () => T {
  const injector = inject(Injector);
  return () => injector.get(APP_STORE_SELF) as T;
}
