# Design

## Context

See [proposal.md](proposal.md) for motivation and the [roadmap](../../../docs/roadmaps/dashboard-modernization.md) for shared decisions. The baseline is local `main` at `a304897`, after the accepted reader/detail extraction. `AppStore` already owns domain data, preferences, reviews, reader and detail state. `LiveSyncService` and `NewestLoads` already have a single host configured by `withSession`.

The remaining `App` has three kinds of responsibility:

- Presentation: shell markup, repository-menu state, connection labels, page Retry focus and shared copy surfaces.
- Coordination: bootstrap/catalog/state/info requests, ordered restoration, initial and later route handling, repository-scope refreshes, cross-view actions and disposal callbacks.
- Browser adapters: launch-fragment removal, theme application, focus/visibility events and the global keyboard dispatcher.

`main.ts` currently routes to empty `RouteAnchor` components. Actual views are selected by a conditional in `app.html`; search temporarily replaces that view surface. Reader and detail components are mounted outside the shell layout and conditionally render their own contents. Their lifetime does not depend on the selected view or startup success.

Existing regression coverage includes spent launch tokens with and without a valid session, retrying a network-failed bootstrap from memory, single-flight startup, route-driven copy selection and repository reveal, live status grace periods, page/reader Retry focus, hidden-tab resume and detail-first Escape. Several tests call private `App` methods or seed its local signals and must move to the actual new owner.

## Goals / Non-Goals

**Goals:** separate shell presentation from application sequencing; preserve one root store and live host; make application lifetime explicit; preserve existing asynchronous and DOM behavior; remove the remaining root transition adapters rather than reproduce them as permanent compatibility methods.

**Non-Goals:** reorganizing all store features, introducing a second state tree, changing routes or converting views to routed components, splitting every shell region into a component, unifying reader/general copy feedback, redesigning accessibility or recovery, changing dependency versions, or remediating unrelated deferred reader optimizations.

## Decisions

### 1. Keep one persistent shell below a minimal root

Add `dashboard/src/components/dashboard-shell.ts`, `.html` and `.scss`. `App` composes the existing router outlet and one `DashboardShell`, with no copied shell methods or signals. Keep `main.ts` route anchors and the view conditional unchanged in substance.

The shell contains the original `.app-shell` layout plus persistent `ReaderOverlay`, `DetailDrawer` and general copy feedback as siblings of that layout, retaining their current relative order. Never gate those component instances on readiness, search, route or selected document. Start the coordinator from the shell's after-view initialization, once child presentation hosts exist; a view switch does not start or dispose the coordinator.

The shell injects `AppStore`, `LiveSyncService` and the coordinator directly. It owns transient DOM-facing state such as `repoMenu` and the page Retry button's busy flag. Child views retain their existing typed outputs; the shell connects them directly to store intents or coordinator actions. Do not introduce a generic shell event bus or an input for each store selector.

**Alternative:** move all remaining `App` code into a renamed shell. This preserves the coupling between startup/routing and presentation. A separate coordinator provides a useful test boundary without fragmenting the shell markup.

### 2. Make the coordinator an application-lifetime sequencer

Add `dashboard/src/dashboard-coordinator.ts` as a single application-lifetime injectable owner for sequencing, not another store. It owns startup single-flight promises, the retained pending launch token, initial-load flags, router subscription, and the moved route/scope/action methods. Keep secrets such as the pending launch token out of store state, URLs after capture, logs and evidence.

Extend the existing session feature with protected startup presentation state (`ready`, `startupRetrying` and `versionLabel`) and narrow update intents. Existing error/authorization state remains with its current owner; do not shadow it in the coordinator. Keep preferences, catalog, search, reader, detail and view data where they are. Connection retry/revision state stays in `LiveSyncService`. Derived shell labels read those owners directly.

The coordinator registers the existing session and preferences adapters once. Their historical names may remain: renaming an internal adapter is not a reason to duplicate its owner. The preferences adapter reads readiness and computes the current route to save. Keep the existing Daily `day` exclusion and retained preference fields; do not add reactive persistence effects.

A narrow typed browser adapter supplied by the shell exposes current launch-location values, removal of the handled fragment and applying a theme. It passes primitive values/callbacks rather than DOM elements. The coordinator uses it at the same points as the old startup sequence. The shell owns attachment/detachment, actual DOM access, theme-toggle presentation and focus work; the coordinator never queries rendered elements. Window focus and visibility events are forwarded by the shell to coordinator intents.

