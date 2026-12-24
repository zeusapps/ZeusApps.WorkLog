# Roadmap: dashboard modernization

Started on 2026-11-14. This is the shared plan for splitting the WorkLog dashboard into components, moving its styles to SCSS, and giving it an application window of its own. Each step is delivered by its own OpenSpec change. A change links to this roadmap and records only what is specific to its step. Update the status column as each change finishes. This page tracks steps, not tasks.

## Goal

Today `dashboard/src/app.ts` holds about 3,000 lines of logic, `app.html` about 1,500 lines of template, and one global `styles.css` 3,269 lines of rules, so every view, the live-update pipeline and the reader share a single component. The end state is a dashboard made of focused view components that can be tested separately, styled in SCSS, and shown in its own application window. This is for long-term maintainability: changes should be scoped to the view or the data they touch.

## Target state

```
state (one AppStore, a signalStore built from feature slices)
  withDisplay       timezone, date/time labels
  withCatalog       catalog, repository selection
  withClock         clock tick, replaceable time source
  withViewState     current view, navigation epoch
  withActivity      per-change first/latest activity
  withDaily, withHistory, withOngoingData, withPreferences, withReviewState,
  withReader, withSession                                      (steps 2-5)
  withDetail                                                   (delivered in step 5)
services
  LiveSyncService   live connection, status, declared refresh jobs, queue
  NewestLoads       newest-call supersession of the loaders

components
  Shell (sidebar, topbar, repository filter, live bar)
    +-- OngoingView | HistoryView | ArchiveView | DailyView
    +-- ReaderOverlay
    +-- DetailDrawer
  each with its own .scss next to it

styles
  styles.scss  ->  _tokens.scss  (theme custom properties)
                   _base.scss    (shared primitives: panel, badge, chip...)
                   _mixins.scss  (breakpoints, repository-color map)

app
  `worklog dashboard` starts the local server and shows the dashboard in its own desktop window;
  a Start menu entry starts it, and `--no-open` keeps the foreground server for a browser
```

## Shared decisions

These apply to every step unless a change records a justified exception.

1. **Behavior stays frozen during the split (steps 1-6).** No change to user-visible behavior, URLs, preferences or APIs. The existing `work-dashboard` requirements are the contract. The Playwright suites (`e2e/dashboard.spec.ts`, `e2e/c06-realtime.spec.ts`) must pass unchanged after every step. Split changes set `skip_specs: true`.
2. **State before views.** A view moves only after the data it shows has an owner outside `App`. The live revision pipeline refreshes every view, so it moves first (step 1). Each data owner registers its own refreshes with `LiveSyncService`, keeping the same job names, domains, tokens, order and guards.
3. **One application store, built with `@ngrx/signals`.** *(Replaces the earlier "plain services, no state library"; decided on 2026-11-15, see [`introduce-dashboard-app-store`](../../openspec/changes/archive/2026-11-15-introduce-dashboard-app-store/design.md).)*
   - State lives in one root `AppStore` (`signalStore`), and each feature adds its own slice (`with<Name>`) in `state/with-<name>.ts`. Steps 2-5 add slices to it and do not reshape it.
   - State is protected: only the slice's intent methods write it. Selectors are `computed` signals that project the tree for views. Lookups that take an argument stay as methods.
   - No actions, reducers or effects. A load stays a plain async method, because live sync awaits its result.
   - `LiveSyncService` and `NewestLoads` stay services. A slice attaches its refresh through `withLiveRefresh`, to a job declared in `state/refresh-jobs.ts`.
   - Specs seed state and replace the clock only through `state/app-store.testing.ts`.
   - `withLiveRefresh` is valid only in slices composed into `AppStore`. Its parts and scopes run against the injected instance, so that spies reach them. A slice method that needs that instance gets it from `injectStoreSelf()` (in `state/app-store.ts`); nothing else resolves the store-self token. Modules in the `app-store` import cycle keep cross-references inside function bodies and keep feature factories as function declarations.
   - A refresh scope that reads `now()` or another value no signal announces stays a plain method, evaluated when the refresh compares it, not a `computed` (step 2, `dailyScope`).
