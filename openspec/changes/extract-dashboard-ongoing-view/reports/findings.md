# Findings: extract-dashboard-ongoing-view

## Current orchestrator

- Client / version: Codex CLI 0.172.0
- Session identity: codex-ongoing-20261128
- Since (UTC): 2026-11-28T18:07:08Z
- Previous owner: none

## Current state

- Groups 1-2 accepted (10/27 tasks). Branch `change/extract-dashboard-ongoing-view`; first checkpoint pending, original baseline `6af1ab0`.
- Baseline: 471 units, bundle and warning-free Release build pass; browser first run timed out once, fresh-fixture retry passed 61/61. ORCH-001 resolved by QA-001 with failed-run attachment loss recorded.
- DEV-002 secured 36 baseline captures before product edits. QA-003 verified DEV-003 capture isolation with unchanged selected DLL hash and all 36 states; first assertion failure and expected timestamp/raster differences are recorded.
- State milestone accepted: QA-002 / analysis-001 covered the original 13-file target; QA-004 verified the four-file functional lifecycle correction on the current target with 480 units and production build passing.
- ANALYSIS-001 / duplicate QA-021 is resolved: normal-scope startup/root-disposal regressions failed before the fix and independently passed after it. No open finding remains.
- Coverage mapping: QA-002 / analysis-001 carry unchanged ownership, loading, refresh, ranking, preference and assertion coverage; only four lifecycle source/spec paths changed, specifically verified by QA-004 under the functional-fix review tier.
- Next: commit the reviewed state/capture checkpoint, then assign groups 3-4 (shared repository/Daily projections and application timer).
- Existing product algorithms, browser assertions, API contracts and preference schema stay unchanged. Groups 3-6 remain unimplemented.
- Required validation is authorized. No installation, publication, archive or live-agent evaluation is authorized.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | developer | Codex / gpt-6-luna | none: role default | 1.1, 2.1-2.7; baseline 6af1ab0 | evidence/dev-001.md, evidence/baseline/ | none; return concerns for triage | returned; product frozen |
| DEV-002 | developer | Codex / gpt-6-luna | none: role default | 1.2; baseline 6af1ab0 | evidence/dev-002.md, evidence/capture-ongoing.mjs, evidence/capture-baseline/, screenshots/baseline/ | none; return concerns for triage | returned; captures secured |
| DEV-003 | developer | Codex / gpt-6-luna | none: role default | QA-001, capture-only subject isolation | evidence/capture-ongoing.mjs, evidence/capture-baseline/, evidence/dev-003.md | none; fix QA-001 only | returned; awaiting independent recheck |
| DEV-004 | developer | Codex / gpt-6-luna | none: role default | ANALYSIS-001 / duplicate QA-021; lifecycle fix | dashboard/src/state/with-ongoing-data.*, dashboard/src/app.ts, dashboard/src/app.reliability.spec.ts, evidence/dev-004.md | none; fix assigned finding only | returned; awaiting QA-004 |
| QA-REV-001 | QA | Codex / gpt-6-luna | none: role default | 1.1-1.2 baseline harness; ORCH-001 evidence | reports/qa-001.md, evidence/qa-001/, screenshots/qa-001/ | QA-001 through QA-020 | returned; capture isolation warning |
| QA-REV-002 | QA | Codex / gpt-6-luna | none: role default | 2.1-2.8 product-only 13-file milestone | reports/qa-002.md, evidence/qa-002/ | QA-021 through QA-040 | returned; QA-021 duplicates lifecycle blocker |
| ANALYSIS-REV-001 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 2.1-2.8 product-only 13-file milestone | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | returned; ANALYSIS-001 blocks |
| QA-REV-003 | QA | Codex / gpt-6-luna | none: role default | QA-001 capture-only fix recheck; stable 4-file helper target | reports/qa-003.md, evidence/qa-003/, screenshots/qa-003/ | QA-041 through QA-060 | returned; QA-001 verified |
| QA-REV-004 | QA | Codex / gpt-6-luna | none: role default | ANALYSIS-001 / QA-021 functional fix recheck; stable corrected 13-file target | reports/qa-004.md, evidence/qa-004/ | QA-061 through QA-080 | returned; verified |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORCH-001 | DEV-001 baseline browser output, reports/qa-001.md | 1.1, baseline browser reliability | warning | resolved; failed attempt retained | verified | orchestrator | QA-001 reconciles first failure and fresh61/61 |
| QA-001 | reports/qa-001.md, reports/qa-003.md | 1.2, reproducible capture | warning | resolved | verified | orchestrator | QA-003 independent replay/hash/image comparison passed |
| ANALYSIS-001 | reports/analysis-001.md, reports/qa-002.md, reports/qa-004.md | 2.6, teardown publication | warning | resolved | verified | orchestrator | QA-004 independent startup/root/401 regression pass |
| QA-021 | reports/qa-002.md, reports/qa-004.md | 2.6, teardown publication | warning | canonical ANALYSIS-001 resolved | duplicate | orchestrator | QA-004 verifies canonical and duplicate |

## Finding details and history

No open findings.

## Completion assessment

- Current QA / analysis coverage: QA-002 / analysis-001 initial milestone plus QA-004 functional correction mapping; capture QA-003.
- Required acceptance: groups 1-2 satisfied; shared projections/timer, view/styles and final runtime/visual/documentation acceptance remain.
- Findings: every reported finding triaged and resolved; no current blocker.
- Nonblocking follow-ups: preserve unrelated roadmap deferrals and the separate shell-extraction question.
- Evidence gaps / provider restrictions: none established.
- Commit: no implementation checkpoint yet.
- Task reconciliation: 10/27 complete; groups 3-6 remain.
