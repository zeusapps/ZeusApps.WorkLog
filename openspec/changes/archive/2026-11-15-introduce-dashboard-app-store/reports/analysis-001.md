<!-- Saved by the orchestrator. Reviewer: AN-R1 / code-analyzer; client: Claude Code 2.1.325, code-analyzer subagent, auto mode; model: claude-opus-5-5. Case: the client refused the reviewer's write. Exact refusal message as reported by the reviewer: "Subagents should return findings as text, not write report files." The text below is the reviewer's report as returned. -->

```
status: done
role / client / model: code-analyzer / Claude Code 2.1.325 (code-analyzer subagent, auto mode) / claude-opus-5-5
task / finding IDs: AN-R1, final completion analysis of tasks 1.1-4.2. New findings ANALYSIS-101 to ANALYSIS-106, all suggestions, none blocking. Partial-resolution claims judged for ANALYSIS-021 (points 1-3 resolved, point 4 partly open), ANALYSIS-022 (the part for step 2 resolved), ANALYSIS-023 and ANALYSIS-024 (resolved).
changed or report paths: none written. Reserved path D:\Code\ZeusApps.WorkLog\openspec\changes\introduce-dashboard-app-store\reports\analysis-001.md; the write was refused and the report is inline below.
checks: npx tsc -p tsconfig.spec.json --noEmit -> passed; npx tsc -p tsconfig.app.json --noEmit -> passed; spec write-gate and reach-in greps -> passed; review-identity before/after plus sha256sum -c of the 28 original untracked files -> passed (28 OK); npm test and Playwright -> not run (developer logs read, QA reruns them concurrently); performance measurement -> not run (hypotheses only, judged negligible)
target identity: before `Summary: head=501cc8f baseline=501cc8f files=51 diff=33a1b3a4f935 untracked=28/e3ed83b56b3d`; after `Summary: head=501cc8f baseline=501cc8f files=56 diff=33a1b3a4f935 untracked=33/d60d4a794232`. Tracked diff unchanged and all 28 original untracked hashes unchanged. The 5 added files are QA's evidence/qa-001-{build,c06-repeat,dotnet-build,e2e,unit}.log, which are excluded.
limitations / decisions needed: report write refused, text inline. Decide whether to fold the text-only items ANALYSIS-103(b), 104 and 105 into the step-1b closing edits (roadmap and live-sync.ts comments). ANALYSIS-106 could be folded into the carried ANALYSIS-025.
next: orchestrator saves the report, triages ANALYSIS-101 to 106 together with QA-R1, then flips step 1b to done.
```

---

# Analysis report: introduce-dashboard-app-store / AN-R1 (final completion analysis)

## Review target

- Reviewer / role: AN-R1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.325 / code-analyzer subagent, auto mode / `claude-opus-5-5`
- Date: 2026-11-15T14:43Z
- Change root / assignment: `openspec/changes/introduce-dashboard-app-store` / AN-R1
- Task and requirement references: tasks 1.1 to 4.2 ([tasks.md](../tasks.md)); design decisions 1 to 8 ([design.md](../design.md)); declared deviations 1 to 9 ([evidence/change-notes.md](../evidence/change-notes.md)); source findings ANALYSIS-021 to 024 (`openspec/changes/archive/2026-11-14-extract-dashboard-shell-and-archive/reports/analysis-002.md`)
- Scope and relevant neighboring paths:
  - `dashboard/src/state/` (all new and changed files)
  - `dashboard/src/app.ts` and `dashboard/src/views/archive-view.ts`
  - the retargeted `dashboard/src/app.*.spec.ts`
  - `dashboard/package.json`
  - `docs/roadmaps/dashboard-modernization.md`
  - the change's planning files and `evidence/`
- Reading limits and paths read outside scope:
  - For context: `docs/architecture.md`, `dashboard/angular.json`, `dashboard/tsconfig.spec.json`, and the baseline `dashboard/src/state/activity-store.ts` (through `git show 501cc8f:`).
  - Library source, read to verify deviation 1 and the type-check pin: `dashboard/node_modules/@ngrx/signals/fesm2022/ngrx-signals.mjs`, `ngrx-signals-testing.mjs`, and `dashboard/node_modules/@angular/build/src/tools/angular/compilation/jit-compilation.js`.
  - `reports/qa-001.md` and `evidence/qa-001-*` were excluded from the judgement, as assigned.
