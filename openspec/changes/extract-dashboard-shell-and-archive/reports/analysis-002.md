<!-- Saved by the orchestrator under the fallback rule (.agents/workflows/openspec-delegation.md, Reports and evidence).
     Reviewer: code-analyzer subagent. Client: Claude Code 2.1.325, subagent in auto mode. Model: claude-opus-5-5.
     Case: the client refused the reviewer's write of this file. The reviewer quoted the refusal as "Subagents should return findings as text, not write report files".
     The text below is the reviewer's returned report, verbatim. -->

# Analysis report: extract-dashboard-shell-and-archive / analysis-002 (final completion review)

## Review target

- Reviewer / role: independent analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.325, subagent (auto mode), `claude-opus-5-5`
- Date: 2026-11-14T16:12Z
- Change root / assignment: `openspec/changes/extract-dashboard-shell-and-archive`, assignment `analysis-002` (final completion review; the only structural review of groups 3 to 5)
- Task and requirement references:
  - tasks 3.1, 3.2, 3.3, 4.1, 4.2, 5.1 and 5.2 ([tasks.md](../tasks.md)), and task 6.2 (alias inventory; this report supplies input for it)
  - [design.md](../design.md) decisions 1, 2 (as-built hooks) and 3
  - `docs/roadmaps/dashboard-modernization.md`: shared decisions 1 to 7 and the steps table
- Scope and relevant neighboring paths:
  - In scope:
    - `dashboard/src/state/*` (4 services, 4 specs)
    - `dashboard/src/views/archive-view.{ts,html,scss}`
    - `dashboard/src/app.ts`, `dashboard/src/app.html` and `dashboard/src/app-live-test-helpers.ts`
    - the changed `app.*.spec.ts` files (their diffs, and the store and live-sync members they touch)
    - `dashboard/src/styles.scss` and the three partial header comments
  - Neighbors read:
    - `dashboard/src/live-updates.ts` (`RefreshQueue`) and `dashboard/src/archive.ts` (`archiveEntries`, `activityFor`)
    - `dashboard/src/main.ts`, `dashboard/package.json` and `dashboard/angular.json` (change detection and Sass options)
    - the baseline `app.ts` and `app.html` at `35efb23`, through `git show`
- Reading limits and paths read outside scope:
  - No limits were set.
  - `docs/architecture.md`: the dashboard client paragraphs, checked for drift.
  - [reports/findings.md](findings.md) and [reports/analysis-001.md](analysis-001.md); analysis-001 was not redone.
  - [evidence/acceptance.md](../evidence/acceptance.md) and `proposal.md`: grep only.
  - `dashboard/e2e`: grep for the archive filter.
- Baseline commit: `35efb23`
- Implementation identity (before):
  - HEAD `35efb23f4db2925015f452550e39c32923530f19`; the baseline is the same commit.
  - Manifest, 11 untracked:
    - `state/activity-store{,.spec}.ts`, `state/catalog-store{,.spec}.ts`, `state/display-format{,.spec}.ts`, `state/live-sync{,.spec}.ts`
    - `views/archive-view.{html,scss,ts}`
  - Manifest, 14 modified:
    - `app-live-test-helpers.ts`, `app.html`, `app.ts`
    - `app.archive.spec.ts`, `app.board.spec.ts`, `app.daily.spec.ts`, `app.links.spec.ts`, `app.live-status.spec.ts`, `app.reliability.spec.ts`, `app.reviews.spec.ts`
    - `styles.scss`, `styles/_base.scss`, `styles/_mixins.scss`, `styles/_tokens.scss`
  - Tracked diff SHA-256: `a8c47b13b182d149694d38f4cec3b2df1f6ac0c552b071d53f3f4495faf36682`.
  - Untracked file hashes:
    - `live-sync.ts` `a3fe44dd…`, `activity-store.ts` `675c379b…`, `catalog-store.ts` `d7159fa4…`, `display-format.ts` `d2b8c111…`
    - `archive-view.ts` `dc2c527e…`, `archive-view.html` `094b2435…`, `archive-view.scss` `dcf34c25…`
    - Full values are in the script output.
  - Summary: `head=35efb23 baseline=35efb23 files=25 diff=a8c47b13b182 untracked=11/8bc46e96f441`. It matches the expected summary.
