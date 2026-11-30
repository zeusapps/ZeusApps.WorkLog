# Findings: extract-dashboard-reader

## Current orchestrator

- Client / version: Codex CLI 0.172.0
- Session identity: codex-reader-apply-20261130
- Since (UTC): 2026-11-30T17:04:41Z
- Previous owner: none; same conversation created the planning artifacts.
- Status: active; apply authorized, shell extraction excluded.

## Current state

- Planning validated; group 2 tasks 2.1-2.5 accepted (5/30 total). Reader/shared review/detail extraction and final acceptance remain.
- Baseline: d7d11a3; branch: change/extract-dashboard-reader.
- DEV-001 produced coverage and partial captures. DEV-003 recovery confirmed no live process or pending approval remains; escalation produced no result or new output. DEV-005 corrects the harness without executing it; orchestrator will run the check.
- QA-REV-001 exceeded its bounded investigation and was interrupted; QA-REV-002 preserves its executed evidence and reports remaining runtime limitation without more browser attempts.
- Initial baseline browser launch stalled with empty stdout/stderr and no listener; stopped with exit 1. Fixture existed without crash records; standalone server start and test listing succeeded. Independent bounded investigation continues.
- DEV-002 stable handoff: 492 dashboard units and production build passed; identity 66b243ec6e41 / 4/1424c3092603.
- Baseline browser suites passed 61/61 in 2.7m outside the sandbox; evidence/orch-001-browser-baseline.log. Immutable DLL hash and unchanged harness identity rechecked.
- First escalated capture reached five screenshots then timed out on a source-reference fixture link; logs read before continuation. Failed evidence is preserved.
- QA-002 preserves incomplete earlier browser attempts; its attribution to a user interruption is corrected here: the orchestrator interrupted the over-budget QA turn. Baseline output was copied by DEV-001.
- Usage limits interrupted QA-REV-003 before report handoff; QA-REV-004 finished with 492 independently passing units, hygiene pass and two duplicates of the analyzer blockers.
- DEV-004 corrected ANALYSIS-001/002; both regressions failed before and pass after. Full 494 units and production build pass; current identity fd8e8c2c866f / 4/390ccf901a28.
- QA-005 and analysis-002 independently verify both corrections on fd8e8c2c866f / 4/390ccf901a28; unaffected group 2 coverage is explicitly carried forward. No product blocker remains in this milestone.
- ORCH-001/002 track capture correctness: mutated documents/shared baselines leak across matrix pairs; detail selector differs from baseline markup. DEV-003 owns correction.
- Next: checkpoint accepted session/preferences work, then move shared review/read-summary ownership. Capture harness correction remains independent.
- Checkpoint staging excludes unfinished capture scripts/screenshots. Whitespace inspection reports only trailing blank lines in immutable QA-004/005 reports; reviewed source is clean and reports are preserved.
- No live installation, user process, personal configuration or live-agent evaluation is in scope.

## Assignments and reservations

