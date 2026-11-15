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
      let armer: (() => void) | null = null;
      return {
        now: () => clock.now(),
        /** A boundary passed or the tab came back: selectors that read the time recompute. */
        ticked() {
          patchState(store, { tick: store.tick() + 1 });
        },
        /** Re-arms the boundary timer. The shell installs the function until the timer moves into the store (roadmap step 4). */
        arm() {
          armer?.();
        },
        installArm(fn: () => void) {
          if (armer) throw new Error("The clock arm is already installed.");
          armer = fn;
        },
      };
    }),
  );
}