- Baseline commit: `501cc8f`
- Implementation identity (before), from `./scripts/review-identity.ps1 -Baseline 501cc8f -Paths dashboard docs/roadmaps/dashboard-modernization.md openspec/changes/introduce-dashboard-app-store/evidence`:
  - HEAD `501cc8f56361b43460b7cc2ceb6878dfdf9601a5`
  - tracked diff SHA-256 `33a1b3a4f9350437c6fcb6b30f6cb1e72c9545ccc2ab77561d2e094c5d37a6b2`
  - 28 untracked files
  - `Summary: head=501cc8f baseline=501cc8f files=51 diff=33a1b3a4f935 untracked=28/e3ed83b56b3d`, which matches the assignment.
- Before/after identity:
  - After: `Summary: head=501cc8f baseline=501cc8f files=56 diff=33a1b3a4f935 untracked=33/d60d4a794232`.
  - The tracked diff hash is unchanged, and `sha256sum -c` against the 28 original untracked hashes returned 28 OK and 0 changed.
  - The 5 added files are `evidence/qa-001-build.log`, `qa-001-c06-repeat.log`, `qa-001-dotnet-build.log`, `qa-001-e2e.log` and `qa-001-unit.log`. They are QA's concurrent, assigned outputs and outside this judgement.
  - The implementation under review did not change.