- Before/after identity:
  - After the analysis, the same command printed `head=35efb23 baseline=35efb23 files=25 diff=a8c47b13b182 untracked=11/8bc46e96f441`. It matches.
  - The client refused the only attempted write, this report. Nothing else was written.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md) (ANALYSIS-001..004, the SCSS conversion at `35efb23`). It was not rechecked or redone, and no rechecks were assigned.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Behavior parity of the moved pipeline | Compared `LiveSyncService` (`state/live-sync.ts`) line by line with the `App` members removed in `git diff 35efb23 -- dashboard/src/app.ts` | These moved verbatim: `receiveRevision`, `queueRevisionWork`, `drainRevisionWork`, `mergeRevisionSnapshots`, `applyRevisionSnapshotNow`, the status effect and `presentedLiveStatus`. `reconcileDomains` now loops over the job map in insertion order. The `if (view==='daily') add(...)` condition became a `null` scope. `loadVisibleJournal` became three `journal-view` parts | Equivalent. The parts start in the old push order and run concurrently through `Promise.all`, as `loadVisibleJournal` did. The only removal is the dead branch `change.changed ? pending : pending` |
| Fitness of the registration API (question a) | Read `register`, `enqueue`, `runNow`, `runParts`, `contextFor` and the 8 registrations in `App.registerRefreshes` (`app.ts:456-495`). Traced what steps 2 to 5 must register | Job order is the map's insertion order. The scope comes from exactly one part, and a missing scope silently skips the job. The `journal-view` scope is `App.journalScope()`: the view, the repositories and History's `rangeKey` | ANALYSIS-021, ANALYSIS-022, ANALYSIS-024 |
| Hidden coupling to `App` | Grepped `this.liveSync.` and `this.activityStore.` in `app.ts`, and the `LiveSyncService` members that the specs touch | `App` drives `liveConnection` directly: retry, resume, `authorizationLost`, `markReconciled` and `markPaused`. It reads `revisionTracker` and writes `forceNextSnapshot`, `journalSnapshot`, `digestRevision` and `unauthorized`. The specs touch `setLiveStatus` 82 times, `revisionTracker` 32, `liveConnection` 25 and `receiveRevision` 22 | ANALYSIS-022 |
| Store boundaries (question b) | Read the three stores. Grepped timezone uses and `joined` callers in `app.ts` | Each store is cohesive. `day()` and `lastRefreshLabel()` still format in the timezone inside `App`. `joined` (newest-load supersession) stays in `App` and is lent to `ActivityStore` through its host | ANALYSIS-023, ANALYSIS-028, ANALYSIS-029 |
| Alias and delegate surface (question c) | Counted each member's uses in `app.html`, in `app.ts` (`this.<name>`) and in the specs (`app.<name>`) | 10 aliases, 1 timezone accessor and 7 method delegates. `latestActivity` has no caller, at baseline or now. The `liveStatus` alias is used only by specs | ANALYSIS-027 |
| ArchiveView pattern (question d) | Read `archive-view.{ts,html,scss}`, the `App` template call site (`app.html:642-643`) and the baseline template | The DOM and test IDs are unchanged. The 4 lookup passthroughs only forward to the stores. `commentCount` and `openChange` adapt the input/output boundary | ANALYSIS-026 |
| View-local state across view switches | Compared baseline `app.ts:247` (`archiveFilter` on `App`) with `archive-view.ts:29`, which sits inside the `@else if(view()==='archive')` branch | The component is destroyed on every view switch, so the filter resets. Before, it lasted until a page reload. No e2e test covers this (grep of `dashboard/e2e`: 0 matches) | ANALYSIS-020 |
| Per-session state in root services (question e) | Read the `destroy`, `start`, `attach` and `register` paths. Checked how the specs isolate App instances | Every spec resets `TestBed` between App instances (for example `app.board.spec.ts:77`, `350` and `431`). Production bootstraps `App` once (`main.ts`) | ANALYSIS-025 |
| Duplication | Inspection | The token expression `revisionToken(target, job.depends) + ":" + scope` appears twice (`live-sync.ts:161` and `342`). Job closures repeat the epoch comparisons (`app.ts:290-292` and `304`). `ActivityStore` checks History twice (`activity-store.ts:113` and `132`) | Minor. Folded into ANALYSIS-022 and ANALYSIS-029 |
| Styles | Read `archive-view.scss`, the `styles.scss` diff and the partial headers | Only the 8 archive rules left the global sheet. `.badge.archived` correctly stays global, because History and the reader use it (`app.html:247`, `325` and `966`). The partial headers state the emit rules. The component does not need the mixins yet | No finding. The `includePaths` follow-up from ANALYSIS-003 is still open for the first component that `@use`s the mixins |
| Architecture drift | Read the dashboard client paragraphs of `docs/architecture.md` | They describe live-update behavior, not the client module structure. That behavior is unchanged | No drift |
| Performance | Source observation only | Zoneless Angular 21 (no `zone.js` in `package.json`). Rendering is driven by signals | Hypotheses only (ANALYSIS-028). Nothing was measured |
| Functional checks | Not run | `qa-002` owns them. DEV-003 recorded 413 passing unit tests and 61/61 e2e | Not run by this role |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | `LiveSyncService` (SignalR push and the status effect); `ActivityStore.load`; the `App` clock timer | source observation | Unchanged from baseline:<br>- The pipeline is push-driven, with no periodic requests.<br>- The status effect arms one 2 s timer only while the status is Reconnecting, and cleans it up on the next status change.<br>- Each revision queues only the jobs whose domains moved. For the activity part, that is at most one `POST activity/changes` per journal revision or selection change, and none while History is open.<br>- No processes are spawned and no files are read |
| Cache lifetime versus interval and refresh duration | The `ActivityStore` key (`journalSnapshot\|repositories`) and the `RefreshQueue` applied tokens | source observation | The keys are revision-based, not time-based, so they never expire before an input changes. A repeated revision or activation with the same snapshot and selection makes no request. The relief is real and unchanged |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | `jobs`, `RefreshQueue.states`, `App.newestLoads`, `pendingRevision`, `ActivityStore.activity`, the `ArchiveView` list | source observation | Bounded:<br>- `jobs` holds 7 names and 9 parts, but it grows if the registrations run twice in one injector (ANALYSIS-025).<br>- The queue states and `newestLoads` are keyed by fixed names.<br>- `pendingRevision` is a single merged value.<br>- The activity and archive lists are proportional to the selected repositories' catalog and journal. The server bounds that data, and the size behavior is not new in this change |
| Repeated full reads where a change check would do | `ArchiveView.archiveList` (`archiveEntries` × `activityFor`); `formatDate` per entry | performance hypothesis | `archiveList` recomputes only when the catalog, the selection, the filter or the activity changes. Each recompute scans the whole activity list once per archived entry: O(entries × activity), with `Date.parse` in the loop. Each render also builds one `Intl.DateTimeFormat` per entry. Both costs predate this change and were not measured. See ANALYSIS-028 |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | The SignalR hub URL | source observation | A fixed same-origin `/api/live`, with no executable or path lookup. The connection retry deadlines live in `LiveConnectionController`, which this change leaves untouched |

