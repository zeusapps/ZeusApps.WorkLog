# Analysis report: extract-dashboard-ongoing-view / 005

## Review target

- Reviewer / role: Codex / code-analyzer
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / Default / gpt-6.1-sol
- Date: 2026-11-29
- Change root / assignment: `openspec/changes/extract-dashboard-ongoing-view` / ANALYSIS-REV-005, group 5 milestone and final coherence review.
- Task and requirement references: tasks 5.1-5.5 and 6.3-6.4 in [tasks.md](../tasks.md); behavior-preserving view/style boundaries in [design.md](../design.md).
- Scope and relevant neighboring paths: the 11-file target below; unchanged store board/data/time owners, Archive/Daily/History templates and styles, shared primitives/mixins, reader/review/preference boundaries, and compiled dashboard CSS.
- Reading limits and paths read outside scope: required role facts/template; proposal/design/tasks; [developer handoff](../evidence/dev-008.md); `docs/architecture.md`; current ignored compiled dashboard output; unchanged browser contrast assertion in `dashboard/e2e/dashboard.spec.ts`. No personal configuration, real journal or running dashboard was accessed. Prior accepted groups 1-4 were mapped through the checkpoint rather than rediscovered.
- Baseline commit: `44b26d898cdfc2356c4c7818f9921d7e46778cb5`
- Prior reports / rechecked findings: groups 1-4 are the accepted checkpoint, with [analysis-003.md](analysis-003.md) and [analysis-004.md](analysis-004.md) historical context. ORCH-002/ORCH-003 observations are assessed below without changing ledger status.

Implementation identity before analysis:

```text
HEAD: 44b26d898cdfc2356c4c7818f9921d7e46778cb5
Baseline: 44b26d898cdfc2356c4c7818f9921d7e46778cb5
Paths: dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md
Manifest:
  ? dashboard/src/views/ongoing-view.html
  ? dashboard/src/views/ongoing-view.scss
  ? dashboard/src/views/ongoing-view.ts
  M dashboard/src/app.board.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.reviews.spec.ts
  M dashboard/src/app.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/styles.scss
  M docs/roadmaps/dashboard-modernization.md
Tracked diff SHA-256: 6fe5d2a4f6e46c850f2a5cd6f8c689aaa099cfc522e67ed97db1d5cd29f8bf3a
Untracked file SHA-256:
  c7c58866376784efc9c8d96126f16438a58c1ab7252df0cd17b806b7b2bbe4e9  dashboard/src/views/ongoing-view.html
  66e42b1b62dcade82980031c4471fa1b26de55ccbc7446f5f29a6ad697acb139  dashboard/src/views/ongoing-view.scss
  92372bfafb8f587dc93f9659b66bfc326f11a484a0a42b7b82abda65e8857556  dashboard/src/views/ongoing-view.ts
Summary: head=44b26d8 baseline=44b26d8 files=11 diff=6fe5d2a4f6e4 untracked=3/31d55f71f116
```