On final shell destruction, call the existing idempotent session disposal path. Its coordinator callback invalidates the same domain work and clears timers, pending token and browser callbacks, unsubscribes from router events, and releases foreground waiters. Root destruction reaches the same idempotent path. Late startup and router completions must not start live/time work, navigate or publish state after disposal; retain existing domain invalidation protections and add a coordinator lifetime guard where needed. Closing reader/detail or switching views must not dispose application services.

**Alternative:** component-provide a second store/runtime hierarchy. Rejected because current feature registrations, retained state and host callbacks depend on the single application store and session lifetime.

### 3. Preserve startup and route sequences as explicit operations

Transfer the following operations without opportunistic changes to request shapes, concurrency, error policy or scheduling:

| Operation | Preserved sequence / contract |
| --- | --- |
| Startup | Capture and remove launch fragment; bootstrap; independently verify `info` after a bootstrap 401; load catalog/state/info in the existing parallel arrangement; restore catalog/version/preferences/board/Daily; apply theme; establish repository selection before remembered History timezone validation; seed live snapshot; mark ready; apply opening route; perform initial data and overview refreshes; start live updates and time scheduling |
| Startup retry | One active attempt; retain a token in memory after a network failure; do not treat bootstrap failure alone as a verified session; keep actionable error/authorization surfaces and user-triggered retry |
| Route change | Interpret current view and Daily day; preserve navigation epoch; resolve source/change/path/variant and copy chooser; reveal linked repository when necessary; load or clear reader; remember the route; activate the existing live scope |
| Repository action | Update selection, normalize an empty selection to all, close menu, clear search results, remember preferences, start existing review/activity loads, await existing view refreshes, then rerun a nonempty search |
| View and document actions | Preserve router commands, explicit/remembered/default document selection, note/line anchors, source-qualified variants, and unavailable-change notices |
| Time / focus / visibility | Preserve hidden-tab timer pause, visible resume and snapshot request, focus reevaluation, and live activation order; introduce no polling |

Keep the current Daily guarded-vs-ordinary refresh distinction, historical `shell` live part identifiers, refresh jobs, scopes and ordering. The coordinator does not attach another `LiveSyncHost`, configure `NewestLoads` again or register view/component refresh jobs.

Move cross-view actions such as `openChange`, `openReview`, `openMatch`, editor launch and the repository-scope sequence into the coordinator. Shell-only preference actions can call existing store intents directly, preserving explicit save/debounce behavior. Domain-only delegates such as `loadHistory` need no replacement wrapper when their caller can use the store directly. Do not rewrite equivalent reader component navigation helpers during this change.

**Alternative:** convert to router-owned views during the move. Rejected because it would change component lifetime and acceptance at the same time as startup and shell ownership.

### 4. Keep keyboard and focus work next to the rendered surfaces

Move the single document keyboard dispatcher and reader/detail child references from `App` to `DashboardShell`. Dispatch exactly as today: an open detail receives the event first; otherwise reader handling has priority; only then may Escape close the repository menu. Preserve reader IME/input/delete-confirmation/selector behavior and Tab trapping through the existing adapters. Add no competing document listener to a child or the coordinator.

Move page Retry focus handling into the shell and scope element lookup to its rendered surface. Before disabling/removing the focused Retry button, move focus to the existing focusable header indicator; keep the existing main-content fallback. Never steal focus from a draft. Reader Retry remains owned by `ReaderOverlay` and keeps its distinct busy/focus behavior. Preserve the existing live-region handover while a reader is open, including its initial/connecting/paused/grace-period states.

General copy toast and single-/multiline manual-copy fallback read `withFeedback` directly. Reader-specific link-copy fallback stays inside the reader. Preserve visibility, stacking, dismissal and textarea selection behavior.

**Alternative:** split keyboard listeners among menu, reader and detail. Rejected because independent listeners obscure modal priority and can dismiss more than one surface.

### 5. Move styles according to actual template ownership

Inventory selectors against current consumers before moving them. Shell-only layout, navigation, topbar, heading, repository filter, search, footer and status selectors move to shell SCSS with their corresponding responsive rules. Preserve the effective breakpoints, including 1200, 850 and 600px, existing specificity relationships and component-host layout.