## Findings

### ANALYSIS-020: The Archive filter now resets on every view switch

- Severity: warning
- Related task / requirement: 5.1; design decision 3; roadmap shared decision 1 (behavior stays frozen)
- Locations: `dashboard/src/views/archive-view.ts:29`; `dashboard/src/app.html:642-643`; baseline `dashboard/src/app.ts:247` at `35efb23`
- Observation:
  - At baseline, `archiveFilter` lived on `App`, which exists for the whole page. The typed filter survived a switch to Ongoing and back.
  - Now `ArchiveView` is created inside the `@if` branch and destroyed when the view changes. Its local `archiveFilter` starts empty on every visit.
  - Design decision 3 asked for local component state but did not mention this consequence.
  - No unit or e2e test covers a return visit.
- Proposed improvement and benefit: choose one of two options.
  - (a) Keep the frozen behavior: hold the filter in a store (a small root signal) and read it from the component.
  - (b) Accept the reset and record it as a justified exception in design decision 3.
  - Either way, add a rule to the roadmap for steps 2 to 5: view state that lived on `App` survives view switches unless the change records the reset. Later views carry much more of this state: History's range inputs and search text, Daily's selected day, and the Ongoing filter.
- Behavior-preservation risks: (a) restores the baseline with no DOM change. (b) is a small user-visible change to the frozen contract.
- Evidence type: source observation (baseline versus current component lifetime)
- Verification / measurement plan: a unit test that sets the filter, navigates to `/ongoing` and back through the stub router, and asserts the filter value and the list. Under (b), record the accepted change instead.
- Relationship: none. QA may report it independently.

