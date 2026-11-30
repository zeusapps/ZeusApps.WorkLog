# Findings: extract-dashboard-reader

## Current orchestrator

- Client / version: Codex CLI 0.172.0
- Session identity: codex-reader-apply-20261130
- Since (UTC): 2026-11-30T17:04:41Z
- Previous owner: none; same conversation created the planning artifacts.
- Status: active; apply authorized, shell extraction excluded.

## Current state

- Accepted 10/30 tasks: baseline ownership/test checks 1.1/1.3, session/preferences group 2 and shared review group 3. Complete visual baseline 1.2, reader/detail extraction and final acceptance remain.
- Original baseline: d7d11a3; branch: change/extract-dashboard-reader. Accepted session/preferences checkpoint: ea2f43f1e509de130cb5088344142bb4a53c3306; later product reviews use it as baseline.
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
- ORCH-001/002 track capture correctness: mutated documents/shared baselines leak across matrix pairs; detail selector differs from baseline markup. DEV-005 owns code-only correction.
- Parent baseline-002 capture ran and exited 1 after one PNG: source-view readiness assertion ran before the requested view was visible. Evidence is preserved; DEV-007 adds awaited state readiness before a fresh attempt.
- Baseline-003 passes source-mode readiness and captures four states, then fails on an ambiguous unscoped Activity timeline heading (header and Markdown title). QA-006 reviews the frozen harness before further correction.
- DEV-006 reports 501 passing dashboard units and production build; QA-007 and analysis-003 review the frozen 11-file source target (69b02ed51534 / 2/ab306271151a). Its handoff's 12-file identity additionally includes evidence/dev-006.md.
- QA-121 is verified corrected by QA-008: exact raw PNG bytes preserved in ignored artifacts, safe redaction note in committable evidence, four remaining historical PNGs visually checked.
- QA-006 accepts the ownership map and supplied baseline tests; it verifies ORCH-001/002/003 by inspection. Full capture remains blocked by ORCH-004 and QA-102. QA-006's packaged label refers to a copied framework-dependent Release fixture, not a packaged release.
- Shared review/read-summary ownership is accepted on 69b02ed51534 / 2/ab306271151a by QA-007 and analysis-003. Next product milestone is reader state/refresh/navigation (group 4); capture correction remains independent.
- Checkpoints exclude the unfinished capture implementation. Historical failed outputs retain their labels and tool-output whitespace; immutable QA reports retain trailing blank lines. Reviewed product source is whitespace-clean.
- No live installation, user process, personal configuration or live-agent evaluation is in scope.

## Assignments and reservations