| Assignment | Role / model | Tasks / target | Ownership / evidence | Findings allocation | State |
| --- | --- | --- | --- | --- | --- |
| DEV-001 | developer / gpt-6-luna | 1.1-1.3; baseline d7d11a3 | evidence/dev-001.md, evidence/baseline/, evidence/capture-reader.*, screenshots/baseline/; isolated ignored fixture artifacts | none; return concerns for triage | interrupted by usage limit; five partial captures preserved |
| DEV-003 | developer / gpt-6-luna | finish 1.1-1.3 baseline harness/captures, retaining immutable app | evidence/dev-003.md, evidence/capture-reader.*, evidence/baseline-002/, screenshots/baseline-002/; no product edits | none; return concerns for triage | interrupted for bounded runtime/status recovery; no further capture authorized yet |
| DEV-005 | developer / gpt-6-luna | ORCH-001/002 and capture subject/output configuration; no runtime launch | evidence/capture-reader.*, evidence/dev-005.md; preserve existing captures | fix existing harness IDs only | assigned |
| DEV-002 | developer / gpt-6-luna | 2.1-2.5; final identity 66b243ec6e41 / 4/1424c3092603 | dashboard/src/**, evidence/dev-002.md; no .NET builds while baseline work runs | none; return concerns for triage | returned; frozen for review |
| DEV-004 | developer / gpt-6-luna | ANALYSIS-001/002 correction and duplicates QA-041/061/062; final fd8e8c2c866f / 4/390ccf901a28 | state session/live source and focused specs, evidence/dev-004.md; no unrelated product edits | fix existing IDs only | accepted by QA-005 and analysis-002 |
| QA-REV-001 | QA / gpt-6-luna | 1.3; unchanged dashboard/e2e and tools/WorkLog.Smoke plus immutable baseline executable; scope revised before concurrent product changes | reports/qa-001.md, evidence/qa-001/, screenshots/qa-001/ | QA-001 through QA-020 | interrupted after exceeding overall bound; allocation retired |
| QA-REV-002 | QA / gpt-6-luna | preserve QA-REV-001 executed evidence; no new runtime exploration | reports/qa-002.md, evidence/qa-002/, screenshots/qa-002/; may read prior evidence | QA-021 through QA-040 | returned partial; browser acceptance pending |
| QA-REV-003 | QA / gpt-6-luna | 2.1-2.5 stable product milestone; baseline d7d11a3, identity 66b243ec6e41 / 4/1424c3092603 | reports/qa-003.md, evidence/qa-003/, screenshots/qa-003/ | QA-041 through QA-060 | interrupted by usage limit; allocation retired, early QA-041 retained |
| QA-REV-004 | QA / gpt-6-luna | resume frozen 2.1-2.5 milestone review | reports/qa-004.md, evidence/qa-004/, screenshots/qa-004/ | QA-061 through QA-080 | accepted; QA-061/062 duplicate existing blockers |
| ANALYSIS-REV-001 | code-analyzer / gpt-6.1-sol | 2.1-2.5 stable product milestone; baseline d7d11a3, identity 66b243ec6e41 / 4/1424c3092603 | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | report accepted; two blocking findings, turn later hit usage limit |
| QA-REV-005 | QA / gpt-6-luna | ANALYSIS-001/002 and QA duplicates; corrected milestone fd8e8c2c866f / 4/390ccf901a28 | reports/qa-005.md, evidence/qa-005/, screenshots/qa-005/ | QA-081 through QA-100; no new suggestions | accepted; both findings verified, hygiene pass |
| ANALYSIS-REV-002 | code-analyzer / gpt-6.1-sol | ANALYSIS-001/002 and affected regression; carry unaffected group 2 coverage explicitly | reports/analysis-002.md, evidence/analysis-002/ | ANALYSIS-021 through ANALYSIS-040; no new suggestions | accepted; both findings verified |

## Summary

| ID | Source | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | analysis-001, qa-004 | 2.1-2.2 / authorization stops protected attempts | warning | resolved | verified | orchestrator | QA-005 and analysis-002 verify real controller/proof regression |
| ANALYSIS-002 | analysis-001, qa-004 | 2.1 / root disposal | warning | resolved | verified | orchestrator | QA-005 and analysis-002 verify shared root disposal/waiter release |
| QA-041 | QA-REV-003 early message | 2.1-2.2 / authorization stops protected attempts | warning | canonical ANALYSIS-001 blocks acceptance | duplicate | developer pending frozen-target reports | matches missing controller authorization transition |
| QA-061 | qa-004 | 2.1-2.2 / authorization stops protected attempts | warning | canonical ANALYSIS-001 blocks acceptance | duplicate | DEV-004 | same missing controller authorization transition |
| QA-062 | qa-004 | 2.1 / root disposal | warning | canonical ANALYSIS-002 blocks acceptance | duplicate | DEV-004 | same root disposal path divergence |
| ORCH-001 | capture-reader script inspection | 1.2 / deterministic baseline matrix | warning | blocks baseline acceptance | assigned | DEV-003 | fixture seeded once but text/read state reused across pairs |
| ORCH-002 | baseline app markup and capture script | 1.2 / activity-detail capture | warning | blocks baseline acceptance | assigned | DEV-003 | capture uses absent detail-drawer selector instead of activity-detail |

## Finding details and history

- ORCH-001: 2026-11-30 script mutates reader/large Markdown inside the pair loop without resetting shared fixture/read state. DEV-003 must isolate each pair and assert intended state before capture.
- ORCH-002: 2026-11-30 baseline app.html has activity-detail only; both helper waits and outer screenshot selector must match it. DEV-003 assigned correction; final harness review verifies.