### ANALYSIS-021: Job order and scope ownership still depend on `App` sequencing the registrations

- Severity: warning
- Related task / requirement: 4.1, 4.2; design decision 2; roadmap shared decision 2
- Locations:
  - `dashboard/src/state/live-sync.ts`: `20-29`, `130-143` (`register`), `155-165` (`enqueue`), `176-180` (`runParts`), `338-344`
  - `dashboard/src/app.ts`: `456-495` (`this.activityStore.registerRefresh()` at 494), `690-692` (`journalScope`)
  - `dashboard/src/state/activity-store.ts:109-115`
- Observation:
  - **Order.** The queue order is the order in which each name is first registered, and the part order is the order of the `register` calls. The documented order holds today only because `App` calls `ActivityStore.registerRefresh()` in the middle of its list. Once the Daily, History and Ongoing stores register themselves (roadmap decision 2), the order will follow injection order or whichever `App` line calls them. `App` stays the hidden sequencer.
  - **Scope.** Exactly one part may supply a scope. If no part supplies one, `job.scope?.() ?? null` skips the job forever, silently (`live-sync.ts:157` and `340`). The `journal-view` scope is `App.journalScope()`: the view, the repositories and History's `rangeKey()`. In step 3, `rangeKey` moves to a History store; in step 4, Ongoing registers its own part. Under the one-scope rule, `App` must then build the scope from other owners' state. Otherwise a refactor that drops the scoped part silently stops the journal refresh.
  - **Concurrency.** "Run in registration order" really means "start in registration order". The parts run concurrently (`Promise.all`), as at baseline. An owner that expects them to run one after another would be wrong.
  - **Context capture.** `reconcileDomains` captures `selectionEpoch` when the reconcile begins. `enqueue` and `runNow` build the context only when the job starts, with an empty `changes` set. Today's jobs ignore the context. A step-5 reader job that relies on `context.selectionEpoch` would behave differently depending on which path queued it.
- Proposed improvement and benefit:
  1. Declare the ordered job table (`name`, `depends`) once, in `LiveSyncService` or in a `refresh-jobs.ts` constant. `register` attaches a part to a declared name, and throws for an unknown name or for different domains. The order no longer depends on who registers first, and the queue order is identical to today's.
  2. Let each part contribute an optional scope segment, joined in the declared part order. Alternatively, keep one scope function that reads only stores (see ANALYSIS-024).
  3. Throw on the first reconcile if a declared job has no scope part, so that `null` keeps its single meaning: "does not apply now".
  4. Document the start-order concurrency, and when the context is captured on the `enqueue` and `runNow` paths.

  Benefit: steps 2 to 5 can register from their stores without editing `App.registerRefreshes`. The guarantees of decision 2 are then enforced in code rather than kept by convention.
- Behavior-preservation risks: scope strings must stay pure functions of the same inputs. Joining segments changes the token text, but not when two tokens are equal. The declared order must stay exactly: catalog-and-reader, reviews, read-summary, open-read-baseline, search, journal-view (view, then activity, then detail), daily-digest.
- Evidence type: source observation
- Verification / measurement plan:
  - The existing order and token tests in `live-sync.spec.ts`.
  - One new test that registers in a shuffled call order and asserts the declared queue order.
  - `app.reliability.spec.ts` and `c06-realtime.spec.ts`, unchanged.
- Relationship: ANALYSIS-024

### ANALYSIS-022: `LiveSyncService` exposes mutable internals that `App` and the specs drive directly

- Severity: warning
- Related task / requirement: 4.1, 4.2; roadmap shared decision 3 (read-only signals and intent methods)
- Locations:
  - `dashboard/src/state/live-sync.ts`: `65`, `78-79`, `81-86` and `94`. These lines declare public mutable members: `liveAnnouncement`, `lastSuccessfulRefresh`, `unauthorized`, `journalSnapshot`, `digestRevision`, `forceNextSnapshot`, `liveConnection`, `revisionTracker` and `authorizationEpoch`.
  - `dashboard/src/app.ts`: `541` (`this.unauthorized.set(false)`), `614-615`, `645-649`, `696-723` (`refreshDaily`, `queueDailyRefresh` and `activateLiveScope`), `877`, `2602-2609`, and the `open-read-baseline` closure at `302-306`.
