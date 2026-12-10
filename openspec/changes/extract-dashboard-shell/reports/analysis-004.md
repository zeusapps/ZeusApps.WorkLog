# Analysis report: extract-dashboard-shell / correction recheck 004

## Review target

- Reviewer / role: ANALYSIS-REV-004 / code-analyzer.
- Client / version / mode / model: Codex / runtime client version unavailable / bounded independent correction recheck / role-selected `gpt-6.1-sol`, high reasoning; runtime-resolved model ID is not independently exposed.
- Date: 2026-12-09T20:11:43Z.
- Change root / assignment: `openspec/changes/extract-dashboard-shell` / ANALYSIS-REV-004.
- Task and requirement references: tasks 3.7 and 3.8, design decisions 3, 5 and 6; findings ANALYSIS-041 and ANALYSIS-042.
- Scope: the two assigned corrections and regression in `dashboard/src`, with the full product/document identity retained.
- Reading limits and paths read outside scope: read [ANALYSIS-003](analysis-003.md), [DEV-013](../evidence/dev-013.md), corrected shell/global styles and History regression, current compiled global CSS, and scoped baseline diff. No orchestration workflow or another reviewer's current report was read. No broad new investigation or suggestion review.
- Baseline commit: `93eb3a6d6e44a493a8fd29f29f77debb5ce0dd5d`.
- Implementation identity: `head=93eb3a6 baseline=93eb3a6 files=21 diff=0dfddab203aa untracked=3/9015a4612c88`. Full tracked/untracked hashes and manifest mapping are in [checks](../evidence/analysis-004/checks.md).
- Before/after identity: identical scoped manifests and hashes; no unexpected product mutation.
- Prior reports / rechecked findings: [ANALYSIS-003](analysis-003.md), ANALYSIS-041 and ANALYSIS-042 only.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Shared responsive consumer, ANALYSIS-041 | Inspect restored global media rule and actual compiled global CSS; compare unchanged shell SCSS hash and reader consumer | Compiled global CSS again contains `.sidebar-label{display:none}` under `max-width:850px` | Passed at source/compiled-selector level: the rule reaches both shell and reader consumers as in the baseline. Actual-application computed-style/display verification is not performed here and remains with QA-008. |
| Member cleanup, ANALYSIS-042 | Caller/declaration search and inspection of focused-day action | Unused key/Ongoing members and key import removed; focused-day action directly awaits the existing store load | Passed: no replacement compatibility wrapper; date focus still precedes the one load. |
| Focused behavior and regression | `npm test --prefix dashboard -- --include src/app.history.spec.ts --include src/app.spec.ts --include src/app.reliability.spec.ts` | 92 tests in three files, exit zero | Passed: new real-shell focus/load order assertion plus existing History, root persistence and reliability behavior. |
| Patch integrity | Scoped `git diff --check` | Previous eleven EOF-only diagnostics absent | Passed. |
| Source stability | Full review identity before/after | [Checks](../evidence/analysis-004/checks.md) | Passed: both match the supplied corrected identity exactly. |
| Browser/visual, build and server acceptance | Read DEV-013 and parent assignment only | Developer/parent report frontend/Release/.NET success; QA-008 and paired capture execution remain separate | Not performed independently by this recheck. An interrupted or failed developer browser probe is not counted as passing evidence. |

Carry-forward mapping from the broad source review:

| ANALYSIS-003 area | Mapping to the corrected source | Current assessment |
| --- | --- | --- |
| Minimal App and persistent shell/overlay composition | Root/template ownership is unchanged; shell HTML hash is identical. The current root persistence regression was executed again. | Unaffected source coverage carries forward, with current regression evidence. |
| Startup, routing, session disposal, keyboard/focus adapters and single store/live ownership | Correction removes unused data/key wrappers and directly calls the same store intent; no coordinator or owner hierarchy change. Current reliability tests execute related startup/disposal behavior. | Unaffected structural coverage carries forward; this is not a new whole-history audit. |
| Stylesheet ownership/cascade inventory | Shell SCSS hash is identical; correction restores only the known shared global responsive consumer rule. | Earlier source inventory carries forward with ANALYSIS-041's compiled correction independently rechecked. Full visual equivalence still requires separate runtime evidence. |
| Test retargeting and documentation | Existing assertions remain; new History regression checks focus/load order. EOF-only cleanup changes no test behavior. Documentation ownership/pending-acceptance scope remains unchanged. | Earlier inspected ownership mapping carries forward. No new completion claim is introduced. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval | Shared CSS and shell data delegates | Source observation | Passed for this correction: no new timer, poll, request, process, file/hash or journal read. Earlier unchanged-scheduler analysis carries forward; no runtime cost measurement made. |
| Cache lifetime versus interval and refresh duration | Existing store/coordinator | Source observation | Passed for unchanged policy: no cache, TTL, debounce or scheduling change. No duration measurement performed. |
| Unbounded state | Shell/store | Source observation | Passed for unchanged bounds: no new collection, preference field or file. Earlier existing preference/draft-map observations remain unchanged. |
| Repeated full reads | Focused History action | Source observation and unit execution | Passed: one existing History load still follows focus; the correction removes a forwarding hop, not a request or guard. No new read path. |
| External tool discovery | Correction | Source observation | Not applicable: neither the CSS rule nor the removed/direct delegate paths discover or start an executable. |

## Findings

No new findings. This bounded recheck raises no suggestions and uses no IDs from the reserved ANALYSIS-061–080 range.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-041 | `0dfddab203aa` / three new files `9015a4612c88` | Restored shared global 850px rule in source and compiled output; unchanged shell stylesheet and reader consumer | Source/compiled correction verified. Actual-application display/layout verification is not performed by this role; QA-008 remains required for that runtime evidence. |
| ANALYSIS-042 | Same corrected identity | Removed-member search; direct store call; passing current History/root/reliability tests, including focus-before-one-load behavior | Verified within the assigned source and regression scope. Orchestrator owns ledger disposition. |

## Assessment and limitations

The two assigned source corrections are present and the focused regressions pass on a stable corrected target. Unaffected broad ANALYSIS-003 source coverage maps forward as recorded above. This report does not substitute compiled-selector inspection for actual-browser proof or approve overall completion: the reader-label runtime check, paired visual/computed-style matrix and remaining final acceptance must be assessed from their own evidence. Performance statements remain static observations, not measurements. No standalone packaged execution, live installation access or integration/MCP client behavior is claimed.

Only this new report and its assigned evidence were written; no implementation, prior report, task/ledger, branch or commit changes were made.