- Prior reports / rechecked findings: none for this change. The partial-resolution claims for ANALYSIS-021 to 024 are judged in "Re-verification" below.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Slice design | Read `app-store.ts` and each `with-*.ts` | 5 slices compose in dependency order: `withDisplay`, `withCatalog`, `withClock`, `withViewState`, `withActivity`. `withActivity` declares its inputs with `type<>()`. Selectors are `computed` (`historyOpen`, `activityReady`), and lookups that take an argument stay methods | Matches decisions 1 and 2. One unused input: `withActivity` declares `view: ViewName` (`with-activity.ts:15`) but reads only `historyOpen`. Trivial, no ID |
| Protection: runtime strength (deviation 1) | Read `withState`, `toDeepSignal`, `isWritableStateSource` and `unprotected` in `@ngrx/signals` 21.1.1 | `withState` stores `signal(state[key])` in `STATE_SOURCE` and exposes `toDeepSignal(stateSource[key])`, a `Proxy` over the same `WritableSignal` (`ngrx-signals.mjs:799-800`, `5-27`). So `store.catalog.set`, and the `App.catalog` alias, are reachable at runtime | Deviation 1 is accurate: protection is type-level only. The aliases on `App` are writable at runtime but typed `Signal`, so a write needs a cast |
| Protection: compile-time pin | `npx tsc -p tsconfig.spec.json --noEmit` and `npx tsc -p tsconfig.app.json --noEmit`; read the `@angular/build:unit-test` compilation | Both exit 0. The JIT compilation used by `ng test` runs `getSemanticDiagnostics()` (`jit-compilation.js:106`). So the `@ts-expect-error` at `app-store.spec.ts:17` breaks the test build if `patchState(store, …)` ever type-checks | The pin works as stated |
| Write gates | grep over `dashboard/src` | No `.set(` or `.update(` on `app.`/`store.` `catalog`, `selectedRepos`, `view`, `activity`, `navigationEpoch`, `tick` or `timezone`. `unprotected(` appears only at `app-store.testing.ts:23,29`. `patchState(` appears only in the slices, the helper and `app-store.spec.ts` | Gates hold |
| `APP_STORE_SELF` and the import cycles | Traced the imports and the ESM evaluation order from three entry points (`app.ts`, `live-sync.spec.ts`, `with-live-refresh.ts`) | Two cycles: `app-store → with-activity → with-live-refresh → app-store` and `app-store → with-activity → live-sync → app-store`. Every cross-cycle use is inside a function body, and the feature factories are hoisted function declarations | Safe today from every entry order traced. Cost noted in ANALYSIS-101 |
| Why the instance lookup exists | Read the `withHooks` and `signalStore` source and the specs | The hooks factory receives a spread copy of the store's members (`ngrx-signals.mjs:404-418`). Only the spies at `app.live-status.spec.ts:46,89,119` and in six `app.reliability.spec.ts` cases need the injected instance. The live-sync spec stubs `AppStore` as `{ navigationEpoch }` (`live-sync.spec.ts:23`) | The lookup keeps the specs retargeting-only (ANALYSIS-101) |
| Declared job table | Read `refresh-jobs.ts` and, in `live-sync.ts`, `register`, `ensureComplete`, `scopeOf`, `enqueue`, `runNow`, `reconcileDomains` and `contextFor`; compared with the baseline registration sequence | The order matches the baseline exactly, including journal-view's `view, activity, detail`. `register` no longer takes `depends`, so domains have one source. A single scope stays byte-identical. A null segment skips the job, and a job without scope throws | ANALYSIS-021 points 1-3 resolved; point 4 half done (ANALYSIS-105). Spec cost in ANALYSIS-102 |
| `refresh` / `activate` against the baseline `refreshDaily`, `queueDailyRefresh` and `activateLiveScope` | Read the diff side by side | Same branches, targets, `retryFailed` values and guards. Without a connection, Daily now runs `guardedDaily` instead of `loadDaily`, which is equivalent because the view is known to be Daily. `activate` checks `LiveSyncService.destroyed` instead of `App.destroyed`; both are set synchronously in `App.ngOnDestroy` (`app.ts:503-519`) | Behavior preserved. One Daily reach-in remains (ANALYSIS-103) |
| `NewestLoads` | Read `newest-loads.ts` against the baseline `App.joined` | A verbatim move, with `report` and `destroyed` injected through `configure`. 7 `App` loaders and `withActivity` use it. The map is keyed by about 10 fixed names | ANALYSIS-023 resolved. Silent defaults in ANALYSIS-106 |
| Narrowed `LiveSyncHost` | Read the interface and `App.attach` | Three members left: `report`, `authorizationLost` and `authorizationRestored`. `ActivityHost` is deleted | Matches decision 7 |
| Navigation epoch as a signal | grep for `selectionEpoch` readers, for `computed`/`effect` in `app.ts`, and for `dailyScope`/`selectionEpoch` in the templates | All 11 reader lines are plain methods or closures, with no template, `computed` or `effect` readers. So the baseline's plain field becoming a signal getter adds no reactive dependency. `navigated` follows `parseUrl` and the read of `previous`, and nothing reads the epoch between the baseline increment and `view.set` | ANALYSIS-024's preservation risk is met |
| What `App` still holds | Compared "What is still on `App`" in `change-notes.md` with `app.ts` | The list is accurate: the aliases, the `selectionEpoch` getter, `now`, and the installers `attach`, `configure` and `installArm`. Remaining reach-ins are at `app.ts:610-611`, `641-645`, `838`, `1570` and `2559-2566`. All are step 5 items except `1570` (ANALYSIS-103). `App.now` reads `DASHBOARD_CLOCK` directly (`app.ts:277`) rather than `store.now()`, which is harmless | `app.ts` went from 2,746 to 2,706 lines, as expected for step 1b |
| Duplication | Inspection | The outer `historyOpen()` check at `with-activity.ts:71` repeats the first line of `loadActivity`. It is load-bearing for the spy-based per-view assertions (`app.live-status.spec.ts:76-89`), and the baseline had the same pair. The token expression is still duplicated at `live-sync.ts:206` and `417` | No new ID |
| Readiness for steps 2-5 | Traced what each step must register or move | Step 2: the Daily scope inputs are all available, but a connection read is missing (ANALYSIS-103). Step 3: the journal-view `view` part can split into an Ongoing part (`view:repos`) and a History part (`rangeKey`); joined in that order they reproduce the baseline token byte for byte. Step 4: the planned timer location conflicts with decision 1 (ANALYSIS-104). Step 5: notices move and the `NewestLoads` reporter is re-pointed | Supported, with two adjustments |
| Architecture drift | grep `docs/architecture.md` | That document has no dashboard state section. In the roadmap, the example in shared decision 5 still reads `catalog = inject(CatalogStore).catalog`, a class this change deletes | Optional one-word edit, no ID |
| Bundle | Read `evidence/baseline-build.log` and `final-build.log` | Main bundle 627.09 kB to 631.49 kB raw (+4.40 kB), 169.19 kB to 170.69 kB estimated transfer (+1.50 kB). Styles unchanged | Measured by the developer, within budgets |
| Performance | Inspection | `injector.get(APP_STORE_SELF)` and `injector.get(AppStore)` are in-memory lookups per run or scope evaluation. `scopeOf` and `runParts` allocate small arrays per job, and each signal read goes through a forwarding deep-signal `Proxy` | Hypothesis: negligible. Not measured, and no measurement warranted |
| Unit and browser suites | Not rerun | Read the developer's `final-unit.log` (434 passed), `final-e2e.log` (61 passed) and `final-c06-repeat.log` (10 passed) | Not run, to avoid duplicating QA |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | `App.armClockTimer` and `timeChanged` (at most every 60 s); the `LiveSyncService` Reconnecting grace timer (2 s, only while Reconnecting) | Source observation | Unchanged from the baseline. An idle tick does one signal write (`store.ticked()`, replacing `clockRevision.update`) and re-arms the timer. It makes no HTTP request unless the local day changed. The change adds no timers, polls or processes |
| Cache lifetime versus interval and refresh duration | the `activityKey` skip key, the `RefreshQueue` tokens, the `NewestLoads` latest-call map | Source observation | Same semantics as the baseline. `activityKey` is now protected state, and tokens are still keyed by revision and scope. No caches with a lifetime |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | `NewestLoads.latest`, `LiveSyncService.jobs`, `withClock`'s `armer` | Source observation | Bounded. About 10 fixed loader names, 7 declared jobs and one reference. Store state replaces values rather than appending |
| Repeated full reads where a change check would do | the activity load, reconcile scope evaluation | Source observation | Unchanged. `loadActivity` skips when neither the snapshot nor the selection moved, and scopes are evaluated once per job per reconcile |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | none | Source observation | Not applicable: a client-side refactor with no process launches or file lookups. The only new dependency is `@ngrx/signals` `21.1.1`, an exact pin |

