# Remaining dashboard root ownership baseline

## Source identity and method

This inventory describes `dashboard/src/app.ts` and `app.html` at baseline commit `a3048975208dea3fe4fde1f500796c2bebc03a52`. Source was read with `git show a304897:<path>` so later source edits do not affect the inventory. It records current ownership destinations and existing regressions; it is not evidence that any task is accepted.

## App member and template map

| Baseline member / region | Current responsibility | Planned owner | Existing evidence / requirement |
| --- | --- | --- | --- |
| `router`, `store`, `liveSync` | Access to router, root domain state and the existing live connection | Coordinator uses router/store/live service; shell reads presentation owners | app route/reliability/live specs; `work-dashboard` navigation, lifecycle, live recovery |
| `sanitizer`, `newestLoads` injections | Declared injections with no use in this class | Verify no consumers, then remove | baseline source search; no behavior evidence required |
| `catalog`, `selectedRepos`, `preferences`, `view`, `error`, `theme`, `preferencesNotice`, `copyToast`, `manualCopy` | Transition aliases/getter exposing root store state to shell and event handlers | Shell reads `AppStore` directly; remove root aliases | app board/reviews/reliability and root-template rendering |
| `notice` | General dismissible feedback alias from `withFeedback` | Shell reads `AppStore.notice` directly | General feedback, review and reader interactions |
| `ready`, `startupRetrying`, `versionLabel` | Startup state and footer version presentation | Readiness/retry/version intents on `withSession`; shell renders | reliability startup, retry, version-label cases; `Session-aware launch recovery` |
| `liveStatus`, `presentedLiveStatus`, `liveBarVisible`, `liveAnnouncement`, `liveRetrying`, `lastSuccessfulRefresh`, `unauthorized` | Live service presentations plus page retry busy state | Shell derives service presentation directly and owns page retry busy state | `app.live-status.spec.ts`; `Live connection health and recovery`; `Keyboard focus during Retry updates` |
| `timezone` getter/setter | Untracked timezone read and explicit store write | Shell/history action calls existing store intent | reliability timezone and rollover cases; `Time-driven view freshness` |
| `authorizationLostMessage`, `destroyed`, `startupAttempt`, `autoStartLive`, `pendingConnectToken`, `dataLoaded` | Authorization notice, disposal guard, startup single-flight, view-init launch flag, in-memory launch token, initial-load gate | Coordinator; pending token remains transient | reliability token/retry/disposal and live startup cases; `Session-aware launch recovery` |
| `catalogEpoch` | Initialized and incremented on disposal; never read | Remove after confirming no later consumer | baseline references are declaration and disposal increment only |
| `navigating` | Initialized false and read by the route-change guard; never set true in baseline source | Preserve guard intent or remove only with a documented route regression | baseline references are declaration and route guard |
| `repoMenu` | Shell-local open/closed state; filter toggle opens it, scope changes and Escape close it | Dashboard shell | repository filter and keyboard regressions; `Shared repository selection` |
| `readerOverlay`, `detailDrawer` | References to mounted presentation adapters for keyboard dispatch | Dashboard shell | `app.detail-drawer.spec.ts`, `app.spec.ts` Escape case; `Keyboard-accessible reading and navigation` |
| `humanize`, `editorPresets`, `selectedRepoLabel` | Template presentation utilities and selection label | Shell; derive label from selected repositories/catalog | app root render/board coverage; `Shared repository selection` |
| Constructor and Angular lifecycle (`constructor`, `ngAfterViewInit`, `ngOnDestroy`) | Router subscription, store adapter registrations, startup trigger and session disposal | Coordinator owns registration/startup/subscription; persistent shell calls idempotent disposal | reliability lifetime/startup; `Idle refresh cost`, live lifecycle |
| `disposeShellWork`, `invalidateAuthorizationWork` | Invalidate reader/navigation/history/ongoing/search/catalog/review work, release waiters, stop time/preferences work | Coordinator disposal and authorization callbacks; shell remains mounted until actual app teardown | reliability delayed response/authorization and visibility cases |
| `start`, `retryStartup`, `initializeStart` | Capture/remove launch fragment; bootstrap/session verification; parallel catalog/state/info; ordered state restoration; initial route/refresh; start live/time services | Coordinator; typed shell browser adapter handles location/theme DOM | reliability tests for spent token, network retry, startup failure, remembered route/timezone and initial-view load; session recovery requirement |
| `keepFocusOffRetry`, `retryLiveUpdates` | Page retry focus transfer and live retry/snapshot sequencing | Shell owns focus and button busy state; coordinator/service owns retry action | live-status retry focus cases; `Keyboard focus during Retry updates` |
| `presentedLabel`, `labelFor`, `liveIndicatorLabel`, `lastRefreshLabel` | Accessible live header text and refresh age | Shell presentation, derived from `LiveSyncService` and store formatter | live-status accessible label/tooltip cases; `Live connection health and recovery` |
| `activateLiveScope` | Choose daily vs ordinary live scope and activation context | Coordinator; keep job names/order and guarded Daily path | first-launch/live-status/reliability tests; `Cross-process live dashboard updates` |
| `applyTheme`, `toggleTheme` | Apply document theme and persist explicit choice | Shell owns DOM change and invokes store preference intent | reliability/e2e theme restore and toggle; `Dashboard appearance` |
| `repositoryColor`, `trackChange` | Template helper wrappers around store presentation/key functions | Shell binds store functions directly or keeps a presentation-only helper there | `app.board.spec.ts` color parity and view tracking |
| `refreshOverview`, `loadReviews`, `loadReadSummary` | Compatibility delegates to root review owner | Remove; no shell action currently calls delegates | view/review specs and shared review refresh requirements |
| `setEditor`, `rememberDaily`, `rememberBoardOrder`, `rememberHistory` | Preference intent plus explicit save/debounce | Shell invokes corresponding store intents and reminder directly | existing preference and view specs; bounded preference requirement |
| `openInEditor`, `openReview`, `openMatch`, `openChange` | Cross-view navigation/editor actions and route identity selection | Coordinator; shell wires current child outputs | board/reviews/links specs; browser deep-link/search/editor acceptance |
| `toggleRepository`, `selectAll`, `scopeChanged` | Normalize selection, close repo menu, clear search, remember, kick review/activity loads, refresh views, rerun search | Coordinator owns sequence; shell owns menu-close presentation boundary | reliability selection/load/search tests; `Shared repository selection`, `Scoped document search` |
| `changeView`, `refreshData`, `focusHistoryDay`, `acceptedHistoryTimezone` | Router transition and ordered domain refresh actions | Coordinator | daily/history/reliability route and refresh tests; navigation/time requirements |
| `loadHistory`, `loadOngoing`, `evaluate` | Delegates or compatibility methods for store-owned data | Remove or direct store calls; no permanent root wrapper | store feature tests; History and Ongoing requirements |
| `remember`, `persist`, `routeToSave` | Preference debounce and route normalization (strip Daily day) | Coordinator supplies route adapter; shell uses preference intents | reliability explicit save/route tests; bounded preference requirement |
| `routeChanged` | Route parsing, selected view/day, activity refresh, copy chooser, linked repo reveal, document load/clear, remembered route, live scope activation | Coordinator | app spec and reliability/reviews route cases; browser deep links/source selection |
| `visibilityChanged`, `windowFocused` | Time refresh pause/resume, snapshot request and live activation/reevaluation | Shell forwards browser events; coordinator preserves call order | reliability long-hidden and live status cases; time-driven freshness/live recovery |
| `keyboard` and document listener | Sole detail-first, reader-second dispatcher; then close repository menu on Escape | Shell retains one listener, uses existing component adapters | app spec, app.detail-drawer and live-status tests; keyboard-accessible reading |
| `scrollSaveDelay` | Module constant set to 1000ms but unused in baseline `app.ts` | Remove if baseline reference search confirms unused; reader keeps its independent scroll delay | reader-position tests cover actual scroll-save behavior |
| `documentLimit`, `positionLimit`, `ViewName` exports | `app.ts` re-exports preference limits and the view-name type | Move consumers to the owning modules; remove root exports if no longer needed | baseline imports include board and reliability specs for limits |
| `app.html` sidebar and route nav | Brand, view buttons/count, repository list and local/private badge | Dashboard shell template | board/repository color and router specs; navigation and repository selection |
| `app.html` header and page heading | Breadcrumb/title/copy, theme toggle, live indicator, manual refresh, repository filter menu | Dashboard shell template | theme, live-status, repository selection/e2e coverage |
| `app.html` startup / live / notices | Unauthorized/retry, loading/error, live status/announcement, error/preferences/general notices | Dashboard shell template | reliability/live-status tests and browser acceptance |
| `app.html` search and source notices | Search input/scope/results/editor, unavailable/match-limit states and local source detail | Dashboard shell template; `withSearch` remains state owner | `app.links`, reliability, browser search/editor and scoped notice cases |
| `app.html` conditional view switch | Ongoing/Daily/Archive/History selection and their existing typed outputs | Dashboard shell; retain current conditional switch and mounted lifetime | view-specific tests and both browser suites |
| `app.html` source-notice/footer/copy surfaces | Source details, tagline/version and general feedback | Dashboard shell; feedback store remains owner | reliability version/copy specs, browser copy and source cases |
| `app.html` `reader-overlay` and `detail-drawer` siblings | Persistent independent overlays and event connection | Dashboard shell; keep mounted outside ready/search/view condition | reader/detail/reliability and both browser suites |

