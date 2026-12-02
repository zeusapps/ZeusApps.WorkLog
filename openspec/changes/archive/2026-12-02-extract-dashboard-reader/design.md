# Design

## Context

See [proposal.md](proposal.md) and the [roadmap](../../../../docs/roadmaps/dashboard-modernization.md). Baseline source is local `main` at `d7d11a3`. `AppStore` already owns display, catalog, clock, navigation, activity, feedback, Daily, History, Ongoing, shared time refresh and search. `App` still owns the reader, inbox/read-summary loaders, preferences, detail drawer and the live host callbacks.

Observed coupling that this extraction must preserve:

- `routeChanged()` resolves source-qualified copies, reveals a linked repository, stashes drafts and coordinates foreground loading with live activation.
- `loadDocumentNow()` distinguishes explicit navigation, same-document polling, unchanged replies and permission-only archive transitions. Its document epoch and load-render epoch serve different purposes.
- Baseline refresh can replace rendered nodes while a saved-position restore is queued. Scroll epochs, pending restores and focus identity prevent jumping or stealing focus.
- Shared reviews are always loaded with `scope: all`; Ongoing filters that same dataset for presentation. Read-summary failure has a different policy from review-list failure.
- `persist()` combines current slices with retained preference fields, fits board order against a whole-document byte budget, and saves only through explicit debounced intents.
- Detail observation loads and copy pagination retain the opening History/Ongoing query and snapshot.

`markdown.ts`, `diff.ts`, `reviews.ts`, `document-navigation.ts`, `archive.ts` and `workitem-markdown.ts` already hold the pure algorithms. Keep those implementations and their existing bounds.

## Goals / Non-Goals

**Goals:** one application-lifetime owner per moved state; protected writes through store intents; component-owned DOM; preserved asynchronous completion and invalidation semantics; direct use of shared state by existing views; a small remaining shell with explicit startup/routing/browser adapters.

**Non-Goals:** shell component extraction, new routes, lazy loading, PWA work, altered persistence schema or review conflict policy, new state libraries, rewritten Markdown/diff calculations or revival of previously dropped performance evaluation work.

## Decisions

### 1. Extend the existing store in dependency order

Use focused features: `withSession` for reporting/lifecycle coordination, `withPreferences`, `withReviewState` for shared inbox/read summary, `withReader`, and `withDetail`. Extend `withCatalog` with the existing newest catalog loader. Compose features after the inputs they declare; preferences follows the current data features it serializes, review state follows catalog/session, reader follows preferences/review state, and detail follows the query-owning slices. Keep `withTimeRefresh` after all of its existing inputs. Existing features keep their state and methods; do not override names or introduce a second store.

`withSession` owns global error and recovery state needed by the moved features, the application disposal flag and the one reporting policy. It attaches the one `LiveSyncHost` and configures the one `NewestLoads` host once at store initialization. Deferred host callbacks needing later reader features use the existing `injectStoreSelf()` convention; never resolve later features while constructing the store. Keep import-cycle references inside functions and feature factories as function declarations. `LiveSyncService` remains the owner of connection state, authorization epoch, revision seed, queue, retry and resume machinery; expose narrow intents for callers rather than direct connection-field writes.

Keep application bootstrap and router-event/browser listeners in `App`: it sequences the same bootstrap/catalog/state/info requests, restoration, initial route, initial refresh, live start and time start. It delegates state changes to owners. Theme DOM application is a shell adapter driven by the preferences feature. A shared idempotent disposal intent, called on shell teardown and root destruction, invalidates moved work, releases waiters and clears owned timers. Closing an overlay or switching views never disposes application data or live sync.

**Alternative:** keep the reporting host and preference mutations in `App` and pass callback inputs into every feature. Rejected because the final reader state would still depend on the monolithic component and duplicate ownership boundaries.

### 2. Transfer shared loaders without changing live slots

Register transferred parts through `withLiveRefresh` exactly once. Keep `refresh-jobs.ts` names, domains, scopes, part identifiers, part start order and concurrency unchanged, including the historical part name `shell` after its owner moves:

| Existing slot | New owner | Preserved behavior |
| --- | --- | --- |
| `catalog-and-reader/shell` | reader feature | Refresh catalog first; check navigation epoch; wait for foreground idle; re-resolve selected document and archive permission; refresh document |
| `reviews/shell` | review-state feature | Selected repositories, `scope: all`, `NewestLoads` key `reviews` |
| `read-summary/shell` | review-state feature | Unscoped summary request, key `summary`, clear unavailable decorations while reporting authorization distinctly |
| `open-read-baseline/shell` | reader feature | Wait for foreground idle, validate disposal/authorization epochs, preserve pending render/scroll work |
| `journal-view/detail` | detail feature | Refresh only an open detail; retain existing relationship to concurrent `view` and `activity` parts |

