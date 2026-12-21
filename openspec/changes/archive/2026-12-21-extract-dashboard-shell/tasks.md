# Tasks

Prerequisite: the accepted reader/detail extraction is present at baseline `a304897`. Follow [design.md](design.md), the [roadmap](../../../docs/roadmaps/dashboard-modernization.md) and the delegated repository workflow. This checklist does not authorize implementation by itself.

This behavior-preserving change has `skip_specs: true`. Existing `work-dashboard`, `openspec-browser`, `document-feedback` and `daily-preparation` requirements govern acceptance. Keep both browser suites unchanged and retain unit assertions in substance. Coordinator and shell milestones and the final implementation require both current-target independent role reports, all findings triaged and no unresolved blocker; isolated harness/docs changes follow the workflow's light tier. Required checks are included in a later apply authorization.

## 1. Baseline and extraction contract

- [x] 1.1 Record the baseline ownership/coverage map for every remaining `App` state member, method, browser adapter and template region, verifying each destination against an existing requirement/regression and distinguishing test-used delegates from unused remnants.
- [x] 1.2 Preserve an immutable unchanged Release fixture and record its executable/asset identity; run baseline dashboard units and both unchanged browser suites with bounded timeouts/captured logs, recording any pre-existing failure before product edits.
- [x] 1.3 Define and capture the deterministic actual-application shell matrix from design decision 6, including both themes and required widths/breakpoint checks; verify case identities, dimensions, completeness, fixture classification and secret/personal-data hygiene before using it as baseline evidence.

## 2. Application coordination and session presentation

- [x] 2.1 Add protected session readiness, startup-retry and version presentation state with narrow intents; verify one owner for each value and preserve existing version-label, authorization and error assertions without duplicating connection state.
- [x] 2.2 Introduce the single application coordinator and typed browser adapter, transferring startup single-flight and pending-token ownership; verify registration happens once, startup begins after presentation attachment, tokens remain transient, and disposed adapters are not invoked.
- [x] 2.3 Transfer startup/restoration and explicit Retry sequencing; retarget and pass spent-token valid/invalid-session, network-failed-token retry, preference/repository/timezone order, remembered-route and initial-view-before-first-revision regressions.
- [x] 2.4 Transfer router subscription, route saving and route interpretation; verify unchanged view/Daily-day semantics, source/variant/path/anchor resolution, chooser precedence, linked-repository reveal, meaningful back/forward navigation and exclusion of Daily day from remembered routes.
- [x] 2.5 Transfer repository-scope refreshes and cross-view navigation/editor actions; verify unchanged selection normalization, menu-close boundary, search rerun timing, view/review/activity refreshes, document defaults/anchors and editor failure/401 policy.
- [x] 2.6 Transfer focus/visibility coordination and idempotent disposal; verify hidden/visible ordering, clock reevaluation, one router subscription, no duplicate host/jobs, pending waiter release and delayed startup/navigation completions after disposal cannot navigate, publish state or start timers/live work.
- [x] 2.7 Retarget coordinator/session tests and temporarily adapt the existing shell, preserving substantive assertions; run relevant units and accept both independent milestone reports with all findings triaged before the shell DOM move.

## 3. Persistent shell, styles and root cleanup

- [x] 3.1 Extract `DashboardShell` with the original sidebar/topbar/headings/repository menu and existing conditional view composition; verify DOM classes, labels, repository palette cues, navigation and explicit theme/preference actions match the baseline.
- [x] 3.2 Move startup, notices and live-status presentation to the shell; verify loading/error/unauthorized recovery, version footer, connecting/grace-period/paused labels, accessible header indicator and page/reader live-region handover with retargeted existing assertions.
- [x] 3.3 Move search controls/results, scope/editor choice and source notices while retaining `withSearch` ownership; verify debounce, result/empty/limited/unavailable states, repository-scoped notices and exact document/line navigation/editor actions.
- [x] 3.4 Keep reader/detail components persistent outside readiness/search/view conditions and wire existing view outputs to actual owners; verify component identity across view/search switches, retained reader drafts/detail state and no extra startup, subscription, live-host or refresh registration.
- [x] 3.5 Transfer the one document keyboard dispatcher and page Retry focus adapter to the shell; verify detail-first priority, reader Escape/input/IME/selector/Tab behavior, repository-menu dismissal and stable page Retry focus without moving focus from a draft.
- [x] 3.6 Move general copy feedback presentation with its current order and stacking; verify toast, single-/multiline manual fallback, selection and dismissal while reader-specific link-copy fallback remains separate.
- [x] 3.7 Move only proven shell-owned selectors/responsive overrides into shell SCSS; verify consumer/cascade inventory, compiled-selector and computed-style equivalence, host layout and both themes at baseline widths plus 1200/850px transition checks, with shared/generated-content/palette rules still matching their consumers.
- [x] 3.8 Reduce `App` to composition, retarget affected root/component/harness tests and remove verified unused members/transition delegates; verify the final ownership search, substantive assertion mapping, minimal root composition coverage and unchanged route-anchor configuration.
- [x] 3.9 Run affected units and accept both independent shell milestone reports covering the current target, keyboard/copy regressions and full paired visual matrix; explain every difference and resolve all blocking findings before final acceptance.

## 4. Final acceptance and ownership record

- [x] 4.1 Run final dashboard units, production dashboard build, Release .NET build and .NET tests with the project-facts commands and captured logs; verify no added warnings or unauthorized dependency/server/format changes.
- [x] 4.2 Run both existing browser suites unchanged against the final Release fixture with isolated data and bounded timeouts, then repeat the realtime suite separately after final source edits; verify shared view, reader, detail, search, recovery and live behavior passes.
- [x] 4.3 Complete final actual-application keyboard/focus, copy/stacking and paired shell visual/computed-style acceptance; verify the final fixture identity matches reviewed source, every baseline case has its final counterpart and all evidence remains accurately classified and hygienic.
- [x] 4.4 Update architecture and roadmap ownership/status to describe the delivered shell/coordinator and minimal root; verify links resolve and routed views, lazy loading and PWA work remain explicitly planned.
- [x] 4.5 Complete both final independent reviews on the current implementation target, triage every finding and verify acceptance, assertion/requirement mapping and committable hygiene; only then record completion and the scoped final commit, leaving installation, push, publication and archival for their separate authorization.