## Findings

### ANALYSIS-101: `withLiveRefresh` looks reusable but is bound to the root `AppStore` through an untyped token and two call-time import cycles

- Severity: suggestion
- Related task / requirement: 3.3; design decision 6; change-notes deviation 3
- Locations:
  - `dashboard/src/state/with-live-refresh.ts:12` and `26-48`: the `as RefreshStore<Input>` cast at 38 and the `as unknown as` cast at 48
  - `dashboard/src/state/app-store.ts:24-28`: `InjectionToken<object>`
  - `dashboard/src/state/live-sync.ts:5`, `246` and `422`
- Observation:
  - `withLiveRefresh<Input>` is generic, but at call time it always resolves `APP_STORE_SELF`, the root `AppStore`.
  - The token has to be typed `object`, because typing it `AppStore` would make the store's type self-referential. So the cast to `RefreshStore<Input>` is unchecked, and it is sound only while every user is a slice composed into `AppStore`.
  - The only consumer that needs the injected instance is the spec spies on `AppStore.loadActivity`: `app.live-status.spec.ts:46,89,119` and six `app.reliability.spec.ts` cases. That is justified by shared decision 8, but it is a production path shaped by tests.
  - The two ES cycles work because every cross-cycle use is inside a function body and the factories are hoisted function declarations. All three entry orders I traced evaluate cleanly.
  - Converting `withActivity` or `withLiveRefresh` to an `export const` arrow function, or adding a top-level use of a cycle member, would raise a TDZ `ReferenceError` that depends on import order. This is a hypothesis; I did not reproduce it.
  - Steps 2-5 add four or more users of `withLiveRefresh`.
- Proposed improvement and benefit:
  - Keep the mechanism; the alternatives change spec assertions or bring back host hooks.
  - Record its contract in the `withLiveRefresh` JSDoc and in one bullet of roadmap shared decision 3:
    - it is valid only in slices composed into `AppStore`;
    - parts and scopes see the injected instance so that spies reach them;
    - modules in the `app-store` cycle keep cross-references inside function bodies and keep factories as function declarations.
  - Benefit: later slices neither add a second variant of the lookup nor break the cycle by accident.
- Behavior-preservation risks: none for documentation. Changing the lookup would break the spy-based assertions in the live-status and reliability specs.
- Evidence type: source observation; the TDZ fragility is a hypothesis
- Verification / measurement plan: review the wording. Optionally, an out-of-repository probe that converts `withLiveRefresh` to an arrow `const` and imports `with-live-refresh.ts` first.
- Relationship: change-notes deviation 3

