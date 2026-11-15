import { TestBed } from "@angular/core/testing";
import { patchState } from "@ngrx/signals";
import { unprotected } from "@ngrx/signals/testing";
import { ChangeActivity, Catalog } from "../models";
import { AppStore } from "./app-store";
import { DASHBOARD_CLOCK } from "./with-clock";
import { ViewName } from "./with-view-state";

/**
 * The test seam for the store: specs seed state the intents do not offer (no production intent exists for them) and replace the
 * time source here, and nowhere else.
 */
export function seed(patch: {
  catalog?: Catalog | null;
  selectedRepos?: string[] | null;
  view?: ViewName;
  navigationEpoch?: number;
  activity?: ChangeActivity[];
  activityScope?: string | null;
  activityKey?: string;
  timezone?: string;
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

/** The time source object, for spying. */
export function clockSource() {
  return TestBed.inject(DASHBOARD_CLOCK);
}