Rules shared with child views, reader or detail remain global unless a complete consumer and cascade check proves sole shell ownership. This includes theme/base primitives, repository dot/palette and board tint rules, generated Markdown/source/review styles, `TicketList` internals, shared empty/message/spinner styles and mixed selectors such as search/review row layouts. Split a mixed selector only with equivalence evidence. General feedback styles can move only when reader/shared consumers retain the same styling; class names such as `reader-toast` are not proof of exclusive ownership.

Use the established component SCSS conventions and global partials. Do not introduce deep selectors, disable encapsulation or manually stamp framework attributes. Compare compiled selectors and computed styles, not just class-name presence. Keep meaningful DOM structure/classes/labels/test IDs; account explicitly for the new component host.

**Alternative:** move contiguous blocks out of `styles.scss`. Rejected because shell and shared rules are interleaved, including later responsive overrides.

### 6. Retarget evidence and remove compatibility remnants

Produce a change-local ownership/coverage map from current `App` members and template regions to their destination and requirement/regression. Existing tests that call private startup/route methods move to coordinator tests; rendered controls and keyboard tests target the shell; retain a small root composition test. Update `app-live-test-helpers.ts` and other harness types to resolve actual owners rather than preserve a fake `App` facade. Keep assertions unchanged in substance and explain any necessary assertion change.

Verify unused remnants before removing them, including `scrollSaveDelay`, the unused sanitizer/loader injections, `catalogEpoch`, `navigating`, and test-only delegates. A member used by a test needs its test retargeted to the actual behavior owner; it is not automatically dead code. Finish with one owner per remaining concern and no root compatibility aliases.

Both existing browser suites remain unchanged. Baseline/final captures must render the actual dashboard in isolated framework-dependent Release fixtures, accurately labeled as such. Cover Ongoing/Daily/History/Archive, repository menu, search results/empty/limited/unavailable states, startup loading/error/unauthorized, notices, connecting/reconnecting/paused status, general copy surfaces and modal coexistence. Use both themes at 1440, 1100, 850, 600 and 390px, plus checks immediately around 1200 and 850px layout transitions. A documented matrix may mark genuinely inapplicable combinations with a reason; every captured baseline case needs a matching final case. Freeze time/fixture data where relevant and explain every visual difference.

Run the project-facts unit, production dashboard, Release .NET and browser commands with bounded timeouts and captured logs. Include a standalone realtime browser repeat after final source edits. Required milestone and completion reviews follow the delegated workflow; current-target evidence, all findings triaged, passing acceptance and hygiene are prerequisites to completion. Architecture/roadmap updates record delivered ownership only after that acceptance.

**Alternative:** leave old tests passing through forwarding methods on `App`. Rejected because it would hide incomplete extraction and test a compatibility layer that the new design removes.

## Risks / Trade-offs

- Startup ordering or readiness moves earlier -> preserve the operation order, attach reader hosts before startup, and retain initial-view and spent-token assertions.
- A persistent shell is accidentally recreated -> keep it outside the route/search/view conditions and assert identity plus single registration/subscription across switches.
- Pending startup or navigation outlives teardown -> use the coordinator lifetime guard and existing session/domain invalidation, with delayed-response and router-event regressions.
- A CSS move changes child/generated content -> leave shared consumers global, inspect compiled cascade and compare actual application states across layout transitions.
- Test migration weakens coverage -> map existing assertions to new owners and keep browser suites unchanged; require independent current-target reviews.
- A coordinator becomes a second monolith -> limit it to existing cross-owner sequences, with store state and DOM adapters excluded; avoid speculative generic abstractions.

## Migration Plan

1. Establish baseline ownership, checks and deterministic shell captures on the unchanged executable.
2. Introduce the coordinator/session presentation boundary while temporarily adapting the current shell; validate sequencing and lifetime before moving DOM.
3. Extract the persistent shell and styles, retarget tests and remove root transition adapters; validate browser, keyboard, copy and visual behavior.
4. Complete current-target reviews and ownership documentation. No data migration is needed. Rollback is the ordinary source change reversal and asset rebuild; routes, stored preferences and server contracts remain compatible. Installation, publication, archive and push require their separate authorization.
