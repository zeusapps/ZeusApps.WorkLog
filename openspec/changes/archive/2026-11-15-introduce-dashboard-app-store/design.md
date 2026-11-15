# Design

The motivation is in [proposal.md](proposal.md). The shared decisions are in the [roadmap](../../../../docs/roadmaps/dashboard-modernization.md#shared-decisions), and all of them except decision 3 still apply: frozen behavior, state before views, child components, aliases, the boundary rule, view state surviving switches, tests moving with behavior, and the SCSS rules. This document covers only step 1b.

## Decision record (2026-11-15)

These are the user's decisions from the explore discussion that preceded this change. They are settled, so don't reopen them during apply.

- **One global state tree, with features adding slices.** Selectors project the tree for views, and features add their slices. The user's reason is long-run maintainability. This reverses the roadmap's shared decision 3, "no state library".
- **Intent methods, not actions/reducers** (option B over classic `@ngrx/store`). See decision 1 for the reasoning.
- **A separate step 1b before Daily.** The pattern is proven on the three small step 1 stores (about 155 lines) before any further view moves. This was chosen over folding it into step 2.
- **The board stays out of step 2.** The board's inputs are tied to the paged timeline load, the shared journal-view job, preferences persistence (the 64 KiB rank trimming) and the clock arming. So step 2 passes the board to `DailyView` as an input (shared decision 6). The board becomes a cross-slice selector when `withOngoingData` arrives in step 4. Task 4.2 records this in the roadmap.

Two points refine what was discussed, based on the code:
- **The clock stores a tick, not the current time** (decision 4).
- **Several parts per job already exist from step 1.** What this change adds is declared part order and per-part scopes (decision 5).

## Context

- **The step 1 stores** (`dashboard/src/state/`) are `@Injectable({ providedIn: "root" })` classes with public `signal()` fields.
  - `CatalogStore`: `catalog`, `selectedRepos`, and `inScope` / label methods.
  - `ActivityStore`: `activity`, `scope`, and `load` / `activityFor`, plus an `ActivityHost`.
  - `DisplayFormat`: a `timezone` signal and the format methods.
  - **Writers:** `App` writes `selectedRepos` 5 times, `catalog` 2 times and `timezone` once. The specs write `catalog` / `selectedRepos` about 30 times and `app.view` about 40 times.
- **`LiveSyncService.register`** (`live-sync.ts:130`) has these properties:
  - It creates a job the first time a name is registered, so queue order is first-registration order.
  - It appends parts in call order and accepts exactly one scope per job.
  - A job with no scope is silently never queued (ANALYSIS-021).
  - `App.registerRefreshes` (`app.ts:456`) sequences everything, and calls `activityStore.registerRefresh()` between journal-view's view part and its detail part. That is how the part order view, activity, detail comes about.
- **Host hooks.**
  - `LiveSyncHost` provides `selectionEpoch`, `now`, `report`, `authorizationLost` and `authorizationRestored`.
  - `ActivityHost` provides `joined`, `report`, `historyOpen` and `loaded` (which re-arms `App`'s clock timer).
- **Navigation epoch.** `App.selectionEpoch` is incremented only in `routeChanged` (`app.ts:1600`, immediately before `view.set` at 1604) and in `ngOnDestroy` (509). It has 16 readers in `app.ts`.
- **Time.**
  - `App.now` is a `protected` arrow function, and the specs replace or spy on it in 4 files.
  - `App.clockRevision` is bumped by `timeChanged`, and `fullBoard` / quiet indicators read it.
  - The timer (`armClockTimer`) computes its next boundary from board, quiet and History data that stays in `App`.
- **Newest-load helper.** `joined` (`app.ts:724`) serves 8 loaders, and is lent to `ActivityStore` through its host (ANALYSIS-023).
- **Test runner.** Unit specs run on Vitest through `ng test`, with `TestBed` reset between `App` instances.

## Goals / Non-Goals

**Goals:**
- One `AppStore` whose shape steps 2-5 extend by adding a feature. They should not need to reshape it.
- Live-sync job order and part order that do not depend on who registers first.
- No store or service that reads navigation or time from `App`.

**Non-Goals:**
- Moving the board, Ongoing rows, preferences, History, Daily, reviews or the reader. Daily is step 2; the board and preferences are step 4.
- The rest of ANALYSIS-022, which the review timed for step 5: `retry`/`resume`, `seed`, the authorization intents, and making every service field private.
- Moving the clock timer: its boundaries depend on board and History data.
- Action/reducer machinery, DevTools, entity adapters, or `rxMethod`.

## Decisions

1. **A single root store composed of feature slices.**
   - `AppStore = signalStore({ providedIn: "root" }, withDisplay(), withCatalog(), withClock(), withViewState(), withActivity())`, in `state/app-store.ts`.
   - Each slice lives in its own `state/with-<name>.ts` as a `signalStoreFeature(withState, withComputed, withMethods[, withHooks])`.
   - A slice that reads another slice declares it as input with `type<...>()`, so the composition order is the dependency graph and the compiler checks it.
   - State is protected (the default), so only the slice's intent methods call `patchState`.
   - Selectors are `computed`. Pure lookups that take an argument (`inScope(repositories)`, `repositoryLabel(id)`, `formatDate(...)`) stay as methods on the slice.
   - Alternatives considered:
     - Classic `@ngrx/store` with actions, reducers and effects. Rejected: the live refresh queue awaits each load's `Promise<boolean>`, and the epoch guards drop stale results after completion. Effects would change both, and actions add ceremony with no consumer.
     - Keeping hand-rolled services with stricter conventions. Rejected: step 1 already broke the convention, and nothing enforced it.
     - One `signalStore` per slice. Rejected: the user chose one state tree.
   - Version: `@ngrx/signals` `21.1.1`, pinned exactly like the other dashboard dependencies. 22.x requires Angular 22, so it moves with the Angular upgrade.

2. **Intent names for the converted slices.** The writes keep their current semantics. Only the entry point changes.

   | Slice | State | Intents (replacing) |
   |---|---|---|
   | `withDisplay` | `timezone` | `setTimezone(zone)` (`format.timezone.set`) |
   | `withCatalog` | `catalog`, `selectedRepos` | `catalogLoaded(catalog)`, `selectRepositories(ids \| null)` (the `.set` calls) |
   | `withClock` | `tick` | `ticked()` (`clockRevision.update`); `now()` reads the time source (decision 4) |
   | `withViewState` | `view`, `navigationEpoch` | `navigated(view)` (the epoch increment and `view.set` in `routeChanged`), `invalidateNavigation()` (the epoch increment in `ngOnDestroy`) |
   | `withActivity` | `activity`, `scope` | `load()`; key and epoch stay private to the feature |

   `navigated` increments the epoch and sets the view in one call. The baseline does the same thing with only URL parsing in between, so the epoch moves at exactly the same points (ANALYSIS-024's preservation risk).

3. **`App` aliases.**
   - `App` keeps same-instance read aliases: `catalog`, `selectedRepos`, `view`, `activity`, and a `timezone` getter that reads the store untracked, as it does today.
   - Every `App` write goes through an intent. `selectionEpoch` becomes a getter for `store.navigationEpoch()`, so its 16 readers are unchanged.
   - `ArchiveView` injects `AppStore` in place of the three old classes.
   - The old classes are deleted, not kept as facades. Two ways to reach the same state is the problem this change removes.

4. **The time source.**
   - A `DASHBOARD_CLOCK` injection token holds a mutable `{ now: () => Date }` object. It defaults to the real clock.
   - `withClock.now()` and `App.now` both read it.
   - Specs that assigned or spied on `app.now` instead set or spy on the token's object through the test helper (decision 8). That is retargeting only: the same instant reaches the same readers.
   - `now` stays a function and is not stored in state. Storing it would freeze `now()` between ticks, and the loaders (`loadOngoingNow`, `loadDaily`) read the live time. Selectors become time-dependent by reading `tick()` and then calling `now()`, exactly as `fullBoard` does today.
   - The timer stays in `App` (see Non-Goals). The slice exposes an `arm()` intent that delegates to an arming function `App` installs once. `withActivity` calls `arm()` where `ActivityHost.loaded` is called today. Step 4 moves the timer into the slice and removes the installed function.

5. **Declared refresh-job table** (`state/refresh-jobs.ts`, ANALYSIS-021).
   - The table is an ordered constant: `{ name, depends, parts }[]`, where `parts` is the ordered list of part ids.

     | Job | Depends | Parts |
     |---|---|---|
     | catalog-and-reader | catalog, documents | shell |
     | reviews | documents | shell |
     | read-summary | documents, reads | shell |
     | open-read-baseline | reads | shell |
     | search | catalog, documents | shell |
     | journal-view | journal | view, activity, detail |
     | daily-digest | journal, digests | shell |

   - `register({ name, part, scope?, run })` attaches a part to a declared slot.
     - It throws for an unknown name, an unknown part, or a slot that is already filled.
     - Queue order and part start order come from the table, so registration timing no longer matters.
   - Scope: each part may return a segment.
     - The job scope is the non-null segments joined in part order.
     - If any part returns `null`, the job does not apply now. Daily outside the Daily view is the current case.
     - With one scoped part, which is true of every job today, the token text is byte-identical to the baseline.
   - The first reconcile throws if a declared slot was never registered. A missing owner then fails loudly instead of silently skipping a refresh.
   - Parts still start together (`Promise.all`), as at baseline. Start order means start order, not sequence. The table's comment says so.
   - Context capture: `contextFor` reads `navigationEpoch` from the store.
   - The `enqueue`/`runNow` difference in the captured `changes` set is documented, not changed (ANALYSIS-021 point 4).
   - Alternative considered: keeping first-registration order and documenting it. Rejected: with slices registering from `withHooks`, the order would follow injection timing.

6. **`withLiveRefresh`, and the live-sync intents** (ANALYSIS-022, the part timed for step 2).
   - `withLiveRefresh({ name, part, scope, run })` is a reusable `signalStoreFeature`. Its `onInit` hook registers the part with `LiveSyncService`, with closures over the store.
   - `withActivity` uses it for its journal-view part.
   - `App` keeps registering its own parts, against the declared slots.
   - New service intents:
     - `refresh(name, { retryFailed })`: enqueue against the desired revision when connected, otherwise run now. This is the body of `refreshDaily`, made generic.
     - `activate(names)`: the body of `activateLiveScope`, including `markReconciled` / `markPaused`.
   - `App.refreshDaily`, `queueDailyRefresh` and `activateLiveScope` call these intents, so `App` no longer reads `revisionTracker` or `liveConnection` for them.
   - The other reach-ins listed in ANALYSIS-022 stay until step 5.

7. **Narrower hosts, and the newest-load helper** (ANALYSIS-023).
   - `NewestLoads` (`state/newest-loads.ts`) holds the body of `joined`, with `run(name, fn, whenAlone)`. A root instance is configured once by `App` with `report` and `isDisposed`.
   - `App`'s 7 loaders and `withActivity` use it.
   - After this change:
     - `ActivityHost` is gone. Its hooks become `NewestLoads`, the view-state slice and `clock.arm()`, and its `report` goes through `NewestLoads`' configured reporter.
     - `LiveSyncHost` keeps only `report`, `authorizationLost` and `authorizationRestored`, which are shell notices owned by `App` until step 5.
   - Alternative considered: moving `report` and the notices into a shell-notice slice now. Deferred: it pulls in the error and notice banners, which belong with the reader and shell work.

8. **Test seams.**
   - A test helper (`state/app-store.testing.ts`) wraps `unprotected(store)` from `@ngrx/signals/testing`, plus the clock object.
   - Specs that wrote `catalog`, `selectedRepos` or `app.view` directly, or replaced `app.now`, call the helper instead, with the same values at the same points.
   - Any assertion change beyond this retargeting must be justified in the change notes (shared decision 8).
   - Store specs move to the slice files: `catalog-store.spec.ts` becomes `with-catalog.spec.ts`, and so on.
   - New specs cover the declared table's errors, segment joining, part order and `withLiveRefresh` registration.

## Risks / Trade-offs

- **[Risk]** A declared order or part order differs from baseline, which would bring back a fixed live race. → **Mitigation:** the table is copied from the current registration sequence. `live-sync.spec.ts` asserts queue and part order. `app.reliability.spec.ts` and `app.live-status.spec.ts` pass with retargeting-only edits. `c06-realtime.spec.ts` passes on a repeat run.
- **[Risk]** The navigation epoch moves at a different moment. → **Mitigation:** `navigated` replaces exactly the increment-then-set pair. The supersession specs run unchanged.
- **[Risk]** Spec retargeting hides a behavior change. → **Mitigation:** a mechanical helper, edits limited to setup lines, and a grep gate: no `.set(` on store aliases in specs outside the helper.
- **[Risk]** Bundle growth from the new dependency. → **Mitigation:** `npm run build` stays within the existing budgets, and the change notes record the size difference.
- **[Trade-off]** The specs depend on `unprotected`, a testing-only escape hatch. This is accepted, because the alternative is adding production intents that only tests call.
- **[Trade-off]** `App` still installs `clock.arm` and the remaining `LiveSyncHost` hooks. These are narrower than before, and the roadmap steps that remove them are named.

## Migration Plan

Deploy as a normal dashboard build. There is no data, API or preference migration. Rollback is reverting the change's commits, which also removes the dependency.

Roadmap updates in this change:
- Shared decision 3 is replaced by the store decision above (decisions 1 and 3 in summary).
- Step 1b is added to the step table.
- A note records that step 2 passes the board to `DailyView` as an input, and that `withOngoingData` and the board selector come in step 4.
- Step 1b is set to done at completion.
