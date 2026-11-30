# Roadmap: dashboard modernization

Started on 2026-11-14. This is the shared plan for splitting the WorkLog dashboard into components, moving its styles to SCSS, and making it installable. Each step is delivered by its own OpenSpec change. A change links to this roadmap and records only what is specific to its step. Update the status column as each change finishes. This page tracks steps, not tasks.

## Goal

Today `dashboard/src/app.ts` holds about 3,000 lines of logic, `app.html` about 1,500 lines of template, and one global `styles.css` 3,269 lines of rules, so every view, the live-update pipeline and the reader share a single component. The end state is a dashboard made of focused view components that can be tested separately, styled in SCSS, and installable as an app. This is for long-term maintainability: changes should be scoped to the view or the data they touch.

## Target state

```
state (one AppStore, a signalStore built from feature slices)
  withDisplay       timezone, date/time labels
  withCatalog       catalog, repository selection
  withClock         clock tick, replaceable time source
  withViewState     current view, navigation epoch
  withActivity      per-change first/latest activity
  withDaily, withHistory, withOngoingData, withReader, withPreferences   (added by steps 2-5)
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
  installable PWA; when WorkLog is not running it says so and shows how to start it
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
5. **Transition aliases.** While a signal's consumers are still in `App`, `App` exposes the moved signal as the same instance, for example `catalog = inject(AppStore).catalog`. Methods are not aliased, with one exception: while `App`'s own template still calls a moved method, `App` keeps a one-line delegate until the last template that uses it moves. Each step removes the aliases it makes unnecessary, and step 5 removes the remaining ones.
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
| 4 | `extract-dashboard-ongoing-view` | Ongoing rows, board order and drag/drop, review inbox, `OngoingView` | done (2026-11-30) |
| 5 | `extract-dashboard-reader` | Reader, read marks, reviews, comments, detail drawer, `ReaderOverlay`, `DetailDrawer`; removes the remaining aliases | planned |
| 6 | `route-dashboard-views` (optional) | Routed components and lazy loading in place of the `view()` switch | planned |
| 7 | `make-dashboard-installable` | Web app manifest, service worker, "WorkLog is not running" screen | planned |

Step 2 takes the board as an input of `DailyView`: the board's inputs are tied to the paged timeline load, the shared journal-view job, preferences persistence and the clock arming, so it stays in `App` until then. Step 4 now owns Ongoing board data, order, repository presentation, Daily projections and the root time-boundary scheduler through `AppStore`; `DailyView` and `OngoingView` consume those selectors directly.

Steps 2-5 go in this order: from least to most coupled to live sync, with the reader last because it carries the most recently stabilized behavior (History paging and reader position across live refreshes). Step 7 doesn't depend on the split and can be moved earlier if needed.

## Step 4 outcome and remaining work

Step 4 extracts `OngoingView` inside the existing `view()` switch and completes the Ongoing data, board, Daily projection and time-refresh ownership described above. The view owns its board interactions, drag/focus handling and scoped inbox groups. The shell still supplies the shared review inbox, read summary and editor preference through typed inputs, and receives typed navigation, reader, copy-selection and preference outputs. Shared inbox loading, reader state and mutations, debounced preference persistence, global error/authorization policy and the reader overlay remain shell-owned and are carried into step 5. Repository palette rules and shared `TicketList` internals remain global.

## Carried into step 5

Steps 2 and 3 keep the single root `AppStore`, the one `NewestLoads` host, explicit refresh slots, and the current job names, scope and order. `HistoryView` and shared search now read their state from their slices; the shell still coordinates data that has not moved. The remaining ownership boundaries are:

- **Mixed journal dispatcher — completed in step 4.** `withOngoingData` now participates in the shared journal refresh through the existing store and preserves its scope, part order and guards.
- **Clock timer, board and Daily projections — completed in step 4.** `withTimeRefresh` owns the late root timer composed after clock and data slices. It removes the former armer/install-arm API and preserves elapsed-time, visibility, timezone and lifecycle guards. Daily Today lines, presentations and blockers are store selectors; `DailyView` reads the store directly. The two `daily-digest` runs (`loadDaily` and guarded `guardedDaily`) remain distinct.
- **Preferences and reader/reporting policy — step 5.** `App` still owns the debounced bounded preference save path and editor selection persistence. Ongoing receives its editor value through an input and emits changes back to the shell. Step 5 adds `withPreferences` and moves the reader, read marks, shared inbox loading, reviews, comments and detail drawer. The shell's global error and authorization policy stays with `App.report`, `authorizationLost` and `authorizationRestored` until that step moves those intents and `LiveSyncHost`'s remaining `retry`/`resume`, `seed` and authorization state.
- **Copy and shared components.** `TicketList` remains shared by every view; its copy calls use `withFeedback`, so views need no copy output. Reader copy-link fallback (`copyFallback` and its own box) remains separate from `withFeedback.copy` until step 5 resolves the reader boundary.
- **Remaining aliases.** `catalog`, `selectedRepos`, `view`, `activity`, `timezone`, `selectionEpoch`, and feedback reads (`notice`, `copyToast`, `manualCopy`) stay on `App` only while its shell or later-moving views still consume them; step 4 and step 5 remove each with its final consumer. `day()` and last-refresh formatting already live in `withDisplay`.

## Open questions

- **Shell extraction** (ANALYSIS-027). The target state has a `Shell` component, but no step extracts it, so the live-status aliases the sidebar and topbar read have no removal step. Options: fold the shell into step 5, or add a separate step.

## Step 7 outline: installable dashboard

This step changes behavior, so unlike steps 1-6 its change carries spec deltas for `work-dashboard`.

- **What makes it possible:** the dashboard is served at `http://127.0.0.1:47831` by default, and loopback is a secure context, so a service worker can register over plain HTTP. The auth cookie lasts 365 days, so an installed app reconnects without a new connect link. `worklog dashboard` reuses a server that is already running.
- **Installable:** a web app manifest (name, icons, standalone display, theme color) and the Angular service worker caching the app shell. Required CSP adjustments are made on the server.
- **When WorkLog isn't running:** a PWA cannot start a native process. The cached shell shows a WorkLog screen instead of the browser's connection error. The screen:
  - says the dashboard server is not running;
  - shows `worklog dashboard` with a copy action, and mentions the Start-menu shortcut where one exists;
  - checks `/health` in the background and continues into the dashboard as soon as the server responds.
- **Updates:** a new WorkLog version must replace the cached shell cleanly, so a stale dashboard never runs against a newer server.
- **Known limit:** the installed app is bound to its origin, including the port, so a custom `--port` needs its own install.
- **Later, not in scope:** a registered `worklog:` link that starts the server from the "not running" screen.
