# Tasks

Prerequisite: the completed Ongoing extraction is present at baseline `d7d11a3`. Follow [design.md](design.md), the shared [roadmap](../../../../docs/roadmaps/dashboard-modernization.md) and the delegated repository workflow. This checklist authorizes no implementation by itself. Shell extraction is a separate follow-up.

This change has `skip_specs: true`; existing `openspec-browser`, `document-feedback` and `work-dashboard` requirements govern acceptance. Preserve assertions in substance and both existing browser suites unchanged. Each completed implementation group and the completion target require both independent role reports on the current target, with all findings triaged; use the workflow's lighter tier for isolated harness/docs corrections. Required checks are included in a later apply authorization.

## 1. Baseline and extraction contract

- [x] 1.1 Record a baseline ownership/coverage map for reader, reviews/read status, preferences, authorization and detail; verify every moved `App` state/method/refresh part maps to a new owner and an existing requirement or regression assertion in change-local evidence.
- [x] 1.2 Capture deterministic reader/chooser/detail baseline states in both themes at 1440, 1100, 850, 600 and 390px; verify the capture manifest covers rendered/source content, active/archived/source-reference documents, navigation, review states, changed/removed passages, incomplete comparison, copy fallbacks and drawer paging, reusing isolated fixture tooling where suitable.
- [x] 1.3 Run baseline dashboard units and both existing browser suites with bounded timeouts/captured logs; verify any pre-existing failure is recorded separately before product edits and baseline captures contain no personal data or authorization material.

## 2. Session and preference ownership

- [x] 2.1 Add the root session feature and move global reporting, authorization callbacks and the single `NewestLoads`/`LiveSyncHost` setup; verify construction, startup retry, superseded 401, duplicate-host rejection and root/shell disposal behavior with focused owner and shell tests.
- [x] 2.2 Encapsulate remaining revision seed, retry and resume access behind live-service intents, keeping browser focus/visibility adapters in `App`; verify existing `live-sync.spec.ts`, `app.live-status.spec.ts` and reliability assertions preserve connection, startup, grace-period and single-flight semantics.
- [x] 2.3 Move preference restore, theme/editor values and explicit save/debounce/failure ownership into `withPreferences`; verify startup order, schema/retained fields, route saving without Daily day, 350ms/1000ms scheduling and once-per-visit failure notice against existing preference tests.
- [x] 2.4 Move recent document/position retention and whole-document board fitting; verify 100/200 retention limits, the 61,440-byte budget, fitted-order feedback, board-less preferences and no writes during restore/render/live/time-only updates.
- [x] 2.5 Rewire shell and existing view preference actions to intents without changing user-visible output; verify theme/editor restoration, Daily copy choices, History settings and board ranks survive reload and shell teardown clears pending save work.

## 3. Shared review and read-summary ownership

- [x] 3.1 Move inbox/read-summary state and loaders to `withReviewState`, retaining keys, request scopes, supersession and distinct failure policies; verify existing review tests plus stale/disposed completion and authorization cases at the new owner.
- [x] 3.2 Transfer `reviews/shell` and `read-summary/shell` registrations through `withLiveRefresh`; verify their original scopes, one registration per slot, result semantics and live reconciliation behavior remain unchanged.
- [x] 3.3 Make Ongoing, Archive and shared badges consume the same store data and keyed decorations, removing obsolete shared-data inputs/editor adapters; verify active/all/archived counts, unavailable states, repository scoping and recreated-view behavior with preserved assertions.

## 4. Reader state, navigation and live refresh