4. **Views are child components inside the existing `view()` switch.** The router mapping already works, and the unit specs stub the `Router`. Converting to routed components and lazy loading is an optional step at the end (step 6).
5. **Transition aliases.** While a signal's consumers remain in the shell, `DashboardShell` may expose the moved signal as the same instance, for example `catalog = this.store.catalog`. Methods are not aliased, with one exception: while the shell template calls a moved method, the shell keeps a one-line delegate until the last template that uses it moves. Each step removes aliases it makes unnecessary. The reader/detail audit removed those aliases; shell extraction moved the remaining presentation aliases and browser adapters into `DashboardShell`.
6. **Boundary rule.** A view injects what has already moved. Anything still in `App` reaches the view through inputs and outputs, which later steps replace with injection.
7. **View state survives view switches.** View components are recreated on every switch. State that lived on `App` for the whole page lifetime (filters, inputs, selected day, search text) moves to a root store, not to component-local fields, unless the change records the reset as an accepted behavior change. Templates call injected stores (`protected readonly`) directly for pure lookups such as labels and formatting. Component methods are kept for view logic and boundary adapters only. Only root stores and the shell register refreshes with `LiveSyncService`; view components never do.
8. **Tests move with behavior.** Unit specs covering moved behavior are retargeted to the new owner, with assertions unchanged in substance. Specs for behavior still in `App` keep working through the aliases. Any assertion change beyond retargeting is justified in the change.
9. **SCSS.**
   - Theme colors stay CSS custom properties, because light and dark switch at runtime.
   - Sass is used for structure only: partials, mixins and loops.
   - Use `@use` and `@forward` only, never `@import` (deprecated in Sass).
   - View-only rules live in the view's component `.scss` with default emulated encapsulation. Shared primitives and tokens stay global.
   - Each step keeps the rendered DOM, classes and test IDs identical, and checks the affected view against before/after screenshots in both themes at desktop and 600px widths.
   - **Partials:**
     - Components may `@use` only `_mixins.scss`, which emits no CSS.
     - `_tokens.scss` and `_base.scss` emit CSS and are for the global stylesheet only. A component that used them would duplicate their rules and encapsulate them away.
   - **Repository colors stay global.** The `.repo-dot` and `:root … .board-card[data-repository-color]` rules are theme-level. Under emulated encapsulation, selectors starting with `:root` stop matching, and the sidebar and board share the dot rules. So these rules never move into a component stylesheet.
   - **Rules for a shared component's internal markup** (such as the `.ticket-*` rules, including the three `> ticket-list > .ticket-links` rules) stay global, or move into the component itself. They never go into a view stylesheet: under emulated encapsulation they would stop matching.
   - **Moving a shared primitive** (`.panel`, `.badge`, `.chip` and similar) into `_base.scss` is allowed once no global rule left above it styles the same elements at equal or lower specificity with conflicting properties. Verify each move with the compiled-CSS comparison.
   - **Cascade check per view.** Rules moved into a component gain specificity and load after the global sheet. Before moving a view's section, check that no later global rule, including inside media blocks, targets the moved markup.

## Steps

