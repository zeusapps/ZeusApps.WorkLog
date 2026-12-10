# Analysis report: extract-dashboard-shell / shell milestone 003

## Review target

- Reviewer / role: ANALYSIS-REV-003 / code-analyzer.
- Client / version / mode / model: Codex / runtime client version unavailable / delegated independent analysis / role-selected `gpt-6.1-sol`, high reasoning; runtime-resolved model ID is not independently exposed.
- Date: 2026-12-09T19:39:38Z.
- Change root / assignment: `openspec/changes/extract-dashboard-shell` / ANALYSIS-REV-003.
- Task and requirement references: [tasks 3.1–3.9, 4.4 and 4.5](../tasks.md); [design decisions 1–6](../design.md); existing dashboard, reader, feedback and Daily behavior requirements.
- Scope: `dashboard/src`, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`; the new shell, root composition, stylesheet extraction and retargeted tests.
- Reading limits and paths read outside scope: did not read the orchestration workflow or another reviewer's current report. Read role/facts/template, proposal/design/tasks, DEV-011, ownership baseline, the find-docs skill, scoped Git baseline versions, current compiled assets and the saved baseline global stylesheet. No product or documentation writes.
- Baseline commit: `93eb3a6d6e44a493a8fd29f29f77debb5ce0dd5d`.
- Implementation identity: `head=93eb3a6 baseline=93eb3a6 files=20 diff=b3f795593f50 untracked=3/4690728ac224`. The full manifest, tracked diff hash and all three component hashes are recorded in [checks](../evidence/analysis-003/checks.md).
- Before/after identity: identical manifests and hashes; no unexpected product mutation.
- Prior reports / rechecked findings: none rechecked in this assignment. The coordinator checkpoint was already accepted by the orchestrator; the unchanged-owner diff and current focused regressions below establish the mapping used here.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Root and presentation ownership | Inspect actual root, shell, template and unchanged route anchors | `App` has only RouterOutlet/shell composition. Shell template exactly equals the former root template minus its outlet. | Passed: one persistent shell; reader/detail siblings remain outside readiness/search/view conditions. No root compatibility aliases or new state tree. |
| Lifetime and event ownership | Inspect shell constructor/lifecycle/HostListeners and unchanged coordinator/session/live owners; execute focused owner specs | One attach in the constructor, startup in after-view initialization, session disposal on destruction, one detail-first key dispatcher | Passed: uses the existing root store, live host and refresh registrations. The actual-root unit verifies persistent overlay instances and unchanged registration/subscription counts. |
| Boundary complexity | Inspect shell methods and their source/template/test callers | Thin template action adapters are appropriate; three data/key remnants remain | Failed: ANALYSIS-042 violates the agreed final member cleanup. No generic event bus or speculative abstraction added. |
| Stylesheet ownership and compiled cascade | Compare removed global rules, shell stylesheet, reader consumers and compiled selector excerpts; consult Angular v21 docs | Most shell-only rules moved with matching values/media widths; shared palette, generated content, feedback and TicketList primitives remain global | Failed: ANALYSIS-041 changes a shared reader consumer at the 850px breakpoint. Full paired visual/computed-style matrix was not performed here. |
| Substantive test migration | Inspect changed assertions and execute four affected spec files | 109 focused tests pass; assertion callsites retained, plus nine added root identity/registration assertions | Passed for inspected migration: behavior is tested through actual store/coordinator/shell owners. Assertion counts are supporting evidence, not a substitute for inspection. |
| Existing coordinator and domain ownership | Zero-diff check for coordinator, state, reader/detail owners and main route anchors; focused startup/disposal/live tests | [Checks](../evidence/analysis-003/checks.md) | Passed: accepted sequencing, disposal, time/scope and live owner implementation is unchanged. Current tests exercise affected composition boundaries. |
| Documentation | Inspect changed architecture/roadmap and validate local links | Zero unresolved local targets; source ownership described accurately with pending acceptance stated | Passed: routing/lazy loading/PWA remain planned, and documentation does not claim paired visual acceptance. |
| Patch whitespace | Scoped `git diff --check` | New blank line at EOF in eleven retargeted specs | Failed (whitespace only); no separate stylistic finding or functional implication. |
| Broader acceptance | Assignment and DEV-011 handoff | Developer reports 554 dashboard units/production frontend success; orchestrator reports Release build success | Not performed independently: final browser suites, standalone realtime repeat, .NET checks and paired visual matrix are owned elsewhere. No passing claim for missing evidence. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval | Shell event adapters; unchanged root time/live services | Source observation; no runtime cost measurement | Passed for change-local ownership: the shell adds no timer, poll, HTTP request, process, file/hash or journal-read loop. The existing time scheduler wakes each minute or at an earlier known boundary; a boundary-free idle hour performs about 60 local date/array reevaluations and no requests/process/file/journal reads from that timer. A day change may trigger the existing active-view load. Transport keepalive cost was not measured. |
| Cache lifetime versus interval and refresh duration | Existing startup single-flight, explicit preference debounce and live refresh coalescing | Source observation | Passed for unchanged policy: no new cache/TTL or refresh interval. Existing preference persistence stays explicitly debounced; composition does not introduce a second cache or refresh owner. Refresh durations and cache-hit rates were not measured. |
| Unbounded state | Two shell-local boolean signals; existing store preferences and reader drafts | Source observation | Passed for the extraction: no new accumulating collection or file. Existing preference bounds remain 100 positions/200 remembered documents. The reader's session draft Map remains unchanged; no new growth behavior or remediation is claimed. |
| Repeated full reads | Existing coordinator/store loads | Source observation | Passed for unchanged request behavior: the shell forwards the same explicit actions to the existing coordinator/store. No second catalog/document/journal read path was introduced. Server read cost is outside this frontend source change. |
| External tool discovery | Browser adapters and coordinator editor intent | Source observation | Not applicable to new source: the shell discovers no executable or data directory and starts no external process. Existing server editor resolution is unchanged and outside this target. |

## Findings

### ANALYSIS-041: Moving the shared narrow-width label rule changes reader presentation

- Severity: warning.
- Related task / requirement: task 3.7, design decision 5; preserve responsive rules for shared consumers and observable reader presentation.
- Locations: `dashboard/src/components/dashboard-shell.scss:92`, removed 850px group in `dashboard/src/styles.scss`, reader consumer `dashboard/src/components/reader-overlay.html:233`; at the frozen identity above.
- Observation: the old global 850px `display:none` group includes `.sidebar-label`, which also styles the reader's TASK REFERENCES heading. Its base styling stays global, but its hiding rule now exists only in shell-scoped CSS. ReaderOverlay has no replacement display rule; its separate `.task-outline-label` rule changes only margin. Consequently a task-bearing reader with On this page expanded shows a label at narrow widths that the baseline hid. DEV-011's statement that this change keeps the reader label visible confirms a behavioral change rather than equivalent selector ownership.
- Proposed improvement and benefit: preserve the baseline responsive rule for the shared reader consumer while keeping shell-only rules scoped. Verify the actual reader consumer, rather than globally narrowing a shared selector's coverage as part of this extraction.
- Behavior-preservation risks: restoring the shared rule must retain shell label hiding and reader task-label typography/layout at widths just above and at/below 850px, in both themes.
- Evidence type: source and compiled-selector observation, supported by current Angular v21 style-scoping documentation; no separate actual-application screenshot probe by this analysis.
- Verification: compare the baseline/final reader with a task-bearing document and expanded On this page at 851px, 850px and a phone width; assert matching computed display and layout. The paired matrix must include this consumer or a focused fixture check must cover it.
- Relationship: new canonical finding. [Compiled evidence](../evidence/analysis-003/checks.md).

### ANALYSIS-042: Final shell cleanup retains unused and redundant data delegates

- Severity: warning.
- Related task / requirement: task 3.8, design decisions 3 and 6; remove verified unused members and domain-only transition delegates.
- Locations: `dashboard/src/components/dashboard-shell.ts:125`, `:140`, `:141`, `:152` and its `changeKey` import; at the frozen identity above.
- Observation: `trackChange` and `loadOngoing` have no caller anywhere in the current source/template/tests. Existing tests now call `AppStore` directly. `loadHistory` is a one-line domain delegate used only by `focusHistoryDay`, whose actual owner is already injected. The ownership baseline explicitly maps these data delegates to removal/direct store calls. Copying them into the new shell leaves the promised final cleanup incomplete.
- Proposed improvement and benefit: remove the unused key/Ongoing members and resulting unused import; have focusHistoryDay call the existing store intent directly and remove the extra History wrapper. This completes the agreed ownership boundary without adding an API or changing scheduling.
- Behavior-preservation risks: preserve the focusHistoryDay sequence of setting the focused date and awaiting the existing History load; keep all existing navigation and load assertions.
- Evidence type: source/caller search and executed focused regression suite.
- Verification: final ownership/caller search plus current shell, History, navigation and reliability regressions; no App/shell compatibility wrapper introduced for tests.
- Relationship: new canonical finding. [Caller evidence](../evidence/analysis-003/checks.md).

## Re-verification

Not applicable: this is the initial shell milestone analysis, not a correction recheck. The orchestrator owns finding disposition.

## Assessment and limitations

The extraction establishes the intended minimal root, persistent shell and existing coordinator/store boundaries. Current focused owner regressions pass and source identities match before and after. ANALYSIS-041 and ANALYSIS-042 remain corrections against agreed acceptance; this report does not approve their closure or overall completion. Full paired visual/computed-style evidence and final runtime acceptance are still required. No runtime performance measurement, standalone packaged execution, live installation access or client-specific integration/MCP acceptance was performed or claimed. The dashboard change is client-neutral.

Only this new report and its assigned evidence were written. No implementation, old report, planning/task/ledger, branch or commit changes were made.
