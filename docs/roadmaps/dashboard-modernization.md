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
| 3 | `extract-dashboard-history-view` | History range, timezone, timeline, search, `HistoryView` | planned |
| 4 | `extract-dashboard-ongoing-view` | Ongoing rows, board order and drag/drop, review inbox, `OngoingView` | planned |
| 5 | `extract-dashboard-reader` | Reader, read marks, reviews, comments, detail drawer, `ReaderOverlay`, `DetailDrawer`; removes the remaining aliases | planned |
| 6 | `route-dashboard-views` (optional) | Routed components and lazy loading in place of the `view()` switch | planned |
| 7 | `make-dashboard-installable` | Web app manifest, service worker, "WorkLog is not running" screen | planned |

Step 2 takes the board as an input of `DailyView`: the board's inputs are tied to the paged timeline load, the shared journal-view job, preferences persistence and the clock arming, so it stays in `App` until then. The board becomes a cross-slice selector when `withOngoingData` arrives in step 4.

Steps 2-5 go in this order: from least to most coupled to live sync, with the reader last because it carries the most recently stabilized behavior (History paging and reader position across live refreshes). Step 7 doesn't depend on the split and can be moved earlier if needed.

## Carried into step 3

Step 2 (`extract-dashboard-daily-view`) resolved ANALYSIS-025, 101, 102, 103 and 106: a second host, a second `NewestLoads.configure` or `installArm`, and a report before configuration now throw; the `withLiveRefresh` contract is written down; `registerShellParts()` registers the shell's slots in slice specs; `LiveSyncService.connected` replaces the direct connection read. What is left:

- **Remaining ANALYSIS-022 items**, by step 5: `retry`/`resume`, `seed`, the authorization intents, and making every live-sync field private. The `report`, `authorizationLost` and `authorizationRestored` hooks of `LiveSyncHost` stay on `App` until then, with the reporting policy (`App.report`, the authorization messages).
- **The clock timer** stays in `App` (`armClockTimer`, `timeChanged`): its boundaries depend on board, Ongoing and History data. `withClock` keeps `tick`, `ticked()` and `now()`; `arm()` delegates to a function `App` installs. In step 4 the timer moves into a late feature composed after the data slices (for example `withClockTimer`), because a timer inside `withClock` could not declare those slices as inputs. It reacts to the data it depends on instead of being called by producers, and `arm()`, `installArm` and `withActivity`'s `arm` input go away then.
- **Daily's derived values** (Today's lines, line presentations, blockers) live in `DailyView` and take the board as an input (`null` until the Ongoing rows for the selection have loaded). In step 4, when the board moves into the store, lift them into selectors and drop the inputs. `registerShellParts()` loses the slots that step gives up.
- **Two runs of `daily-digest`.** The Daily slice still carries both: the registered part (`loadDaily`), and the guarded run (`guardedDaily`) that `refresh` and `activate` use.
- **The preference save pipeline** stays in `App` (`rememberDaily`, `remember`); `DailyView` emits `remember`. It moves with `withPreferences` in step 5.
- **Shared components.** `TicketList` is used by every view; its `copy` calls go through `withFeedback`, so a view needs no copy output. Views call `notify` and `copy` on the store.
- **A second copy pipeline** (step 5). The reader's copy-link fallback (`copyFallback`, with its own box) is parallel to `withFeedback.copy`. Step 5 either moves it there or records why its UI differs.
- **Timezone formatting** (ANALYSIS-028). `day()` and the last-refresh label move into `withDisplay` with their first consumer.
- **The aliases on `App`** (`catalog`, `selectedRepos`, `view`, `activity`, `timezone`, `selectionEpoch`, and the feedback reads `notice`, `copyToast`, `manualCopy`) go with the views that read them, and step 5 removes the rest.

Later: in step 4, the board selector and the repository palette in one map (ANALYSIS-001, ANALYSIS-029).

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
