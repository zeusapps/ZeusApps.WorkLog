# Findings: extract-dashboard-shell

## Current orchestrator

- Client / version: Codex; current runtime client version unavailable.
- Session identity: codex-shell-apply-20261206
- Since (UTC): 2026-12-06T17:25:13Z
- Previous owner: none

## Current state

- Apply authorized; 8/24 tasks accepted (1.1 and2.1-2.7). Branch `change/extract-dashboard-shell`, original baseline `a3048975208dea3fe4fde1f500796c2bebc03a52`.
- Coordinator milestone accepted on7e3fa53dd147 /2/afea60c4084f: QA003 and analysis002 verify ANALYSIS-001/QA-021, with explicit unaffected coverage from QA002/analysis001. Current553units/production frontend pass; source frozen for scoped checkpoint before shell integration.
- Unchanged Release DLL is pinned at artifacts/shell-baseline/app/worklog.dll, SHA256 76F6C89D8213A66BC6EEE19E7D77B5D3A40174EE58EFF65FD6F710D3A419612F, with embedded assets/runtime files and no current source/dist reads. Baseline541units/build0warnings pass. Baseline .NET testhost connection timed out; no pass claimed.
- Build restore rewrote three ILLink tool lockfiles10.0.14->10.0.15; DEV-001 restored exactly those generated deltas. No dependency change retained; subsequent builds use --no-restore.
- Browser execution pending: sandbox attempt produced only Playwright heading; owned supervisor53702 was interrupted/cleaned. Escalated pinned-DLL run returned user-aborted after288.8s, with no completed result. Do not retry/bypass canceled approval; continue code, units and harness preparation. This is not a proven client/provider restriction.
- Capture source prepared but unexecuted. QA004 reports QA-061 impossible modal setup and QA-062 timeout fixture leak; DEV-007 first correction assigned. QA-063 clipboard-permission wording is optional/deferred; no fix authorized for that suggestion.
- Next: scoped coordinator checkpoint, then release DEV-003 shell implementation; capture correction/recheck stays separate. Baseline browser/captures and final browser/.NET acceptance remain required.
- Acceptance uses isolated framework-dependent Release fixtures; no live installation, real journal, default dashboard port or live-agent evaluation is authorized.
- Required builds/tests are authorized; tool-enforced permissions still apply. No push, archive, installation or publication.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | developer | Codex / role default gpt-6-luna | none | 1.1-1.3; a304897; clean product identity e3b0c44298fc | evidence/dev-001.md, evidence/ownership-baseline.md; ignored artifacts/shell-baseline/ | none | partial returned; map/pin ready, browser/capture acceptance pending |
| DEV-002 | developer | Codex / role default gpt-6-luna | none | 2.1-2.7; final f2c8c4e38fa8 /1/dd8dd38357cd | dashboard/src/** except styles and shell DOM extraction; evidence/dev-002.md | none | returned;546units/production frontend pass; required reviews pending |
| QA-REV-001 | QA | Codex / role default gpt-6-luna | none | 1.1 and partial1.2/1.3; immutable a304897 subject; evidence2/198082ede161 | reports/qa-001.md | QA-001 through QA-020 | accepted; map/pin/hygiene pass, browser/captures/.NET execution pending |
| QA-REV-002 | QA | Codex / role default gpt-6-luna | none | 2.1-2.7; f2c8c4e38fa8 /1/dd8dd38357cd; dashboard/src | reports/qa-002.md | QA-021 through QA-040 | accepted report; QA-021 blocks2.7 |
| ANALYSIS-REV-001 | code-analyzer | Codex / role default gpt-6.1-sol high | none | 2.1-2.7; f2c8c4e38fa8 /1/dd8dd38357cd; dashboard/src | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | accepted report; ANALYSIS-001 blocks2.6 |
| DEV-003 | developer | Codex / role default gpt-6-luna | none | 3.1-3.8 read-only shell/style preparation; product implementation gated on coordinator review | ignored artifacts/shell-presentation-prep/ ONLY | none | assigned preparation |
| DEV-004 | developer | Codex / role default gpt-6-luna | none | 1.3 capture harness source preparation; execution pending permission | evidence/capture-shell.* and helpers, evidence/capture-matrix.md, evidence/dev-004.md; ignored artifacts/shell-capture-prep/ | none | partial returned; syntax/path checks pass; notices/live/copy/coexistence setup pending |
| DEV-005 | developer | Codex / role default gpt-6-luna | none | ANALYSIS-001, QA-021 first correction; final7e3fa53dd147 /2/afea60c4084f | dashboard/src coordinator/session/history/tests; evidence/dev-005.md | existing ANALYSIS-001 / QA-021 only | returned; before failure/after8History,4owner,553fullunits/build pass; awaiting verification |
| QA-REV-003 | QA | Codex / role default gpt-6-luna | none | ANALYSIS-001, QA-021 plus regression;7e3fa53dd147 /2/afea60c4084f | reports/qa-003.md | QA-041 through QA-060 | accepted; both findings verified,553units/build/hygiene pass |
| ANALYSIS-REV-002 | code-analyzer | Codex / role default gpt-6.1-sol high | none | ANALYSIS-001 correction plus regression;7e3fa53dd147 /2/afea60c4084f | reports/analysis-002.md, evidence/analysis-002/ | ANALYSIS-021 through ANALYSIS-040 | accepted; ANALYSIS-001 verified,90focused units/current mapping pass |
| DEV-006 | developer | Codex / role default gpt-6-luna | none | remaining1.3 scenario setup source only; no runtime acceptance | evidence/capture-shell.* and helpers, evidence/capture-matrix.md, evidence/dev-006.md; ignored artifacts/shell-capture-prep/ | none | returned partial; all setups present/syntax pass, no runtime acceptance |
| QA-REV-004 | QA | Codex / role default gpt-6-luna | none | light1.3 harness source safety/correctness; evidence5/ede92c278c1b | reports/qa-004.md | QA-061 through QA-080 | accepted report;061/062 block capture,063 optional |
| DEV-007 | developer | Codex / role default gpt-6-luna | none | QA-061/062 first correction; harness5/ede92c278c1b | evidence/capture-shell.* and helpers, evidence/capture-matrix.md modal row only, evidence/dev-007.md | existingQA-061/062 only;063 no fix | assigned |
| QA-REV-005 | QA | Codex / role default gpt-6-luna | none | QA-061/062 plus regression; corrected identity pending | reports/qa-005.md, evidence/qa-005/ | QA-081 through QA-100 | reserved |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 2.6 / no post-disposal startup publication | warning | resolved | verified | orchestrator | QA003/analysis002 actual-store regression and current coverage |
| QA-021 | [qa-002](qa-002.md) | 2.7 / startup tests at coordinator owner | warning | resolved | verified | orchestrator | QA003 standalone owner tests/wrapper removal; full553units |
| QA-061 | [qa-004](qa-004.md) | 1.3 / real modal coexistence capture | warning | yes; promised state impossible | assigned | DEV-007 | source proof; no browser run |
| QA-062 | [qa-004](qa-004.md) | 1.3 / bounded fixture cleanup | warning | yes; timeout safety | assigned | DEV-007 | hard exit bypasses fixture deletion; no runtime claim |
| QA-063 | [qa-004](qa-004.md) | 1.3 / clipboard evidence wording | suggestion | no; API success/failure fulfills capture scope | deferred | future capture documentation | reconsider on explicit request or permission-specific coverage change |

QA001 reports no findings on baseline evidence.

## Finding details and history

Closed/deferred histories are in [findings-archive.md](findings-archive.md).

### QA-061: Modal capture clears reader on route change

- 2026-12-06 QA004: reader-from-search followed by History navigation clears document before the coexistence assertion. Blocks the promised matrix state.
- DEV-007 first correction: use valid History detail/associated-document navigation that preserves both dialogs; retain positive assertions. Runtime browser execution remains pending permission.

### QA-062: Timeout skips disposable fixture cleanup

- 2026-12-06 QA004: timer calls process.exit before finally fixture removal. Blocks the explicit cleanup contract.
- DEV-007 first correction: one bounded cleanup path for timer/error/normal completion, with pure controlled regression and no browser/server launch. QA005 reserved.

## Completion assessment

- Current QA / analysis reports: coordinator QA003/analysis002 current with mapped unaffected QA002/analysis001 coverage; QA001 baseline docs and QA004 harness source separate.
- Required acceptance: shell implementation, baseline browser/capture, final browser/visual/.NET acceptance remain; no completion claim.
- Findings: ANALYSIS-001/QA-021 verified; QA-061/062 awaiting first correction; QA-063 deferred.
- Nonblocking follow-ups: QA-063 future capture documentation, on explicit request or permission-specific coverage change; actual clipboard scenarios are synthetic API overrides.
- Evidence gaps / provider restrictions: browser/Context7 approval canceled; .NET testhost timeout; no hard provider restriction established.
- Commit: not yet committed; no push authorized.
- OpenSpec task reconciliation: 8/24 accepted; 1.2/1.3 not accepted due missing required execution/captures.