- Observation:
  - `App` still calls the connection controller directly: `retry`, `resume`, `authorizationLost`, `markReconciled` and `markPaused`.
  - It reads `revisionTracker.desired()` and `.pending()`.
  - It writes `forceNextSnapshot`, `journalSnapshot`, `digestRevision` and `unauthorized`, which makes it a second writer next to the service.
  - `refreshDaily` and `activateLiveScope` encode the live policy inside `App`: queue against the desired revision when connected, otherwise load now, then mark the connection reconciled or paused. That is exactly what step 2 (Daily) must take along. With the current surface, step 2 would copy these reach-ins into a Daily store.
  - The job closures repeat the service's own guards: `selectionEpoch` twice in catalog-and-reader, and the authorization check in open-read-baseline.
  - The specs use `setLiveStatus` 82 times, `revisionTracker` 32 and `liveConnection` 25. Part of the public surface is therefore a test seam.
- Proposed improvement and benefit: add intent methods, then make the fields private and expose signals through `asReadonly()`.
  - `refresh(name, { retryFailed })`: enqueue, or run now when not connected (the body of `refreshDaily`).
  - `activate(names)`: the body of `activateLiveScope`, including marking the connection reconciled or paused.
  - `retry()` and `resume({ force })`, which absorb `forceNextSnapshot`.
  - `seed({ journalSnapshot, digestRevision })`.
  - `clearAuthorizationFailure()` and `connectionAuthorizationLost()`.
  - A `RefreshContext.stale()` helper for the job closures.

  Suggested timing:
  - Step 2: `refresh` and `activate`.
  - Step 5: the rest.
  - Throughout: keep the spec seams through a test helper, following decision 7.
- Behavior-preservation risks:
  - `forceNextSnapshot` must still be consumed by exactly the next `onSnapshot`.
  - The force flag must still be set before retry or resume.
  - The `retryStartup` reset of `unauthorized` must keep leaving `authorizationEpoch` unchanged.
- Evidence type: source observation
- Verification / measurement plan:
  - The live-status, reliability and live-sync specs, with retargeting-only edits.
  - A grep gate: no `liveSync.liveConnection` or `liveSync.revisionTracker` left in `app.ts`.
- Relationship: ANALYSIS-027

### ANALYSIS-023: The newest-load supersession helper (`joined`) stays in `App` and is lent to stores

- Severity: suggestion
- Related task / requirement: 3.3; roadmap shared decisions 2 and 3
- Locations: `dashboard/src/app.ts:724-744`, `445`; `dashboard/src/state/activity-store.ts:82-85`, `136`
- Observation:
  - `ActivityStore` borrows `App.joined` through its host.
  - Seven other `App` loaders also use `joined`: catalog, reviews, summary, history, ongoing, document and search. Every later step that moves one of them into a store will need the same callback.
  - The helper depends only on `report` (for a 401 from a superseded call) and on `App.destroyed`.
- Proposed improvement and benefit:
  - Extract a `NewestLoads` helper into `state/`, with `run(name, fn, whenAlone)`, constructed with `report` and an `isDisposed` callback.
  - Use one instance per store, or one shared root instance.
  - Do this in step 2, before a second store needs the helper.
- Behavior-preservation risks:
  - The loader names are unique, so splitting the map is equivalent.
  - A 401 must keep reaching `App.report`.
  - Keep the `whenAlone` defaults: `false`, and `true` for search.
- Evidence type: source observation
- Verification / measurement plan: move the "yields to the newest call" assertions into the helper's spec. The ActivityStore and reliability specs stay unchanged.
- Relationship: none

### ANALYSIS-024: The remaining host hooks are navigation state; a small view-state service would let stores own their scopes

- Severity: suggestion
- Related task / requirement: design decision 2; roadmap target state
- Locations:
  - `dashboard/src/state/live-sync.ts:32-41`
  - `dashboard/src/state/activity-store.ts:86-87`
  - `dashboard/src/app.ts:431-450`, and the `view()` reads in the job closures (`314-327`)