The same identity command after analysis returned identical HEAD, baseline, manifest, tracked digest and untracked hashes. No implementation changes were made by this assignment.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and cleanup | Compared `App` removals with `OngoingView`, root state and source inventory | View injects root state; shell retains shared inbox/read/editor state, loaders, reader navigation, error handling and bounded persistence. Board controls remain root state; exactly one production `buildBoard` invocation remains in `withOngoingData`. No view live registration or production test-state setter appears | Passed by source inspection. Remaining `App.loadOngoing` and query adapters still have shell consumers. No second data owner or board calculation was introduced. |
| Typed boundary and shared data | Inspected view inputs/outputs, shell wiring, review groups and card decorations | Typed inbox/read-summary/editor inputs and action outputs; root inbox scope drives local grouping; keyed comment/updated projections recompute from board and shared inputs. `loadReviews` retains `scope: all` and reader/archive counts remain shell-owned | Passed by source inspection. No scope-specific fetch or shared mutation moved into the view. |
| Navigation and preferences | Compared old/new card selection, copy filtering and shell handlers | Requested document path still filters source copies before chooser output; direct selection reaches shell `openChange`, which clears chooser state. Source-qualified reader/editor actions remain shell handlers. Successful move/drop emits the existing order save boundary; fit/byte limits remain unchanged | Passed by source inspection. No rendering or selector persistence effect was added. |
| Drag and deferred focus | Compared moved adapters and new lifecycle assertions | Same-column guard and root key intents remain; delayed focus checks view destruction and navigation epoch before touching DOM; new tests cover navigation, destruction and recreated filter/scope controls | Passed by source inspection. Queued callbacks are short-lived; they do not own data loads or live registration. |
| Assertion preservation | Reviewed all changed existing spec diffs and fixture setup | Most changes retarget shell aliases to store or view actions. Board fixture explicitly subscribes output boundaries; shell-rendered tests continue exercising actual child wiring. Expected ordering, scope, preferences, copy chooser, source identity, refresh and time values remain substantive | Passed by source inspection. No existing browser assertion was edited. Structural review is not a substitute for QA's full functional execution. |
| Selector inventory and shared consumers | Searched production templates/styles for every moved class family | Shared `.visually-hidden`, statistics, Archive card and Archive/Daily status-dot families were moved to Ongoing-only scope; other consumers have no replacement rules | Failed: ANALYSIS-082. Full affected inventory is below. |
| Compiled cascade and responsive context | Compared source move, current compiled global CSS and encapsulated styles in `main-PGCABDWC.js` | Base board remains three columns; compiled single-column rule is inside max-width 1000; 600/760/850/1200 wrappers remain. Several later interactive/responsive overrides were left global and now lose specificity | Failed: ANALYSIS-081. ORCH-003's missing-wrapper cause is corrected by source/compiled inspection, without closing its ledger entry. |
| Footer precedence and contrast | Inspected global palette rules and executed isolated compiled-style probe in both themes | Removing component footer color allows the global repository palette rule to apply; neutral footer now falls back to muted text instead of prior secondary text. Light neutral ratio is 4.3729 | Failed: ANALYSIS-083, related to ORCH-002. Palette correction does not establish neutral-footer acceptance. |
| Targeted execution | `node openspec/changes/extract-dashboard-ongoing-view/evidence/analysis-005/cascade-interactions.mjs` | [Probe](../evidence/analysis-005/cascade-interactions.mjs), [recorded results](../evidence/analysis-005/cascade-results.json). Representative isolated DOM uses the actual compiled current styles and baseline global source with equivalent media wrappers; synthetic colors distinguish interactive tokens, while footer checks use actual theme tokens | Executed and reproduced the three findings. Initial sandbox Edge launch failed before a page existed; the authorized outside-sandbox run passed. No server, journal or installation was used. This is a cascade fixture, not full application/browser acceptance. |
| Architecture, roadmap and final coherence | Compared delivered ownership with roadmap and architecture | Step 5 destinations cover shared review/read data, reader/detail, editor/preferences, global reporting and authorization; separate shell-extraction question is retained. Current roadmap says final visual review pending rather than claiming completion | Passed for scope/documentation mapping. Final implementation acceptance is blocked by the concrete CSS regressions; roadmap completion status must await corrected acceptance. No architecture change is needed for unchanged live/time policy. |
| Proportional checks | `git diff --check -- dashboard/src docs/roadmaps/dashboard-modernization.md docs/architecture.md`; identity before/after | Diff check passed with existing line-ending notices; identical target identity | Passed. Full unit/.NET/browser suites and all 36 corrected captures were not rerun by analysis; final QA owns those checks and the one-pixel expanded-card difference. No claim is made from the earlier wrong capture directory. |

### Selector and consumer inventory