### ANALYSIS-102: The unregistered-slot check makes slice specs fill every production slot by hand, and those lists must track which slice owns each part

- Severity: suggestion
- Related task / requirement: 3.1 and 3.3; design decisions 5 and 8
- Locations:
  - `dashboard/src/state/live-sync.ts:165-174`: `ensureComplete`, also called from `runNow` (190) and `enqueue` (200)
  - `dashboard/src/state/with-activity.spec.ts:115-134`
- Observation:
  - `ensureComplete` checks the whole table on the first `runNow`, `enqueue` or reconcile. So any slice spec that exercises its own part against the production table must register no-op parts for every other slot. `with-activity.spec.ts:117-127` lists 8 by hand.
  - From step 2 on, parts move from `App` into slices that register themselves when `AppStore` is constructed. Daily's `daily-digest` is first.
  - Each such move turns the hand-listed slot in every existing slice spec into an "already registered" error. The lists then have to be edited in step with the table and the ownership, in every slice spec.
- Proposed improvement and benefit:
  - Add one helper to `state/app-store.testing.ts`, for example `registerShellParts()`, that registers no-ops for exactly the slots `App` still owns.
  - Slice specs call it, and a step that moves a part edits only the helper.
  - No production API is needed, and the fail-loud check stays.
- Behavior-preservation risks: none in production. The helper must list `App`'s slots correctly; `live-sync.spec.ts:80` and the `App`-level specs already exercise those slots.
- Evidence type: source observation
- Verification / measurement plan: `npm test --prefix dashboard` with `with-activity.spec.ts` switched to the helper and its assertions unchanged.
- Relationship: ANALYSIS-021 point 3

### ANALYSIS-103: Step 2 still needs a connection read that the new intents do not cover (the Daily day-change load in `routeChanged`)

- Severity: suggestion
- Related task / requirement: 3.2 and 4.2; design decision 6; the ANALYSIS-022 part timed for step 2
- Locations:
  - `dashboard/src/app.ts:1570`: `if (changed && this.dataLoaded && !this.liveSync.liveConnection) void this.loadDaily();`
  - `dashboard/src/app.ts:493-496`: the registered `daily-digest` part, which calls `loadDaily` unguarded
  - `dashboard/src/app.ts:696-704`: the `guardedDaily` override
  - roadmap, "Carried into step 2"
- Observation:
  - The roadmap says this change resolved "the part of ANALYSIS-022 that Daily needs". The three methods named in task 3.2 are indeed clean.
  - But `routeChanged` still applies Daily-specific live policy through the public mutable `liveConnection`. On a day change it loads now only when there is no connection, and otherwise relies on the `activateLiveScope` call at the end of the route.
  - `refresh(name)` cannot express that, because it enqueues when connected.
  - `daily-digest` also carries two runs: the registered unguarded one, and the guarded override that `refresh` and `activate` use. Both preserve the baseline, but the Daily slice must carry the pair.
  - Without a stated surface, step 2 would likely copy the `liveSync.liveConnection` reach-in into `withDaily`.
- Proposed improvement and benefit, either:
  - (a) expose a read-only presence read on `LiveSyncService` now (for example `get connected()`) and use it at `app.ts:1570`; or
  - (b) record both points in "Carried into step 2".
- Behavior-preservation risks: (a) must be a pure `liveConnection !== undefined` read. Do not fold the policy into `refresh`: a connected day change must not enqueue earlier than at baseline.
- Evidence type: source observation
- Verification / measurement plan: for (a), a grep shows no `liveSync.liveConnection` at `app.ts:1570`, and `app.daily.spec.ts` passes unchanged. For (b), review the text.
- Relationship: ANALYSIS-022; its remaining items stay with step 5.

### ANALYSIS-104: The roadmap's plan to move the clock timer into `withClock` in step 4 conflicts with the composition-order rule

- Severity: suggestion
- Related task / requirement: 4.2; design decisions 1 and 4; roadmap shared decision 3 and "Carried into step 2"
- Locations:
  - `dashboard/src/state/app-store.ts:14-21`: `withClock` is third
  - `dashboard/src/state/with-clock.ts:30-36`
  - `dashboard/src/state/with-activity.ts:17` and `42`: `arm` is an input and is called after a load
  - `dashboard/src/app.ts`, `armClockTimer` and `timeChanged`: they read `temporalBoundaries()` (board, quiet and History data) and call `loadHistory` and `refreshDaily`
  - roadmap: "step 4 moves the timer into the slice and removes the installed function"