- Observation:
  - Stores still call back into `App` for two navigation values: `selectionEpoch` and `historyOpen` (`view() === "history"`).
  - Later owners' scopes need the same values: the Daily scope includes `selectionEpoch`, and the `journal-view` scope includes `view()`.
  - The roadmap target state names no owner for the current view or the navigation epoch.
- Proposed improvement and benefit: a decision for the orchestrator and the user.
  - Add a root `ViewState` holding the `view` signal and `selectionEpoch`, written only by `App.routeChanged`.
  - The two hooks then become injected reads, and stores can supply their own scope parts (ANALYSIS-021, point 2).
  - The natural place is step 2.
- Behavior-preservation risks:
  - The epoch must increment at exactly the same points.
  - The view must be written before the dependent loads start.
- Evidence type: source observation
- Verification / measurement plan: the supersession tests in `live-sync.spec.ts` and `app.reliability.spec.ts`, unchanged.
- Relationship: enables ANALYSIS-021

### ANALYSIS-025: Root services hold page-lifetime state, so a second `App` in one injector fails silently

- Severity: suggestion
- Related task / requirement: 3.3, 4.1; question (e)
- Locations:
  - `dashboard/src/state/live-sync.ts`: `95`; `114-116` (`attach` replaces the host); `130-143` (`register` appends); `183-184` (`start` does nothing while `liveConnection` is set); `221-226` (`destroy` sets `destroyed` permanently and keeps `liveConnection`)
  - `dashboard/src/state/activity-store.ts:100-106`, `109-115`
  - `dashboard/src/app.ts:456-495`, `507-524`
- Observation:
  - `App.ngOnDestroy` disables the root service permanently.
  - A second `App` in the same injector would get a dead service: `start()` returns early, and every reconcile returns `false`.
  - It would also register its 8 parts again, next to the old parts, whose closures still capture the destroyed `App`. `ActivityStore` would gain a second part.
  - `attach` silently replaces the hosts.
  - The root status `effect` is harmless.
  - This is safe today only because production bootstraps once and every spec resets `TestBed` between App instances (for example `app.board.spec.ts:350` and `431`). Nothing enforces it, and the failure is silent: work runs twice, or never.
- Proposed improvement and benefit:
  - `attach` throws when a host is already attached. Alternatively, it returns a `detach` that clears the host, the jobs, the queue, `destroyed` and `liveConnection`.
  - `register` returns an unregister function, wired through `DestroyRef`.
  - Record in roadmap decision 2 that only root stores and the shell register. A view component must not register, because it is recreated on every switch.
- Behavior-preservation risks: none in production. A spec that creates two Apps without a reset would now fail loudly, which is the intent.
- Evidence type: source observation
- Verification / measurement plan: one `live-sync.spec.ts` case. Either a double attach throws, or attach, detach and attach again leaves one set of parts and a working `start`.
- Relationship: none

### ANALYSIS-026: The `ArchiveView` lookup passthroughs should not become the template for steps 2 to 5

- Severity: suggestion
- Related task / requirement: 5.1; design decision 3; question (d)
- Locations: `dashboard/src/views/archive-view.ts:19-21`, `39-56`; `dashboard/src/views/archive-view.html:84-85`, `97`
- Observation:
  - Four methods only forward to the stores: `repositoryLabel`, `sourceShort`, `statusLabel` and `formatDate`.
  - Two methods do real work: `commentCount` and `openChange` adapt the step-1 input/output boundary, and both disappear in step 5.
  - Copied into Daily, History, Ongoing and the reader, the forwarding pattern adds about 4 to 6 one-liners per view, mirroring the `App` delegates.
  - Pure pipes are not an option: they would not refresh when catalog labels or the timezone change.
  - `map(repositoryLabel.bind(this)).join(' · ')` appears here and in the 9 `repositoryLabel` uses in `app.html`.
- Proposed improvement and benefit:
  - Inject the stores as `protected readonly` and call them from the template for pure lookups, for example `catalog.repositoryLabel(id)`, `format.formatDate(v)` and `format.statusLabel(s)`.
  - Keep methods only for boundary adapters and view logic.
  - Optionally add `CatalogStore.repositoryLabels(ids)`.
  - Add one line to the cascade check in roadmap decision 8: the host element is `display: inline` by default. That is harmless here, because `.workspace main` is a block. Later views must check whether their parent uses flex or grid, and whether any rule crosses the host.
