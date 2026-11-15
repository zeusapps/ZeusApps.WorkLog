import { computed } from "@angular/core";
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from "@ngrx/signals";

export type ViewName = "ongoing" | "history" | "archive" | "daily";

/** The current view and the navigation epoch. Only route handling writes either. */
export function withViewState() {
  return signalStoreFeature(
    withState({ view: "ongoing" as ViewName, navigationEpoch: 0 }),
    withComputed((store) => ({
      /** History does not show activity, so nothing is loaded for it. */
      historyOpen: computed(() => store.view() === "history"),
    })),
    withMethods((store) => ({
      /** A navigation: the epoch moves and the view changes in one step, as route handling did. */
      navigated(view: ViewName) {
        patchState(store, { navigationEpoch: store.navigationEpoch() + 1, view });
      },
      /** Supersedes every navigation-scoped load for good (teardown). */
      invalidateNavigation() {
        patchState(store, { navigationEpoch: store.navigationEpoch() + 1 });
      },
    })),
  );
}