| Family | Intended / actual consumers | Current assessment |
| --- | --- | --- |
| Board columns, filter, order menu, drag marks, ad-hoc details, inbox grouping and responsive wrappers | Ongoing | View-local ownership is appropriate; retained global menu/hover/stat overrides need cascade correction (ANALYSIS-081). |
| `.card-repository-item`, `.card-chips`, `.quiet-chip` | Ongoing card markup | Local structure is appropriate. `.repo-dot` palette and theme footer variables remain global. |
| `.stats-grid`, `.stat-card` and child typography/responsive rules | Ongoing and `history-view.html:76-101` | Shared family incorrectly became Ongoing-only. History loses grid, card surface/padding and typography (ANALYSIS-082). |
| `.tiny-dot`, including green variant | Ongoing overview and `history-view.html:238` | History indicator loses its base dimensions/display/background (ANALYSIS-082). |
| `.visually-hidden` | Ongoing announcement and shell `app.html:168` live announcer | Shell announcer loses hiding rules (ANALYSIS-082). |
| `.change-title`, `.card-repository`, `.card-documents` and document buttons/hover | Ongoing and `archive-view.html:22-35` | Archive component only adjusts title/document margins; it does not replace the removed shared base typography/layout/button styles (ANALYSIS-082). |
| `.status-dot`, `.status-dot.done` | Ongoing, `archive-view.html:39`, `daily-view.html:41` and `:82` | Archive and Daily lose dot dimensions/background (ANALYSIS-082). |
| Shared `.review-entry*`, reader review rows, `.panel`, `.badge`, `.chip`, repository palette/dots and `TicketList` internals | Multiple views and reader | Remain global; no encapsulated rule was introduced for `TicketList` internal markup. |
| Neutral and palette board footer colors | Ongoing | Palette selector remains global, but removed neutral foreground needs a nonconflicting replacement (ANALYSIS-083). |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Extracted view and existing root scheduler | Source observation; not benchmarked | View adds no interval, HTTP request, process, file/hash or journal read. Root scheduler behavior is unchanged from the accepted checkpoint. Card decorations are computed from current board/inbox/read inputs; template renders no longer repeat raw comment/document scans per callback. No performance measurement is claimed. |
| Cache lifetime versus interval and refresh duration | Review counts, groups and keyed decoration computed values | Source observation | Reactive invalidation follows input/state changes; no TTL or new poll exists. The view's lifetime does not control shared loaders or the root scheduler. There is no new serialized refresh chain. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | View decoration map, root controls and queued focus callback | Source observation | Maps are rebuilt from current data rather than accumulated. Each keyboard action queues one bounded-lifetime callback, which checks destruction/navigation before focus. Existing root order limits and preference fitting remain. No new persistent or growing cache is introduced. |
| Repeated full reads where a change check would do | Shared review/read data and view recreation | Source observation | Shell retains existing reads and live registration; scope switches and recreation filter the existing list rather than issue new dataset requests. No full journal/document read is added by rendering or moving the view. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product view | Not applicable to product | No external executable/filesystem discovery changed. Review-only probe uses repository-installed Playwright, a 60-second overall deadline, bounded operations and cleanup of its own browser; it starts no dashboard. Product installation/PATH matrices are not relevant to this target. |

## Findings

### ANALYSIS-081: Scoped base styles override retained global interaction and responsive rules

- Severity: warning
- Related task / requirement: task 5.4; preserve compiled cascade, responsive behavior and existing controls during extraction.
- Locations: `dashboard/src/views/ongoing-view.scss:47`, `:133`, `:186`, `:212`; retained overrides at `dashboard/src/styles.scss:462-473`, `:496` and `:1680`.
- Observation: Emulated scope attributes raise moved base-selector specificity. Compiled `.card-move[scope] > summary[scope]` beats global `.card-move[open] > summary`; scoped menu-button base beats global hover/focus-visible; scoped `.board-card` wins the equal-specificity global `.change-card:hover` border later in the cascade; scoped stat-small base beats the retained max-width-1200 font override.
- Measured fixture results: at 1100px, baseline open-menu summary uses teal/success border, focused action uses teal/muted surface, and hovered card has success border. Current compiled output uses muted/base border, plain text/transparent background and base card border. Stat small text changes from 8px to 9px. See [results](../evidence/analysis-005/cascade-results.json).
- Proposed improvement and benefit: Keep each base/interactive/responsive family in a coherent scope and preserve selector precedence. Move appropriate Ongoing-only overrides with their bases; leave shared bases and their responsive rules global where required by ANALYSIS-082. Preserve hover, open and keyboard-focus presentation without broad specificity escalation.
- Behavior-preservation risks: Do not change shared component/reader styles or override palette footer rules while repairing specificity. Check intermediate widths and both pointer and keyboard states.
- Evidence type: Source and compiled-selector inspection plus executed isolated browser cascade measurement; not a full application screenshot comparison.
- Verification / measurement plan: Rebuild and rerun the bounded probe; require baseline-equivalent open/hover/focus properties and 8px intermediate-width stat text. Add or retain focused acceptance that covers these states, then rerun applicable final visual/runtime checks.
- Relationship: New finding; distinct from ORCH-003's already-corrected missing-media-wrapper cause.

### ANALYSIS-082: Shared styles became inaccessible to the shell and other views