The catalog loader retains key `catalog`; document loading retains `document`. Keep successful no-op, superseded-result joining and failure return values distinct. Preserve session-wide reporting of superseded 401 responses. Foreground loads and review saves release waiting work in the same completion paths; close, authorization invalidation and disposal release waiters without permitting obsolete publication. Moving the registration must not acknowledge a live revision before the relevant current foreground operation settles.

Existing `search`, `daily-digest`, journal view/activity and time-refresh ownership remains intact. The guarded and ordinary Daily refresh paths stay separate. No component registers refresh jobs.

**Alternative:** split catalog and reader into new jobs. Rejected because this changes the ordering and completion contract during navigation, saving and archive reconciliation.

### 3. Give preferences one explicit writer

`withPreferences` owns the original preference object, theme/editor values, notices, `lastSaved`, debounce handle and recent-position/document retention. Preserve 100 positions, 200 document selections, the 61,440-byte client budget, existing board bounds, the 350 ms normal debounce and 1,000 ms scroll debounce. Preserve existing failure handling and one non-blocking notice per visit. A 401 follows global reporting policy.

Restore data in the original startup order; repository selection is established before remembered-timezone validation. Saving assembles current repositories, History preferences and route while retaining the existing object fields. Daily's selected day is removed only from its remembered route. Preserve board-less preferences until the same user reorder that creates them today; return fitted ranks to Ongoing state so later saves cannot resurrect discarded entries.

Views invoke specific preference intents for editor, Daily format/links, History settings and board order. Reader position and document-use intents retain their existing keys and recency behavior. No automatic persistence effect runs on rendering, selectors, live refresh, restoration or time passing. Retain the existing request scheduling semantics rather than adding cross-tab merging or a new save queue in this refactor.

**Alternative:** keep a second preferences object in the shell. Rejected because shell, reader and board saves could overwrite one another's current values.

### 4. Separate reader data from DOM execution

`withReader` owns selected change/copy chooser identities, explicit copy path, document/filter/mode state, loading, headings/reviews, rendered data, baseline/diff memoization, change navigation data, selections, per-document drafts, editing/deleting state, mutation busy/status, foreground waiters and invalidation tokens. Protected intents replace all template `.set()` calls. `withReviewState` supplies shared counts and updated-document decorations to the reader, Archive and Ongoing; remove their obsolete shared-data inputs once migrated.

`ReaderOverlay` owns actual element lookup, selection capture, scroll/focus capture and restoration, event delegation, task-anchor attachment and visible-line lookup. Keep the overlay component mounted alongside the shell; conditionally render its chooser/dialog internally. It injects the root store and a narrowly typed presentation bridge. The bridge carries transient capture/render requests and completion only, with no duplicate application state. DOM elements and browser events never become store state.

Define bridge operations for capturing the current reading context, scheduling post-render work for a document key/load-render token, applying a baseline-only rerender, and cancelling work. Context values use keys, heading IDs, source/review positions and scroll offsets, not retained elements in the store. The component can retain temporary element references for guarded focus restoration. Attachment/disposal cancels stale requests; there must be no unresolved render wait when the reader closes or its host is destroyed. Keep rendering/sanitization on the same trusted path; move no trust decisions into the bridge.

Preserve document request payloads, `knownRevision`, source/change/variant/path keys, default/remembered file precedence, copy-chooser path clearing, relative links and anchor fallbacks. Browser navigation remains a shell adapter to reader route intents; child components can call navigation intents without broad shell callback lists. Back/forward and changes outside the repository selection retain the current route/filter behavior.

Retain separate document-load and load-render epochs: an unchanged reply cannot cancel an earlier load's queued position restore. Baseline-only rerenders cannot consume a pending saved position, override a user's intervening scroll or steal focus from a connected control. Review mutations retain original revision/passage checks, drafts on conflicts, own-write baseline advancement and archive restrictions. Preserve first-open baseline behavior, batch partial outcomes and bounded/incomplete diff navigation.

**Alternative:** move state into component-local signals or leave DOM queries inside store methods. Component-local state would be lost on recreation; store DOM queries would tie root lifetime and tests to a particular rendered instance.

### 5. Extract activity detail and preserve copy feedback

`withDetail` owns the selected row/insight, day, opening query, entries, continuation offset, total, loading/copy flags, associated-change projection and load epoch. Move `openItem`, refresh, load-more, show-all and Markdown preparation with their current query/snapshot semantics and 1,000-observation copy bound. Late responses must not overwrite another item or closed/disposed detail. `DetailDrawer` owns its markup and DOM interactions; it reads shared ticket/link/display owners directly.