- Observation:
  - Decision 1 makes the composition order the dependency graph.
  - `tick` must come early, because the board selector and the quiet indicators read it.
  - The timer needs the board, Ongoing and History data and triggers the History and Daily loads. Those slices come later (`withDaily`, `withHistory`, `withOngoingData`).
  - So a timer inside `withClock` could not declare those inputs. It would need another installed function or an instance lookup, the very pattern step 4 is meant to remove.
  - Producers such as `withActivity` would also still call `arm()` as an input.
- Proposed improvement and benefit:
  - Reword the roadmap now: `withClock` keeps `tick`, `ticked()` and `now()`.
  - In step 4, the timer moves into a late feature (for example `withClockTimer`) composed after the data slices. It reacts to the data it depends on, for instance through a `withHooks` effect, rather than being called by producers.
  - `arm()`, `installArm` and the `arm` input of `withActivity` then go.
  - Benefit: step 4 does not design around a planned shape that cannot satisfy decision 1.
- Behavior-preservation risks: for step 4 to handle. The timer must still re-arm after every activity load, tick and visibility return. An effect-driven re-arm must not fire more often than the baseline's explicit calls; that is timer churn, not correctness.
- Evidence type: source observation; a design consequence, not a defect in this change
- Verification / measurement plan: review the roadmap text. Step 4's review then checks the timer feature against the c06 and reliability specs.
- Relationship: design decision 4

### ANALYSIS-105: The `enqueue`/`runNow` context-capture difference is still undocumented, although design decision 5 says it is documented

- Severity: suggestion
- Related task / requirement: 3.1; design decision 5; ANALYSIS-021 point 4
- Locations:
  - `dashboard/src/state/live-sync.ts:12-20`: `RefreshContext`
  - `dashboard/src/state/live-sync.ts:188-210`: `runNow` and `enqueue`
  - `dashboard/src/state/live-sync.ts:410`: the reconcile captures its context at start
- Observation:
  - The concurrency half of point 4 is documented (`refresh-jobs.ts:12-16`). The capture half is not.
  - `RefreshContext` describes `selectionEpoch` as "when the reconcile began", and `changes` as "the domains whose revisions moved".
  - On the `enqueue` and `runNow` paths, though, the context is built when the job starts (inside the closure at 207), with an empty `changes`.
  - Step 5's reader job is expected to read `context.selectionEpoch`, and would see different semantics depending on which path queued it.
- Proposed improvement and benefit: two comment lines, one on `RefreshContext` and one on `runNow`/`enqueue`. This closes the claim in decision 5.
- Behavior-preservation risks: none; comments only.
- Evidence type: source observation
- Verification / measurement plan: review the wording.
- Relationship: ANALYSIS-021 point 4

### ANALYSIS-106: The new installers replace a loud failure with silent no-op defaults

- Severity: suggestion
- Related task / requirement: 3.2 and 3.3; design decision 7; the change's own fail-loud principle (decision 5)
- Locations:
  - `dashboard/src/state/newest-loads.ts:12-19`: the default reporter is a no-op, the default `disposed` returns `false`, and `configure` overwrites silently
  - `dashboard/src/state/with-clock.ts:23` and `30-36`: `arm()` does nothing until something is installed, and `installArm` overwrites silently
- Observation:
  - At baseline, `ActivityStore` used `this.host!`, so a missing `attach` threw a `TypeError` on the first load or report.
  - Now, without `configure`, load errors are swallowed silently, including a 401 reported through `newest()`. A missing `installArm` silently skips re-arming.
  - Production configures both in the `App` constructor before any load, so this is not a defect today.
  - Steps 2-5 route more slices' errors through `NewestLoads.report`. A slice spec that forgets `configure` would pass a "reports nothing" assertion vacuously.
  - A second `configure` or `installArm` also overwrites silently, which is the same class of problem as the carried ANALYSIS-025.