- Behavior-preservation risks: none. The calls and the rendered text are the same.
- Evidence type: source observation
- Verification / measurement plan: the `ArchiveView` DOM spec, unchanged, and identical Archive screenshots.
- Relationship: ANALYSIS-027

### ANALYSIS-027: Alias and delegate inventory; one delegate is dead, and the live-status aliases have no removal step

- Severity: suggestion
- Related task / requirement: 6.2; roadmap shared decision 5
- Locations: `dashboard/src/app.ts:152-163`, `235`, `254-260`, `894-926`, `1078-1080`
- Observation: the inventory below. "Uses" counts occurrences in `app.html` / `this.<name>` in `app.ts` / `app.<name>` in specs.

  | Member | Kind | Uses | Removable at |
  | --- | --- | --- | --- |
  | `latestActivity` | method delegate | 0 / 0 / 0 (also dead at baseline) | now |
  | `liveStatus` | alias | 0 / 0 / 33 | now (retarget the specs) or step 5 |
  | `activity` | alias | 0 / 2 / 10 | step 4 |
  | `timezone` get/set | accessor | 1 / 26 / 11 | setter in step 3; reads in steps 4 and 5 |
  | `repositoryLabel`, `statusLabel`, `formatDate`, `formatTime`, `sourceLabel`, `sourceShort` | method delegates | 9, 9, 12, 4, 1, 1 in the template | with the last template that uses each one; the reader and detail uses in step 5 |
  | `catalog`, `selectedRepos` | aliases | 8/13/12 and 5/22/11 | step 5 |
  | `presentedLiveStatus`, `liveBarVisible`, `liveAnnouncement`, `lastSuccessfulRefresh`, `unauthorized` | aliases | shell template | no step |

  - The method delegates are what decision 5 says not to add.
  - The target state has a Shell component, but no step extracts it. Step 5's "remove the remaining aliases" therefore cannot cover the live-status aliases that the shell reads.
- Proposed improvement and benefit:
  - Delete `latestActivity` now, and update the design.md context line that mentions it.
  - Either amend decision 5 to allow template-facing delegates until their last template moves, or expose the stores to `App`'s template (ANALYSIS-026).
  - Decide whether the shell keeps the live-status aliases, or reads `liveSync` directly from step 5 on.
  - Use the table above for task 6.2.
- Behavior-preservation risks: none.
- Evidence type: source observation (grep counts at the reviewed identity)
- Verification / measurement plan: `npm test` after each removal, plus a grep for the removed names.
- Relationship: ANALYSIS-022, ANALYSIS-026

### ANALYSIS-028: `DisplayFormat` does not yet hold all timezone formatting; per-call formatter construction (hypothesis)

- Severity: suggestion
- Related task / requirement: 3.2; roadmap target state
- Locations:
  - `dashboard/src/state/display-format.ts:16-38`
  - `dashboard/src/app.ts`: `674-686` (`lastRefreshLabel`) and `914-920` (`day`)
  - The repeated `localDate(this.now(), this.timezone)` at `app.ts:694`, `1126`, `1424`, `2569` and `2586`
- Observation:
  - `day()` and `lastRefreshLabel()` format in the reporting timezone, but they stay in `App`. Daily and History will need `day()`.
  - Performance hypothesis, not measured: `formatDate` and `formatTime` build a new `Intl.DateTimeFormat` on every call. With zoneless signal rendering this happens only on relevant changes, so the cost is likely small. `DisplayFormat` is now the single place where formatters could be cached.
- Proposed improvement and benefit:
  - Move `day()`, a `today()` helper and the last-refresh formatting into `DisplayFormat` in the first step that moves one of their consumers.
  - Optionally cache the formatters per timezone in `computed`s, with a fallback when construction throws.
- Behavior-preservation risks:
  - Keep the fallbacks: the raw value, an empty string, and `value.slice(0, 10)`.
  - `lastRefreshLabel` uses the `undefined` locale with `dateStyle` and `timeStyle`. Keep it separate from the `en-GB` formatters.
- Evidence type: performance hypothesis (cost); source observation (placement)
- Verification / measurement plan:
  - Add `day()` and fallback cases to the `display-format.spec.ts`.
  - To test the hypothesis, render `ArchiveView` with about 1,000 entries in a unit probe, with and without caching. Adopt caching only if the difference is material.