| # | Change | Moves | Status |
|---|---|---|---|
| 1 | [`extract-dashboard-shell-and-archive`](../../openspec/changes/archive/2026-11-14-extract-dashboard-shell-and-archive/proposal.md) | `CatalogStore`, `ActivityStore`, `DisplayFormat`, `LiveSyncService`, `ArchiveView`; `styles.css` becomes `styles.scss` with partials | done (2026-11-14) |
| 1b | [`introduce-dashboard-app-store`](../../openspec/changes/archive/2026-11-15-introduce-dashboard-app-store/proposal.md) | `AppStore` with the `withDisplay`, `withCatalog`, `withClock`, `withViewState` and `withActivity` slices; declared refresh jobs; `NewestLoads`; live-sync `refresh`/`activate` intents | done (2026-11-15) |
| 2 | [`extract-dashboard-daily-view`](../../openspec/changes/archive/2026-11-15-extract-dashboard-daily-view/proposal.md) | `withDaily` and `withFeedback` slices, `DailyView`, the shared `TicketList`; fail-loud installers | done (2026-11-15) |
| 3 | [`extract-dashboard-history-view`](../../openspec/changes/archive/2026-11-28-extract-dashboard-history-view/proposal.md) | History range, timezone, timeline, search, `HistoryView` | done (2026-11-21) |
| 4 | [`extract-dashboard-ongoing-view`](../../openspec/changes/archive/2026-11-30-extract-dashboard-ongoing-view/proposal.md) | Ongoing rows, board order and drag/drop, review inbox, `OngoingView` | done (2026-11-30) |
| 5 | [`extract-dashboard-reader`](../../openspec/changes/archive/2026-12-02-extract-dashboard-reader/proposal.md) | `withSession`, `withPreferences`, `withReviewState`, `withReader`, `withDetail`; `ReaderOverlay` and `DetailDrawer` with component-owned DOM and styles | done (2026-12-02) |
| 5b | [`extract-dashboard-shell`](../../openspec/changes/archive/2026-12-21-extract-dashboard-shell/proposal.md) | Persistent `DashboardShell` and `DashboardCoordinator`; `App` reduced to root composition | done (2026-12-21) |
| 6 | `route-dashboard-views` (optional) | Routed components and lazy loading in place of the `view()` switch | planned |
| 7 | [`open-dashboard-in-app-window`](../../openspec/changes/archive/2026-12-24-open-dashboard-in-app-window/proposal.md) | Application window hosted by `worklog.exe`, repeat launch that fronts the window, Start menu entry | done (2026-12-24) |
| 8 | [`retarget-dashboard-view-tests`](../../openspec/changes/retarget-dashboard-view-tests/proposal.md) | The root-level `app.*.spec.ts` tests move to the view, component or slice they cover; duplicate unit tests are merged or removed | in progress |

Step 2 takes the board as an input of `DailyView`: the board's inputs are tied to the paged timeline load, the shared journal-view job, preferences persistence and the clock arming, so it stays in `App` until then. Step 4 now owns Ongoing board data, order, repository presentation, Daily projections and the root time-boundary scheduler through `AppStore`; `DailyView` and `OngoingView` consume those selectors directly.

Steps 2-5 go in this order: from least to most coupled to live sync, with the reader last because it carries the most recently stabilized behavior (History paging and reader position across live refreshes). Step 7 doesn't depend on the split and can be moved earlier if needed.

## Step 4 outcome (historical)

At the end of step 4, `OngoingView` owned its board interactions, drag/focus handling and scoped inbox groups. The shell still supplied the shared review inbox, read summary and editor preference through typed inputs and received typed navigation, reader, copy-selection and preference outputs. Those were the ownership boundaries carried into step 5 at that time. Repository palette rules and shared `TicketList` internals remain global.

## Current step 5 ownership

The single root `AppStore`, its one `NewestLoads` host, and the existing live refresh slots, names, scopes and ordering remain in use. Session reporting and disposal, preference persistence, shared review/read-summary state, reader selection/loading/mutations/lifecycle, and activity-detail state/paging/copy preparation now have store feature owners. Ongoing and Archive read the shared review state directly. `ReaderOverlay` owns reader presentation and DOM adapters; `DetailDrawer` owns detail markup and component styles. Reader extraction acceptance is complete.

`App` composes `RouterOutlet` and one persistent `DashboardShell`. The shell owns browser focus/visibility adapters, theme application, navigation, startup presentation and the single document keyboard dispatcher, delegating detail-first and then reader handling. `DashboardCoordinator` remains the sole startup and routing sequencer, and the existing root store remains the sole state/lifetime owner. Shell extraction and acceptance are complete; the architecture reference records the resulting boundary.

`TicketList` remains shared by the views and uses `withFeedback` for its copy behavior. Reader-specific link-copy fallback remains separate from general copy feedback. Repository palette rules, generated Markdown/source rules, shared review entries, shared primitives and `TicketList` internals remain global. Dashboard shell layout and interaction styles are component-scoped, including their responsive rules; reader overlay and drawer styles remain with their components.

## Shell extraction acceptance