- Proposed improvement and benefit:
  - Make the default reporter fail loudly, by throwing "NewestLoads is not configured" or rethrowing.
  - Let a second `configure` or `installArm` throw.
  - Do this together with ANALYSIS-025, so `attach`, `configure` and `installArm` share one rule.
  - Keep the `arm()` no-op before installation, because `app-store.spec.ts:83-85` relies on it.
- Behavior-preservation risks: specs that load without configuring would start failing, and those are the cases this should surface. TestBed resets give fresh root instances, so the second-configure rule does not trip across tests.
- Evidence type: source observation
- Verification / measurement plan: `npm test --prefix dashboard`, plus one spec each for an unconfigured report and a second configure.
- Relationship: ANALYSIS-025 (carried and out of this change's scope); fold into it.

## Re-verification

This judges the claimed partial resolutions of step 1's source findings. It is not a recheck of an assigned correction, and status stays with the orchestrator.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | `diff=33a1b3a4f935 untracked=28/e3ed83b56b3d` | (1) `refresh-jobs.ts:17-25` matches the baseline sequence, and `register` throws for an unknown name, an unknown part or a filled slot (`live-sync.ts:154-162`). (2) Segments join in part order, a null segment skips the job (`176-186`), and a single segment is byte-identical. (3) An unregistered slot or a job without scope throws on first use (`165-174`). (4) Concurrency is documented; context capture is not | Points 1-3 resolved; point 4 partly open (ANALYSIS-105) |
| ANALYSIS-022 (the step 2 part) | same | `refresh` and `activate` (`live-sync.ts:216-238`) carry the baseline branches, and `queueDailyRefresh` is removed. A grep finds no `revisionTracker` or `liveConnection` in the three methods | Claimed part resolved. A Daily connection read remains at `app.ts:1570` (ANALYSIS-103) |
| ANALYSIS-023 | same | `NewestLoads.run` is a verbatim move: a 401 still reaches `report`, and `whenAlone` is still `false`, or `true` for search. 7 loaders and `withActivity` use it, and `ActivityHost` is deleted | Resolved. Silent defaults noted in ANALYSIS-106 |
| ANALYSIS-024 | same | `withViewState` owns `view` and `navigationEpoch`. Only `navigated` and `invalidateNavigation` write them, apart from the test seam. The epoch moves at the baseline points. The getter adds no reactive dependency, and `contextFor` and the supersession check read the store | Resolved |

## Assessment and limitations

- **Overall.** The change delivers what the proposal and design state:
  - the slices are small and cohesive;
  - every write goes through an intent, and the spec gates hold;
  - the declared table and its errors work as designed;
  - `refresh` and `activate` preserve the baseline branches;
  - the narrowed hosts match the change notes.
- **Deviation 1 (protection).** Accurate. Protection is type-level only, because the exposed state signals are Proxies over writable signals. The `@ts-expect-error` pin is effective because the unit-test build runs semantic diagnostics.
- **Deviation 3 (`APP_STORE_SELF`).** The token and its call-time cycles are sound today and justified by shared decision 8. Their contract should be written down before more slices copy it (ANALYSIS-101).
- **No blocking findings.**
  - ANALYSIS-102 lowers spec maintenance for steps 2-5.
  - ANALYSIS-103 and 104 are readiness corrections for steps 2 and 4.
  - ANALYSIS-105 closes a documentation claim.
  - ANALYSIS-101 and 106 make contracts explicit or loud.
  - ANALYSIS-103(b), 104 and 105 are text-only and could go into the step 1b closing edits.
- **Steps 2-5.** The structure supports them. Step 3's split of the journal-view `view` part reproduces the baseline token byte for byte. The two adjustments are the Daily connection read (step 2) and the late timer feature (step 4).
- **Nits, with no IDs:**
  - the unused `view` input in `with-activity.ts:15`;
  - `App.now` reading `DASHBOARD_CLOCK` directly rather than through the store (`app.ts:277`);
  - the stale `inject(CatalogStore)` example in shared decision 5.
- **Not performed:** unit and Playwright reruns (QA covers them), any performance measurement, and the TDZ probe.
- **Checks run:** both `tsc --noEmit` runs, the write and reach-in greps, the identity before and after, and `sha256sum -c` of the original untracked files.
- **Writes:** none in the repository; the report write was refused. A hash list was kept in the session scratchpad, outside the repository. QA's `evidence/qa-001-*` files appeared during the run and are not part of this judgement.
