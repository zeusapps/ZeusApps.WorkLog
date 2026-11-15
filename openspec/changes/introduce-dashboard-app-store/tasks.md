# Tasks

## Start here

This change can be started from a fresh context. Everything needed is in this folder plus the paths below.

- **Read in order:**
  1. [proposal.md](proposal.md)
  2. [design.md](design.md), including its decision record
  3. this file
  4. the roadmap's [shared decisions](../../../docs/roadmaps/dashboard-modernization.md#shared-decisions); decision 3 there is replaced by this change
  5. the source findings ANALYSIS-021 to 024 in [step 1's final analysis](../archive/2026-11-14-extract-dashboard-shell-and-archive/reports/analysis-002.md)
- **Baseline:** local `main` at `501cc8f`. It is 5 commits ahead of `origin/main` and not pushed, by the user's choice: that work ships with the next release, together with this program. Do not push. Create a change branch from `main` before the first checkpoint commit.
- **Line references** in the design and in this file are valid at `501cc8f`. Re-locate them by symbol name if they have moved.
- **Commands:** see "Validation" in `.agents/roles/project-facts.md`.
  - Unit tests and the build run in `dashboard/` (`npm test`, `npm run build`).
  - Browser acceptance is `npm run test:e2e --prefix dashboard` against the Release build. It runs both suites, `e2e/dashboard.spec.ts` and `e2e/c06-realtime.spec.ts`.
- **Review plan:** this follows the user's choice for step 1, which skips intermediate reviews. Implement every task group, then run one final review by both QA and code analysis, and allow checkpoint commits on the change branch. Confirm this with the user at the start of apply. If they want the workflow default, review each task group at milestone depth.
- **Out of scope:** the deferred items ORCH-005, ANALYSIS-031/033-036 and QA-001-004 from earlier changes. Do not reopen them.

## 1. Baseline and dependency

- [x] 1.1 Record the baseline before any edit: in `dashboard/`, run `npm test`, `npm run build` (keep the bundle sizes) and `npm run test:e2e --prefix dashboard` against the Release build. Verify by saving the results and sizes under the change's evidence paths.
- [x] 1.2 Add `@ngrx/signals` `21.1.1` as an exact pin in `dashboard/package.json` and update the lockfile. Verify that `npm ci`, `npm run build` and `npm test` pass with no other change.

## 2. App store and converted slices

- [x] 2.1 Add `state/app-store.ts`, the `withDisplay`, `withCatalog`, `withClock` (`tick`, `ticked`, `now`, `arm`, and the `DASHBOARD_CLOCK` token) and `withViewState` (`navigated`, `invalidateNavigation`) slices, and the `state/app-store.testing.ts` helper (design decisions 1, 2, 4 and 8). Verify with slice specs, including that state is protected outside the intents and that the epoch increments only through the intents.
- [x] 2.2 Point `App` and `ArchiveView` at `AppStore`.
  - Same-instance read aliases, `selectionEpoch` as a getter, every write through an intent, and `App.now` reading the clock token.
  - Delete `CatalogStore` and `DisplayFormat`, and retarget their specs to the slice specs.
  - Retarget the `app.*.spec.ts` setup lines through the helper.
  - Verify that `npm test` passes with retargeting-only edits, and that a grep finds no `.set(` on store aliases in specs outside the helper.

## 3. Live sync and activity

- [x] 3.1 Add `state/refresh-jobs.ts` and reshape `LiveSyncService.register` to declared slots, with per-part scope segments, unknown-name/part/duplicate errors, the unregistered-slot check on first reconcile, and `contextFor` reading the navigation epoch (design decision 5). Verify with `live-sync.spec.ts` cases for queue order, part order independent of registration order, byte-identical single-segment tokens, `null`-segment skipping and each error.
- [x] 3.2 Add `NewestLoads` and the `refresh` / `activate` intents (design decisions 6 and 7).
  - Move `App`'s 7 loaders onto `NewestLoads`.
  - Have `refreshDaily`, `queueDailyRefresh` and `activateLiveScope` call the intents.
  - Narrow `LiveSyncHost` to `report`, `authorizationLost` and `authorizationRestored`.
  - Verify by moving the "yields to the newest call" assertions into a `newest-loads.spec.ts`, and that a grep finds no `liveSync.revisionTracker` or `liveSync.liveConnection` left in those three methods.
- [x] 3.3 Convert `ActivityStore` into `withActivity`, using `withLiveRefresh` for its journal-view part, the view-state slice for `historyOpen`, `clock.arm()` for `loaded`, and `NewestLoads` in place of the host. Delete `ActivityHost`, and move `App`'s own registrations onto declared slots. Verify that `activity-store.spec.ts` is retargeted to `with-activity.spec.ts`, and that `app.reliability.spec.ts` and `app.live-status.spec.ts` pass with retargeting-only edits.

## 4. Acceptance and roadmap

- [x] 4.1 Run `npm test`, `npm run build` (within the existing budgets, with the size difference against 1.1 recorded) and both Playwright suites unchanged. Verify that all pass, and that `c06-realtime.spec.ts` also passes on a repeat run.
- [x] 4.2 Update `docs/roadmaps/dashboard-modernization.md`:
  - replace shared decision 3 with the store decision;
  - add the step 1b row, linking this change;
  - note that step 2 passes the board to `DailyView` as an input, and that the board selector comes with `withOngoingData` in step 4;
  - replace "Carried into step 2" with what is left after this change (the remaining ANALYSIS-022 items for step 5, and the clock timer and remaining host hooks with their steps).

  List in the change notes the aliases and hooks still on `App`. Verify that the final QA and code-analysis review accepts the change, and that step 1b is marked done.
