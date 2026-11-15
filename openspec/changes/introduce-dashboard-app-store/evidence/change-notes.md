# Change notes: introduce-dashboard-app-store

Implementation notes for the final review. Paths are relative to `dashboard/src`.

## What is still on `App`

Same-instance read aliases (every write goes through a store intent):

| On `App` | Source |
|---|---|
| `catalog`, `selectedRepos`, `view`, `activity` | the `AppStore` signals of the same name |
| `timezone` (getter, read untracked; setter calls `setTimezone`) | `withDisplay` |
| `selectionEpoch` (private getter) | `navigationEpoch` of `withViewState`; its 16 readers are unchanged |
| `now` (protected arrow) | the `DASHBOARD_CLOCK` object, the same one `withClock.now()` reads |
| `liveStatus`, `presentedLiveStatus`, `liveBarVisible`, `liveAnnouncement`, `lastSuccessfulRefresh`, `unauthorized` | `LiveSyncService`, unchanged from step 1 |

Hooks `App` still installs:

| Hook | Receiver | Removed by |
|---|---|---|
| `report`, `authorizationLost`, `authorizationRestored` | `LiveSyncService.attach` (`LiveSyncHost`, narrowed from five members to three) | roadmap step 5 (shell notices) |
| `report`, `isDisposed` | `NewestLoads.configure` | step 5 (`report`); `isDisposed` with the teardown owner |
| `armClockTimer` | `AppStore.installArm` (called by `withClock.arm()` and by `withActivity` after a load) | step 4, when the timer moves into the slice |

Not moved (as designed): the board, Ongoing rows, preferences, History, Daily, reviews, the reader, the boundary timer.

## Retargeting in specs

- `app.*.spec.ts` change only in setup lines, through `state/app-store.testing.ts`: `seed({ ... })` for state the intents do not offer, `updateCatalog`, `setNow`, `clockSource` and `bumpNavigationEpoch`. The assertion lines and the values are unchanged. `app.reliability.spec.ts` and `app.live-status.spec.ts` contain only retargeted setup and spy lines (`ActivityStore.load` becomes `AppStore.loadActivity`).
- Store specs moved: `catalog-store.spec.ts` to `with-catalog.spec.ts`, `display-format.spec.ts` to `with-display.spec.ts`, `activity-store.spec.ts` to `with-activity.spec.ts` (host stubs replaced by `NewestLoads.configure` and `installArm`). The newest-call assertions moved to `newest-loads.spec.ts`.
- New: `app-store.spec.ts` (protection, defaults, epoch only through the intents, clock), `live-sync.spec.ts` rewritten for declared tables (queue order, part order independent of registration order, byte-identical single-segment tokens, joined segments, null segment, each error, unregistered slot, no scope, `refresh`, `activate`).
- Gate: no `.set(` / `.update(` on `app.catalog`, `app.selectedRepos`, `app.view` or `app.activity` remains in any spec.

## Deviations and decisions to confirm

1. **State protection is compile-time.** In `@ngrx/signals` 21.1.1 a store's state signals stay writable at runtime (`isWritableStateSource(store)` is true, and `unprotected()` only checks that). Protection is the typings: `patchState(store, ...)` outside the feature fails to build. `app-store.spec.ts` pins this with a `@ts-expect-error` line, so the spec fails to compile if the state stops being protected. The design's "protected state" holds; its runtime strength is weaker than the wording suggests.
2. **`activityKey` is state.** The design keeps the key private to the feature. A spec (`app.reliability.spec.ts`, quiet-indicator case) sets the key to mark the activity as loaded, so the key is a protected state field that `seed` can set. The load epoch stays private to the feature.
3. **Store instance lookup in `withLiveRefresh`.** The hook receives the store under construction, a copy of what the injected instance holds, so a spec spy on `AppStore.loadActivity` would not reach the part. `withLiveRefresh` therefore resolves the injected instance when a part runs, through `APP_STORE_SELF` (a token in `app-store.ts` whose factory injects `AppStore`). `LiveSyncService` likewise reads `navigationEpoch` from the injected store lazily through `Injector`, which avoids a construction cycle. Both create an import cycle that is only used at call time.
4. **`REFRESH_JOBS` token.** The declared table is provided through an injection token whose default is `refreshJobs`, so the service specs run against small tables of their own. Production code never overrides it.
5. **One extra check.** Besides the unregistered-slot check, the first reconcile (and `enqueue`/`runNow`) also throws for a job whose parts provide no scope segment, which closes the silent "never queued" case of ANALYSIS-021.
6. **Service intent shapes.** `refresh(name, { retryFailed, run })` and `activate(jobs, { dataLoaded })`. `run` replaces the registered work for one call, exactly as `enqueue` already allowed: `App` passes the Daily-only guard it used before, so the queued work is the same function as at baseline. `queueDailyRefresh` is gone because `refresh` and `activate` cover both callers.
7. **`historyOpen`** is a computed of the view-state slice (the design listed only the state and the two intents).
8. `ViewName` moved to `state/with-view-state.ts` and is re-exported from `app.ts`.
9. Roadmap status of step 1b is written as "implemented, final review pending"; flip it to done after the review accepts.