| Assignment | Role / model | Tasks / target | Ownership / evidence | Findings allocation | State |
| --- | --- | --- | --- | --- | --- |
| DEV-001 | developer / gpt-6-luna | 1.1-1.3; baseline d7d11a3 | evidence/dev-001.md, evidence/baseline/, evidence/capture-reader.*, screenshots/baseline/; isolated ignored fixture artifacts | none; return concerns for triage | interrupted by usage limit; five partial captures preserved |
| DEV-003 | developer / gpt-6-luna | finish 1.1-1.3 baseline harness/captures, retaining immutable app | evidence/dev-003.md, evidence/capture-reader.*, evidence/baseline-002/, screenshots/baseline-002/; no product edits | none; return concerns for triage | interrupted for bounded runtime/status recovery; no further capture authorized yet |
| DEV-005 | developer / gpt-6-luna | ORCH-001/002 and capture subject/output configuration; no runtime launch | evidence/capture-reader.*, evidence/dev-005.md; preserve existing captures | fix existing harness IDs only | assigned |
| DEV-007 | developer / gpt-6-luna | ORCH-003 capture readiness after observed baseline-002 failure; no runtime launch | evidence/capture-reader.*, evidence/dev-007.md; no earlier evidence edits | ORCH-003 only | assigned |
| DEV-008 | developer / gpt-6-luna | ORCH-004 / QA-101 and QA-102 capture selector/path fixes; code only | evidence/capture-reader.*, evidence/dev-008.md; preserve prior attempts | fix existing IDs only | assigned |
| DEV-006 | developer / gpt-6-luna | 3.1-3.3; final source 69b02ed51534 / 2/ab306271151a | dashboard/src/**, evidence/dev-006.md; no capture/backend changes | none; return concerns for triage | returned; frozen for reviews |
| DEV-002 | developer / gpt-6-luna | 2.1-2.5; final identity 66b243ec6e41 / 4/1424c3092603 | dashboard/src/**, evidence/dev-002.md; no .NET builds while baseline work runs | none; return concerns for triage | returned; frozen for review |
| DEV-004 | developer / gpt-6-luna | ANALYSIS-001/002 correction and duplicates QA-041/061/062; final fd8e8c2c866f / 4/390ccf901a28 | state session/live source and focused specs, evidence/dev-004.md; no unrelated product edits | fix existing IDs only | accepted by QA-005 and analysis-002 |
| QA-REV-001 | QA / gpt-6-luna | 1.3; unchanged dashboard/e2e and tools/WorkLog.Smoke plus immutable baseline executable; scope revised before concurrent product changes | reports/qa-001.md, evidence/qa-001/, screenshots/qa-001/ | QA-001 through QA-020 | interrupted after exceeding overall bound; allocation retired |
| QA-REV-002 | QA / gpt-6-luna | preserve QA-REV-001 executed evidence; no new runtime exploration | reports/qa-002.md, evidence/qa-002/, screenshots/qa-002/; may read prior evidence | QA-021 through QA-040 | returned partial; browser acceptance pending |
| QA-REV-003 | QA / gpt-6-luna | 2.1-2.5 stable product milestone; baseline d7d11a3, identity 66b243ec6e41 / 4/1424c3092603 | reports/qa-003.md, evidence/qa-003/, screenshots/qa-003/ | QA-041 through QA-060 | interrupted by usage limit; allocation retired, early QA-041 retained |
| QA-REV-004 | QA / gpt-6-luna | resume frozen 2.1-2.5 milestone review | reports/qa-004.md, evidence/qa-004/, screenshots/qa-004/ | QA-061 through QA-080 | accepted; QA-061/062 duplicate existing blockers |
| ANALYSIS-REV-001 | code-analyzer / gpt-6.1-sol | 2.1-2.5 stable product milestone; baseline d7d11a3, identity 66b243ec6e41 / 4/1424c3092603 | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | report accepted; two blocking findings, turn later hit usage limit |
| QA-REV-005 | QA / gpt-6-luna | ANALYSIS-001/002 and QA duplicates; corrected milestone fd8e8c2c866f / 4/390ccf901a28 | reports/qa-005.md, evidence/qa-005/, screenshots/qa-005/ | QA-081 through QA-100; no new suggestions | accepted; both findings verified, hygiene pass |
| ANALYSIS-REV-002 | code-analyzer / gpt-6.1-sol | ANALYSIS-001/002 and affected regression; carry unaffected group 2 coverage explicitly | reports/analysis-002.md, evidence/analysis-002/ | ANALYSIS-021 through ANALYSIS-040; no new suggestions | accepted; both findings verified |
| QA-REV-006 | QA / gpt-6-luna | light baseline harness review, tasks 1.1-1.3, ORCH-001/002/003 and new strict-heading failure; script SHA 7a19728b095c | reports/qa-006.md, evidence/qa-006/, screenshots/qa-006/ | QA-101 through QA-120 | accepted; map/tests pass, harness ORCH-004 and QA-102 block full captures |
| QA-REV-007 | QA / gpt-6-luna | 3.1-3.3, baseline ea2f43f, source identity 69b02ed51534 / 2/ab306271151a | reports/qa-007.md, evidence/qa-007/, screenshots/qa-007/ | QA-121 through QA-140 | accepted; product passes, QA-121 independently resolved |
| ANALYSIS-REV-003 | code-analyzer / gpt-6.1-sol | 3.1-3.3, same source target | reports/analysis-003.md, evidence/analysis-003/ | ANALYSIS-041 through ANALYSIS-060 | accepted; no findings |
| QA-REV-008 | QA / gpt-6-luna | QA-121 evidence hygiene recheck; historical screenshot/placeholder scope | reports/qa-008.md, evidence/qa-008/, screenshots/qa-008/ | QA-141 through QA-160; no new suggestions | accepted; QA-121 corrected and safe to commit |

## Summary

| ID | Source | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | analysis-001, qa-004 | 2.1-2.2 / authorization stops protected attempts | warning | resolved | verified | orchestrator | QA-005 and analysis-002 verify real controller/proof regression |
| ANALYSIS-002 | analysis-001, qa-004 | 2.1 / root disposal | warning | resolved | verified | orchestrator | QA-005 and analysis-002 verify shared root disposal/waiter release |
| QA-041 | QA-REV-003 early message | 2.1-2.2 / authorization stops protected attempts | warning | canonical ANALYSIS-001 blocks acceptance | duplicate | developer pending frozen-target reports | matches missing controller authorization transition |
| QA-061 | qa-004 | 2.1-2.2 / authorization stops protected attempts | warning | canonical ANALYSIS-001 blocks acceptance | duplicate | DEV-004 | same missing controller authorization transition |
| QA-062 | qa-004 | 2.1 / root disposal | warning | canonical ANALYSIS-002 blocks acceptance | duplicate | DEV-004 | same root disposal path divergence |
| ORCH-001 | capture-reader script inspection | 1.2 / deterministic baseline matrix | warning | resolved; full matrix remains separate | verified | orchestrator | QA-006 verifies fresh per-pair fixture/read state by inspection |
| ORCH-002 | baseline app markup and capture script | 1.2 / activity-detail capture | warning | resolved | verified | orchestrator | QA-006 verifies activity-detail selector by inspection |
| ORCH-003 | baseline-002 capture-failure.txt and readiness assertions | 1.2 / valid capture readiness | warning | resolved | verified | orchestrator | QA-006 inspection and baseline-003 source PNG confirm awaited source rendering |
| ORCH-004 | baseline-003 capture-failure.txt | 1.2 / scoped capture assertions | warning | blocks baseline acceptance | assigned | DEV-008 | Activity timeline heading matches both reader header and Markdown H1 |
| QA-101 | qa-006 | 1.2 / scoped capture assertions | warning | canonical ORCH-004 blocks acceptance | duplicate | harness developer | same strict-heading ambiguity |
| QA-102 | qa-006 | 1.2 / capture output safety | warning | blocks safe harness execution | assigned | DEV-008 | symlinked output parents can escape resolved change root |
| QA-121 | qa-007 | committable evidence hygiene | critical | resolved | verified | orchestrator | QA-008 verifies absence, raw hash/ignore status, note and remaining PNGs |

## Finding details and history

- ORCH-004: 2026-11-30 baseline-003 captures source correctly, then fails on two Activity timeline headings. QA-006 independently confirms QA-101 as duplicate; correction must scope document readiness to the intended reader content.
- QA-102: 2026-11-30 QA-006 finds final-output checks insufficient when parent directories are links. Correction must validate physical containment before any output write.