- Relationship: none

### ANALYSIS-029: Store surfaces are cohesive; small leaks and one candidate shared selector

- Severity: suggestion
- Related task / requirement: 3.1, 3.3; question (b)
- Locations: `dashboard/src/state/activity-store.ts:97-99`, `113`, `132`; `dashboard/src/state/catalog-store.ts`; `dashboard/src/app.ts:338-342` (`filteredChanges`)
- Observation:
  - The boundaries are right, and nothing is misplaced beyond ANALYSIS-023 and ANALYSIS-028:
    - `CatalogStore`: the catalog, the selection and the labels.
    - `DisplayFormat`: the timezone and the display text.
    - `ActivityStore`: the activity, its readiness, the load and its refresh part.
  - `ActivityStore.scope` and `activity` are writable from outside, and the specs seed them directly (6 sites for `scope`, 10 for `activity`). `loadNow` keeps the readiness invariant by writing both together, but outside writers can break it.
  - The registered part checks `historyOpen()`, and `load()` then checks it again.
  - `filteredChanges` stays in `App`, while `ArchiveView` repeats the in-scope filter through `archiveEntries`.
- Proposed improvement and benefit:
  - Step 4: expose `activity` and `scope` through `asReadonly()`, and give tests a `seed(list, repositories)` intent.
  - Drop the redundant `historyOpen()` check.
  - Step 4: consider a `CatalogStore.inScopeChanges` computed, shared by the board, Daily and Archive.
- Behavior-preservation risks: a seed must write `scope` and `activity` together. Spec edits must stay retargeting-only.
- Evidence type: source observation
- Verification / measurement plan: the `activity-store`, board, daily and links specs.
- Relationship: ANALYSIS-023, ANALYSIS-028

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none | — | No rechecks were assigned. ANALYSIS-001..004 were not revisited | not performed |

## Assessment and limitations

**Scope covered:** the stores, `LiveSyncService`, `ArchiveView` (TS, template and SCSS), the `App` integration and its call site, the test helper, the members the specs touch, and the global stylesheet diff with the partial headers.

**Answers to the questions:**

- **(a) Registration API.** The shape is right: parts that share a name, `null` meaning "not now", the run context, and a host for the navigation epoch. The behavior moved without change.
  - Before step 2, it needs three tightenings (ANALYSIS-021): a declared job order, scope segments that owners contribute (or a view-state service, ANALYSIS-024), and an error instead of a silent skip for a job without a scope.
  - The coupling to `App` that remains is the connection, tracker and force-flag reach-ins, plus the enqueue-or-load policy in `refreshDaily` and `activateLiveScope` (ANALYSIS-022). Step 2 should absorb these as intent methods rather than copy them.
- **(b) Store boundaries.** Cohesive. `joined` and the rest of the timezone formatting should leave `App` next (ANALYSIS-023, ANALYSIS-028). The small leaks are in ANALYSIS-029.
- **(c) Aliases and delegates.** The inventory and removal order are in ANALYSIS-027. `latestActivity` can go now. The five shell live-status aliases have no planned removal step.
- **(d) ArchiveView passthroughs.** Keep `commentCount` and `openChange` as boundary adapters. Replace the pure lookup passthroughs with template calls on `protected` stores (ANALYSIS-026).
- **(e) Root-service state.** Yes, it is fragile: a second `App` in one injector fails silently, and today only test discipline prevents that. Fail-fast guards are cheap (ANALYSIS-025).

**Behavioral point:** one, ANALYSIS-020. The Archive filter resets on every view switch, which contradicts roadmap decision 1 unless the change records it as accepted. The same question applies to every later view's local state.

**Limitations:**

- No tests, builds or probes were run; functional checks belong to `qa-002`.
- The performance points are hypotheses only.
- The client refused the report write. Nothing else was written, and the identity matches before and after.

**Decisions needed (orchestrator or user):**

- ANALYSIS-020: restore the filter, or record the reset as accepted.
- ANALYSIS-021 and ANALYSIS-022: fix them in this change, or in step 2.
- ANALYSIS-024: whether to add a view-state service to the roadmap.
- ANALYSIS-027: the fate of the shell live-status aliases, and how decision 5 applies to the template delegates.