Keep reader copy-link feedback distinct: successful link copy still uses its existing notice and failure shows the existing single-line fallback. Store that fallback with reader state and render it in `ReaderOverlay`; do not unify it with the general `withFeedback.copy` UI. Detail Markdown and shared ticket copies continue using `withFeedback` and its existing toast/manual-copy behavior.

**Alternative:** move detail markup only. Rejected because query and paging ownership would remain in `App` and obscure the snapshot boundary.

### 6. Keep one modal keyboard dispatcher and stable style boundaries

`App` retains the single global keyboard listener as a browser adapter until shell extraction. It dispatches to reader/detail adapters using current modal state; there are no competing per-component document listeners. Preserve the existing Escape precedence, composing-input guards, draft retention, narrow-selector focus return, detail precedence, Tab trap and `[`/`]` typing exclusions. Page Retry focus remains a shell concern; reader Retry focus lives in the reader component and calls the shared retry intent without moving focus from a draft.

Move only template-owned reader/chooser/drawer rules and their responsive overrides to adjacent component SCSS. Rules that target generated Markdown/source HTML stay global: those nodes are inserted through `innerHTML` and do not acquire template scoping attributes. Shared review-entry rules, `TicketList` internals, theme tokens, repository colors, feedback surfaces and primitives also remain global unless a complete ownership/cascade proof supports an existing shared component. Do not add `::ng-deep`, disable encapsulation or manually stamp Angular attributes.

Angular's [styling guide](https://angular.dev/guide/components/styling) describes emulated styles as applying to template-defined elements through generated attributes; retaining generated-content rules globally is the conservative consequence for this reader. Context7's pinned Angular 21.2.25 results did not supply the requested styling guide, so the official guide was checked directly; no newer Angular feature is proposed.

Check compiled selectors and cascade against the baseline, including later media rules and component-host wrappers. Preserve rendered/source Markdown, inline review actions, changed/removed passages, focus/hover/disabled states and both shared-view consumers and overlay stacking. A selector-name match alone is insufficient evidence of equivalent styling.

**Alternative:** move the full reader stylesheet section into the component. Rejected because generated review/Markdown nodes and shared primitives would lose matching rules or acquire different cascade behavior.

### 7. Leave shell extraction as an explicit follow-up

The user selected separate shell extraction. Keep sidebar, topbar, repository menu, search surface, startup screen, source notices and footer in `App`. Remove reader/detail state and obsolete transition delegates; bind remaining shell consumers directly to the injected store/services where appropriate. The final ownership inventory must list any shell-only aliases/adapters that remain and name the later shell extraction as their destination. Do not claim all shell/live aliases disappeared or silently add a new Shell component.

**Alternative:** include shell extraction now. Rejected by the explicit scope decision. The implementation's final documentation update records the separate step without marking it delivered.

## Risks / Trade-offs

- Render bridge sequencing can lose positions or leave live work waiting -> preserve independent epochs, test unchanged replies and baseline races, and cancel all pending presentation work on teardown.
- Root feature composition can create injection/import cycles -> use typed feature inputs, established deferred self lookup and one host; verify standalone construction and missing/duplicate refresh-slot failures.
- Shared review ownership can lose archived counts or broaden scopes -> retain one all-scope dataset and existing scoped projections with unavailable-state behavior.
- Preference changes can trigger unwanted writes or revive trimmed ranks -> retain explicit intents, current save policy, full-document fitting and idle no-write coverage.
- Moving generated-content rules can silently remove styling -> retain global ownership, inspect compiled CSS and compare actual application captures.
- Retargeting tests can weaken stabilized behavior -> keep assertions in substance and leave existing browser acceptance suites unchanged.

## Migration Plan

No data migration or deployment is needed. Capture the baseline, move session/preferences, move shared review state, move reader state/refreshes, extract the reader DOM, then move detail and remove completed adapters. Each completed task group and final target gets both required independent reviews under the repository workflow; isolated fixture/harness-only fixes use its lighter tier. Required checks are authorized as part of a later apply request.

Acceptance combines owner-level tests, shell integration, both unchanged browser suites, actual application visual/keyboard checks and complete ownership documentation. Run probes only against disposable data and dedicated ports with bounded lifetimes. No live-agent evaluation or real-installation check is part of this client-neutral change. Do not reopen dropped latency/performance work or previously waived unrelated acceptance.

Rollback is a scoped revert of implementation checkpoints; existing preferences and APIs remain compatible. A later apply request is required before implementation. Archiving, installation and publication remain separate operations.
