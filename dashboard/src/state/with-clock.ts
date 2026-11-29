import { inject, InjectionToken } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";

/** The replaceable time source. Specs set `now` on the object that the root token holds. */
export interface DashboardClock {
  now: () => Date;
}

export const DASHBOARD_CLOCK = new InjectionToken<DashboardClock>("DASHBOARD_CLOCK", {
  providedIn: "root",
  factory: () => ({ now: () => new Date() }),
});

/**
 * The clock tick that time-dependent selectors read, and the time source behind `now()`.
 * `now` is not state: it must follow the real time between ticks, as the loaders read it. A selector depends on time by reading
 * `tick()` and then calling `now()`.
 */
export function withClock() {
  return signalStoreFeature(
    withState({ tick: 0 }),
    withMethods((store, clock = inject(DASHBOARD_CLOCK)) => {
      return {
        now: () => clock.now(),
        /** A boundary passed or the tab came back: selectors that read the time recompute. */
        ticked() {
          patchState(store, { tick: store.tick() + 1 });
        },
      };
    }),
  );
}
