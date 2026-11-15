import { inject, InjectionToken } from "@angular/core";
import { signalStore } from "@ngrx/signals";
import { withActivity } from "./with-activity";
import { withCatalog } from "./with-catalog";
import { withClock } from "./with-clock";
import { withDisplay } from "./with-display";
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
  withActivity(),
);
export type AppStore = InstanceType<typeof AppStore>;

/** The injected store instance, for the features whose closures must see it rather than the store under construction. */
export const APP_STORE_SELF: InjectionToken<object> = new InjectionToken<object>("APP_STORE_SELF", {
  providedIn: "root",
  factory: () => inject(AppStore),
});
