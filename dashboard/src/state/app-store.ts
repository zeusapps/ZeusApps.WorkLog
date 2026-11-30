import { inject, InjectionToken, Injector } from "@angular/core";
import { signalStore } from "@ngrx/signals";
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
import { withPreferences } from "./with-preferences";
import { withReviewState } from "./with-review-state";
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
  withPreferences(),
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