## Existing test coverage to retarget

| Baseline suite | Existing assertions relevant to ownership transfer |
| --- | --- |
| `app.spec.ts` | default/remembered reader document, root render, repository scope, document-level Escape |
| `app.reliability.spec.ts` | route/detail actions, version footer, spent/expired launch token, single-flight Retry, failed-bootstrap token retention, timezone/startup order, repository scope and response races, hidden-tab resume, time transitions |
| `app.live-status.spec.ts` | first view activation, connecting/reconnecting/paused labels, accessible header/reader status, Retry focus in page and reader, visibility/focus sequencing |
| `app.detail-drawer.spec.ts` | child wiring and detail-first Escape via the one global dispatcher |
| `app.board.spec.ts` / `app.archive.spec.ts` / `app.daily.spec.ts` / `app.history.spec.ts` | shell selection, active route, root callbacks, repository color cues and view refresh wiring |
| `app.reviews.spec.ts` / `app.reader-position.spec.ts` / `app.links.spec.ts` | open-review route, reader lifecycle/keyboard and search/deep-link/editor action wiring |
| `dashboard/e2e/dashboard.spec.ts` | actual shell navigation, search, filters, themes, startup, reader/detail, copy, responsive view checks |
| `dashboard/e2e/c06-realtime.spec.ts` | unchanged live reconciliation and view continuity under external updates |

`app.ts` carries the unused `scrollSaveDelay` and sanitizer/loader injections, an increment-only `catalogEpoch`, and a route guard that reads `navigating` although baseline code never sets it true. Verify exact references before removal. Tests that directly seed `app.ready` or call `App` wrappers must be retargeted to the actual shell/coordinator/store owner; do not retain root forwarding methods solely for tests.