- [x] 4.1 Move reader selection, source-copy chooser, document filtering and route intent state into `withReader`; verify explicit/remembered/default document precedence, source/variant/path identity, chooser path clearing, source-reference reading, repository reveal and back/forward cases.
- [x] 4.2 Define the typed reader presentation bridge and temporarily adapt the existing shell DOM implementation to it; verify cancellation/completion with an attached or absent host and demonstrate that store state retains no DOM elements or browser events.
- [x] 4.3 Move document loading, rendering data, baseline/diff memoization and draft restoration while retaining the existing Markdown/sanitizer/diff path; retarget and pass `app.reader-position.spec.ts` and the unchanged-reply/load-render/close-race assertions in `app.reviews.spec.ts`.
- [x] 4.4 Move comment creation/edit/delete, selection/draft intents and read-mark operations; verify revision conflicts, legacy markers, archived read-only controls, own-write baseline handling, partial batch successes, 404/storage/401 distinctions and retained edits using the existing tests.
- [x] 4.5 Transfer catalog newest-loading to its owner and `catalog-and-reader/shell` plus `open-read-baseline/shell` to the reader; verify original job declarations/scopes/order, navigation and authorization epochs, foreground-save deferral, archive permission changes without text changes and no premature live acknowledgement.
- [x] 4.6 Complete reader lifecycle invalidation, foreground-waiter release and render-request cancellation; verify delayed responses and queued DOM work after close, newer navigation, authorization loss, shell teardown and root destruction cannot publish stale state or leave live reconciliation waiting indefinitely.

## 5. Reader overlay and styles

- [x] 5.1 Extract persistent `ReaderOverlay` with internally conditional chooser/dialog markup and protected store intents; verify original DOM classes, labels, test IDs, source navigation, headings/task anchors and rendered/source actions against component tests and baseline captures.
- [x] 5.2 Move presentation bridge implementation, selection capture, scroll/focus restoration and visible-line/editor adapters into the overlay; verify queued saved-position restores, baseline-only rerenders, intervening user scroll/focus, replaced nodes and component destruction without altering load completion semantics.
- [x] 5.3 Delegate the existing single global keyboard dispatcher to modal adapters; verify Escape/IME/draft/delete-confirmation/selector precedence, detail-over-reader priority, Tab trapping, bracket typing exclusions and page/reader Retry focus using preserved assertions and keyboard browser checks.
- [x] 5.4 Move reader-specific link copy state/fallback and Open-in-editor interactions without changing feedback semantics; verify source-qualified links, secret-free URLs, heading/reading-line positions, failed editor launch and clipboard fallback separately from general copy feedback.
- [x] 5.5 Move only template-owned reader/chooser styles and responsive overrides to component SCSS, retaining generated Markdown/review/source rules and shared primitives globally; verify compiled-selector/cascade comparisons and actual application states in both themes across the baseline widths, including focus/hover/disabled and changed-passage styling.

## 6. Activity details and remaining adapters

- [x] 6.1 Move detail data/query/day/loading/paging state and `journal-view/detail` to `withDetail`; verify opening from History and Ongoing, refreshed snapshots, load more, show all, associated changes and stale completion/disposal behavior with existing detail assertions.
- [x] 6.2 Move bounded Markdown-copy preparation to the detail owner and extract `DetailDrawer` with its SCSS; verify the 1,000-observation bound, original opening query/day/snapshot, truncation message, tickets/branches, manual-copy feedback and baseline layout.
- [x] 6.3 Remove reader/detail aliases, state writes, delegates, refresh registrations and obsolete view outputs from `App`; verify a final ownership search shows one owner per moved concern and only the agreed bootstrap/routing/browser/shell responsibilities remain.

## 7. Final acceptance and ownership record

- [x] 7.1 Run dashboard units, production dashboard build, Release .NET build and .NET tests using the project-facts commands; verify all pass on the final implementation with captured logs and no added build warnings or unauthorized changes to dependency versions/server contracts.
- [x] 7.2 Run both existing browser suites unchanged against the final Release executable with isolated data and bounded timeouts; verify reader/review/detail flows and shared Ongoing/History/Archive/Daily/realtime regressions pass, including an additional standalone realtime-suite repeat after final source edits.
- [x] 7.3 Compare the complete baseline/final visual matrix and verify actual application keyboard, generated-content styles, shared review-entry and ticket primitives, copy fallbacks and overlay stacking; record dimensions and explain every difference without treating fixture-only renders as actual application evidence.
- [x] 7.4 Update architecture/roadmap ownership documentation, link this delivered reader step and record shell extraction as a separate planned follow-up; verify no doc claims all shell aliases are removed or shell/routed-view/PWA work is complete.
- [x] 7.5 Complete both final independent reviews on the final target, triage every finding, verify requirement/coverage mapping and committable hygiene, then record the scoped final commit and completion evidence; leave archive, push, installation and publication for their separate authorization.
