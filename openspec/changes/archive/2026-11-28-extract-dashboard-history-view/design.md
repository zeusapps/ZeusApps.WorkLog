# Design

## Context

See [proposal.md](proposal.md) for motivation and scope, and the [roadmap](../../../../docs/roadmaps/dashboard-modernization.md) for the shared decisions. A design is needed because History loading, shared search, live refresh, preferences and the reader cross several ownership boundaries.

Observed implementation:

- `AppStore` already composes display, catalog, clock, view-state, feedback, activity and Daily slices. `withDaily` demonstrates protected state, async intents and store-owned refresh registration.
- `App` owns History controls and drafts, `historyQuery`, `timeline`, loading, pagination epochs and the pending continuation flag. `range.ts` and the timezone helpers in `api.ts` already implement the date semantics.
- `loadHistoryNow` retains the previously loaded row count on same-scope refreshes, follows pages within one snapshot and reissues an overlapping continuation. `app.history.spec.ts` covers those races.
- Search precedes the view switch in `app.html`; a nonblank query displays search results instead of the selected view. Its state is application-wide, with a 300ms debounce and a separate supersession epoch.
- `journal-view` has the ordered parts `view`, `activity`, `detail`. The shell's `view` part dispatches to History or Ongoing and does no view load for Archive. The `search/shell` part independently depends on catalog and document revisions.
- The shell restores and saves preferences, probes remembered timezones, schedules the clock, reports errors and owns the reader/detail drawer. Those owners remain until their planned later steps.

## Goals / Non-Goals

**Goals:**

- Make History state and loading independently testable through the existing root store, with a view that reads that state directly.
- Give shared search its own lifetime and refresh owner without tying it to History component creation.
- Keep the current refresh completion outcomes, snapshot boundaries and user interaction semantics.
- Make remaining shell connections explicit and give each a removal destination.

**Non-Goals:**

- Extracting search markup, the shell, the detail drawer, the reader, Ongoing, preferences persistence or the clock scheduler.
- Adding routing, lazy loading, caching, new state libraries or automatic reactive fetch/save effects.
- Fixing unrelated existing behavior or changing the `work-dashboard` or `openspec-browser` contracts.

## Decisions

### 1. Two feature slices on the existing root store

Add `state/with-history.ts` and `state/with-search.ts`, composed after the slices whose state and methods they consume. Declare those dependencies, following the current feature factories and store-self pattern; do not introduce another store.

History owns:

- The remembered range, grouping, scale and applied ticket filter; date, timezone and ticket input drafts; validation errors; temporary focused day.
- Effective From/Through dates and the last evaluated local date, timeline, loading and the applied query including its snapshot.
- The remembered-timezone marker, separate from the effective timezone in `withDisplay`.
- Range evaluation, controls and validation intents, History querying and pagination. Async methods keep returning their existing outcomes.

Search owns query text, active/archive/all scope, results and loading; its debounce timer and epoch remain private implementation state. All writes go through intents. Preserve typed versus trimmed values and existing clearing behavior. Do not persist search state.

Expose read-only selectors for view projections. Keep freshness scopes that depend on the replaceable clock as plain methods, following `dailyScope`; a computed alone cannot observe a change to the plain time source. Extend the existing testing seam for state that specs cannot initialize through normal intents.

**Alternative:** put search into `withHistory`. Rejected because searching is available from every view, and History can be destroyed while results are displayed.

### 2. Preserve loaders rather than replacing their concurrency model

Move History's algorithm with its epochs, scope comparison, snapshot and continuation flag. Keep the `NewestLoads` keys `history` and `history-more` distinct. Keep the `search` key and its cleared-query completion behavior. Preserve errors from superseded unauthorized calls and the difference between an applied refresh and a later failed reissued page.

The stored History query remains readable by the shell for `openItem` and `refreshDetail`; the detail drawer still captures the applicable query and retains its own observation paging. Timeline geometry is derived from effective bounds, scale and rows with the current formulas; reusable projections become selectors/lookups without changing clipping or date placement.

Errors still go through the configured `NewestLoads` reporter into the shell's current policy. History currently clears the shell error when a load starts: preserve that via a narrow clear-error callback in the existing single `NewestLoads.configure` host, exposed as a load-start method used by History. It must not install another host, silently swallow an unconfigured call, or clear errors for other loaders that did not previously clear them. Global error policy stays in the shell.

Teardown invalidates moved epochs and clears the search debounce when the application shell is destroyed, as the old `ngOnDestroy` did. Destroying only `HistoryView` must not tear down root state or refresh registrations. Follow the store's own teardown as well so isolated slice specs cannot leak timers or publish after disposal.

**Alternative:** replace epochs with effects or subscriptions. Rejected because it changes scheduling and the completion promises live sync uses to acknowledge revisions.

### 3. Search owns its refresh; the mixed journal dispatcher stays temporarily