- Severity: warning
- Related task / requirement: task 5.4 explicitly moves only Ongoing-specific rules and preserves shared primitives; proposal requires unchanged rendered behavior.
- Locations: moved families in `dashboard/src/views/ongoing-view.scss:14-73`, `:251`, `:270-305`, `:314-321`; removed originals in `dashboard/src/styles.scss`. Affected consumers are enumerated above.
- Observation: These classes are shared by components outside Ongoing. Their nodes do not receive the Ongoing component's scope attributes, so the moved rules no longer match. In the isolated current compiled fixture, shell announcer position/clip change from absolute/inset(50%) to static/none; History stats change grid to block and card padding 16px to 0; Archive title/repository text lose 17px/10px styling and render at 14px; document flex layout becomes block; status dots lose their 5px dimension and colored background. Source inventory also identifies the lost History tiny-dot family.
- Proposed improvement and benefit: Restore shared primitive/family rules and their responsive variants to a valid global/shared scope, retaining only truly view-specific overrides in Ongoing. Preserve existing History/Archive/Daily appearance and the shell's assistive live announcer.
- Behavior-preservation risks: Avoid duplicating emitted primitive CSS inside component encapsulation or adding global rules that unexpectedly defeat intended component overrides. Keep shared review/TicketList/palette rules in their existing valid scope.
- Evidence type: Concrete cross-template source inventory and executed representative compiled-CSS fixture.
- Verification / measurement plan: Verify shell live announcer remains visually hidden; History stats retain desktop/intermediate/narrow grid/card styling; Archive title/repository/document controls and Archive/Daily status dots retain their styles. Exercise actual affected views as well as rerunning the isolated probe and the required final acceptance suites.
- Relationship: New finding; the Ongoing/Daily cropped capture matrix alone does not cover shell, History or Archive shared-style regressions.

### ANALYSIS-083: Neutral light-theme footer contrast regressed below the existing threshold

- Severity: warning
- Related task / requirement: task 5.4 requires readable footer contrast; unchanged `dashboard/e2e/dashboard.spec.ts:1879-1881` requires minimum 4.5 for themed/shared/missing-repository footers.
- Locations: removed `color: var(--text-secondary)` from the prior `.board-card .card-footer` rule; current `dashboard/src/views/ongoing-view.scss:141-145` has no foreground replacement; global `.card-footer` at `dashboard/src/styles.scss:542-553` supplies `var(--muted)`.
- Observation: Removing the scoped foreground permits repository palette colors to win, but also drops the previous foreground for neutral cards without a single-repository palette attribute. Actual-theme compiled-style measurement yields light neutral text rgb(101,121,135) on rgb(250,251,253), ratio 4.3729, versus baseline secondary text ratio 5.3517. Current dark neutral ratio remains 7.0980. This is measured for neutral footer text and is separate from palette-footer colors.
- Proposed improvement and benefit: Restore the neutral footer's prior secondary foreground in a global/shared rule that does not override repository palette foregrounds. Retain palette precedence and the unchanged contrast threshold.
- Behavior-preservation risks: A broad scoped color declaration would recreate the earlier palette contrast defect. Cover both neutral/multi-repository and palette cases in both themes.
- Evidence type: Executed isolated browser computed styles with actual project theme tokens and standard luminance calculation in the committed probe; no full application run claimed.
- Verification / measurement plan: Require neutral light contrast at least 4.5 and baseline-equivalent foreground, preserve all palette contrast cases, rerun the unchanged browser contrast test and final visuals against rebuilt output.
- Relationship: Related to ORCH-002's footer-precedence correction; recorded separately to make the remaining neutral case explicit. No ledger closure or reopen decision is made here.

## Re-verification

| Finding / observation | Current target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ORCH-003 media-wrapper correction | Recorded 11-file target | Source and compiled Ongoing CSS retain max-width wrappers, including board single-column only within 1000px and filter/inbox overrides within 600px | Original wrapper cause appears corrected structurally; ledger status and full visual acceptance remain with the orchestrator/QA. |
| ORCH-002 palette-precedence correction | Same target | Component footer no longer sets color, leaving global palette selector available | Palette precedence is structurally restored; neutral-footer case fails as ANALYSIS-083. No claim that the entire contrast requirement passes. |

## Assessment and limitations

The view/data/action split and retained shell boundaries are coherent, and source/test retargeting preserves the important functional assertions. Completion cannot be accepted on this target because shared styles were moved out of reach, several interactive/responsive cascade overrides were defeated, and neutral light footer contrast regressed. The targeted browser probe reproduces these CSS issues without using a dashboard or journal. Full units/.NET/browser acceptance, all 36 corrected captures and the one-pixel expanded-card difference remain QA responsibilities on the corrected target. No final completion, benchmark, packaged execution or client integration observation is claimed. All implementation identities remained stable; writes are limited to this report and its assigned evidence.