The shell extraction moved the sidebar, topbar, repository menu, search surface, startup screen, source notices and footer into the persistent `DashboardShell`, then reduced `App` to root composition. The existing root store and `DashboardCoordinator` retain state and startup/routing ownership. Unit, production-build and browser acceptance passed on the unchanged product target.

Visual acceptance covers the full 222-case design matrix through the verified 212 non-modal pairs from `baseline-008` / `final-005` and the corrected ten-case modal supplement `modal-baseline-001` / `modal-final-001`. These are framework-dependent Release DLL fixtures using pinned baseline and final subjects. The non-modal pair has zero DOM-readiness and computed-style differences, with 32 changed pixels across ten thin separator/border strips; the corrected modal pairs are pixel-identical and assert the selected line anchor, reader position and simultaneous dialogs after Back. Normalized selector inventories match across all 503 selectors. Full provenance, fixture fingerprints, residual differences and capture limits are in the [capture matrix record](../../openspec/changes/archive/2026-12-21-extract-dashboard-shell/evidence/capture-matrix.md) and current [QA report](../../openspec/changes/archive/2026-12-21-extract-dashboard-shell/reports/qa-011.md).

Capture states use synthetic fixture data and controlled API responses. Clipboard success and failure are exercised through a synthetic Clipboard API; this does not test native browser clipboard permissions. Routed views with lazy loading (step 6) and the application window (step 7) were still planned at that time.

## Step 7: application window (done)

This step changes behavior, so unlike steps 1-6 its change carries spec deltas for `work-dashboard`. The change is [`open-dashboard-in-app-window`](../../openspec/changes/archive/2026-12-24-open-dashboard-in-app-window/proposal.md). It replaces the earlier plan, an installable web app with a service worker: that app could not start the server, could show a stale interface against a newer server, and was bound to one port.

- **What makes it possible:** the dashboard already has a loopback server, a lock per data directory, a signed call for a repeat launch, and a one-time connect token that becomes a cookie. A window is authorized the same way as a browser.
- **Window:** `worklog dashboard` starts the server and shows the dashboard in its own desktop window, hosted by the existing `worklog.exe`. The command holds the window and returns when it closes. Closing the window stops the dashboard.
- **Repeat launch:** a second `worklog dashboard` brings the running window to the front.
- **Browser mode:** `--no-open` keeps the foreground server without a window or browser. Both browser test suites use it and stay unchanged.
- **Start menu:** the first launch from an installation adds a "WorkLog" entry, once. The entry is the main way to start the dashboard and shows no console.
- **Without the web view runtime:** a launch from a terminal says so and opens the default browser, as before. A start from the entry shows a message and stops.
- **Known limits:** Windows only. The entry relies on an undocumented option of `conhost.exe`. A browser tab on the same dashboard loses its connection when the window closes.
- **Left for later:** see [follow-ups](../follow-ups.md).

## Step 8 outline: tests follow the parts

Approved by the owner on 2026-12-23, to start after step 7 is merged. It changes no product code, markup or styles, and both browser suites stay unchanged.

- **Today:** 10 files `app.*.spec.ts` test through the root `App`: 218 tests, about 5,700 lines. `app.reliability.spec.ts` alone has 74 tests. No view and no component has a test file of its own.
- **Goal:** each test sits next to the part that owns the behavior and mounts only that part. The same behavior stays covered and no assertion is weakened.
- **Duplicates:** tests that cover the same behavior twice are merged or removed, across all dashboard unit tests. A test is removed only when a list names the test that still covers its behavior. The .NET tests and the browser suites are out of scope.
- **Decided:** a moved test may set up its data in a simpler way, as long as its assertions stay. Tests that cross parts go to test files named after their owner, the shell or the coordinator, and no `app.*.spec.ts` file stays.
- **Order:** an inventory with the owner of each test, the duplicate list and the run time; shared helpers for mounting one view with a seeded store; the small files; daily, board and reviews; live status; `app.reliability.spec.ts` last, as its own group.
- **Checks:** after each group the unit tests pass and the count is compared with the inventory; one deliberate break per group shows that a moved test fails; at the end the run time before and after, and the list of removed tests.
- **Limit:** a test that cannot move without a change to product code stays where it is and goes on a list for the owner.