`withSearch` registers exactly the current `search/shell` slot using `withLiveRefresh`, with the same trimmed-query/scope/repository scope and the same run guard. Remove that registration from `App` and its no-op from `registerShellParts()`.

Keep `refresh-jobs.ts` names, domains, ordered parts and tokens unchanged. `App` retains `journal-view/view`, calling the store's History loader for History and its existing Ongoing loader otherwise, with Archive's existing no-op. Its scope uses the History slice's range key plus the same view and repository fields. `activity` and `detail` stay with their existing owners.

This is a bounded transition exception to each data owner registering its refresh: the `view` slot owns dispatch across data that has not all moved. Step 4, when Ongoing moves, takes over this slot and removes the shell dispatcher. History itself never registers a second competing part, and `HistoryView` registers none.

**Alternative:** split the shared job into new History/Ongoing slots now. Rejected because it changes scope composition and ordering during a behavior-preserving extraction.

### 4. Keep cross-view coordination at the shell boundary

Use named History intents to restore preferences and produce the existing `Preferences.history` shape. Startup keeps its sequencing: repository selection first, remembered-zone validation, state restoration, effective bounds, then initial loads. A server timezone rejection drops a saved zone; a different probe failure retains the saved zone as before. The default server zone is never treated as an explicit user choice.

The view emits a remember event only for successful user changes to remembered controls. Invalid drafts and temporary day focus never trigger preference writes. The shell persists the slice's preference projection through the existing debounced, bounded save pipeline.

A successful timezone change updates `withDisplay`, records the explicit choice and evaluates History bounds. A dedicated output then lets the shell rearm its timer, remember the choice and run the existing cross-view `refreshData` once. Avoid issuing an extra History read before that shared refresh. A rejected zone changes no effective state, saved preferences or results.

The shell timer uses History's evaluated-day state and evaluation intent instead of duplicating them. Keep the existing guards for relative ranges, custom dates, focused days, Daily and visibility resume. No new polling or preference-saving effects are introduced.

Move `day()` and last-refresh timestamp formatting into `withDisplay`, retaining the existing locales, fallback strings and timezone behavior; shell-specific status composition can remain in `App`.

**Alternative:** move preferences and the timer now. Rejected because their dependencies include Ongoing and reader state assigned to later steps.

### 5. HistoryView owns markup and view-only styles

Extract the History branch into `views/history-view.ts`, `.html` and `.scss`, still selected by the existing view switch. Inject `AppStore` for state, formatting and pure lookups; use `TicketList` and shared feedback directly.

Outputs carry item/day selections to the existing detail drawer, change selections to the reader, preference-save requests and accepted timezone changes to the shell. Define typed payloads for row/insight selections and optional day. The shell reads the applied History query from the store; the view does not own a second copy. No search UI moves with this component.

Move only History-specific rules after checking later overrides and media queries. Shared `.daily-panel` rules, search rules, theme primitives and selectors styling `TicketList` internals stay global or with their existing component. Check the new host in the parent layout. Preserve the existing internal DOM, classes, accessible names, links and test IDs, with only the required component host added.

Remove aliases and delegates whose last consumer moves. Keep the same signal instance for any remaining shell consumer; do not retain delegates just to avoid retargeting tests. Inventory remaining adapters and their step 4/5 removal destinations in the roadmap.

**Alternative:** pass all History state and methods as component inputs/outputs. Rejected because it preserves ownership in `App` and repeats the interface the root store already supplies.

## Risks / Trade-offs

- Snapshot or continuation regressions: retarget every existing pagination race assertion; keep live-refresh integration checks and the unchanged browser continuation scenario.
- Premature revision acknowledgement or lost authorization errors: retain newest-call completion outcomes, including cleared searches, failing replacement calls and separate History-more keys.
- Preferences saved from drafts or clock ticks: verify rejected inputs, focused days, default timezone, startup and midnight transitions issue no inappropriate writes.
- Reactive dependencies introduced by moving plain fields into signals: retain current tracking boundaries, especially Daily projections and clock-based scopes; cover request counts and visible cross-view results.
- Scoped styles override global rules or stop matching descendants: compare compiled CSS/cascade and before/after screenshots in both themes at 1440px and 600px, including focused-day and ticket-filter states.
- Temporary shell dispatcher and error-clear callback remain: keep them narrow, documented and covered; remove the dispatcher in step 4 and revisit shell reporting with step 5.

## Migration Plan

No data, preferences, route or API migration is needed. Move state and integration first, shared search second, then History markup/styles; retarget tests alongside the moved behavior. Implementation follows the repository's delegated workflow with both milestone review roles and change-local evidence.

Validate using dashboard unit tests, production bundle budgets, the Release build and both unchanged browser suites, plus a repeated realtime suite and visual comparison. Use isolated fixtures and bounded runs. No installed build or live user data is needed. Rollback restores the prior client implementation; persisted state remains compatible.

There are no unresolved scope decisions. The roadmap's separate shell-extraction question stays outside this change.
