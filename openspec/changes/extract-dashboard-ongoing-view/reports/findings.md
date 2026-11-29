# Findings: extract-dashboard-ongoing-view

## Current orchestrator

- Client / version: Codex CLI 0.172.0
- Session identity: codex-ongoing-resume-20261129
- Since (UTC): 2026-11-29T18:19:48Z
- Previous owner: codex-ongoing-20261128; token exhaustion, resumed at user request.

## Current state

- Groups 1-4 accepted: 18/27 tasks. Shared projections/timer target has 483 passing units and production build.
- QA-006 / analysis-003 cover unchanged projection/timer behavior; QA-007 verifies four-file lifecycle/routing correction; analysis-004 verifies final-instance routing and assertions.
- ANALYSIS-041/042 verified; QA-101/102/103 retained as duplicates. No open blockers.
- Earlier state/capture milestone c70f1bb remains historical coverage, including QA-004 Ongoing disposal and QA-003 isolated capture replay.
- Groups 5-6 next: view/styles/DOM extraction, 36-state comparison, unchanged browser suites, full Release checks and documentation.
- Browser first baseline attempt failed, fresh full retry passed 61/61; original failure attachments unavailable, log retained (ORCH-001).
- Original algorithms, browser assertions, APIs and preference schema remain unchanged.
- Required validation authorized. No installation, publication, archive or live-agent evaluation authorized.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | developer | Codex / gpt-6-luna | none: role default | 1.1, 2.1-2.7; baseline 6af1ab0 | evidence/dev-001.md, evidence/baseline/ | none; return concerns for triage | returned; product frozen |
| DEV-002 | developer | Codex / gpt-6-luna | none: role default | 1.2; baseline 6af1ab0 | evidence/dev-002.md, evidence/capture-ongoing.mjs, evidence/capture-baseline/, screenshots/baseline/ | none; return concerns for triage | returned; captures secured |
| DEV-003 | developer | Codex / gpt-6-luna | none: role default | QA-001, capture-only subject isolation | evidence/capture-ongoing.mjs, evidence/capture-baseline/, evidence/dev-003.md | none; fix QA-001 only | returned; awaiting independent recheck |
| DEV-004 | developer | Codex / gpt-6-luna | none: role default | ANALYSIS-001 / duplicate QA-021; lifecycle fix | dashboard/src/state/with-ongoing-data.*, dashboard/src/app.ts, dashboard/src/app.reliability.spec.ts, evidence/dev-004.md | none; fix assigned finding only | returned; awaiting QA-004 |
| DEV-005 | developer | Codex / gpt-6-luna | none: role default | 3.1-4.4 and checks in 4.5; baseline c70f1bb | dashboard/src/, evidence/dev-005.md | none; return concerns for triage | interrupted; partial edits retained |
| DEV-006 | developer | Codex / gpt-6-luna | none: role default | 3.1-4.4 and checks in 4.5; baseline c70f1bb | dashboard/src/, evidence/dev-006.md | none; return concerns for triage | returned; frozen |
| QA-REV-001 | QA | Codex / gpt-6-luna | none: role default | 1.1-1.2 baseline harness; ORCH-001 evidence | reports/qa-001.md, evidence/qa-001/, screenshots/qa-001/ | QA-001 through QA-020 | returned; capture isolation warning |
| QA-REV-002 | QA | Codex / gpt-6-luna | none: role default | 2.1-2.8 product-only 13-file milestone | reports/qa-002.md, evidence/qa-002/ | QA-021 through QA-040 | returned; QA-021 duplicates lifecycle blocker |
| ANALYSIS-REV-001 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 2.1-2.8 product-only 13-file milestone | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | returned; ANALYSIS-001 blocks |
| QA-REV-003 | QA | Codex / gpt-6-luna | none: role default | QA-001 capture-only fix recheck; stable 4-file helper target | reports/qa-003.md, evidence/qa-003/, screenshots/qa-003/ | QA-041 through QA-060 | returned; QA-001 verified |
| QA-REV-004 | QA | Codex / gpt-6-luna | none: role default | ANALYSIS-001 / QA-021 functional fix recheck; stable corrected 13-file target | reports/qa-004.md, evidence/qa-004/ | QA-061 through QA-080 | returned; verified |
| QA-REV-005 | QA | Codex / gpt-6-luna | none: role default | groups 3-4; 15-file target f5aa9f5664a0, baseline c70f1bb | reports/qa-005.md, evidence/qa-005/ | QA-081 through QA-100 | retired unused after session interruption |
| ANALYSIS-REV-002 | code-analyzer | Codex / gpt-6.1-sol | none: role default | groups 3-4; 15-file target f5aa9f5664a0, baseline c70f1bb | reports/analysis-002.md, evidence/analysis-002/ | ANALYSIS-021 through ANALYSIS-040 | retired unused after session interruption |
| QA-REV-006 | QA | Codex / gpt-6-luna | none: role default | groups 3-4; 15-file target f5aa9f5664a0, baseline c70f1bb | reports/qa-006.md, evidence/qa-006/ | QA-101 through QA-120 | assigned |
| ANALYSIS-REV-003 | code-analyzer | Codex / gpt-6.1-sol | none: role default | groups 3-4; 15-file target f5aa9f5664a0, baseline c70f1bb | reports/analysis-003.md, evidence/analysis-003/ | ANALYSIS-041 through ANALYSIS-060 | assigned |
| DEV-007 | developer | Codex / gpt-6-luna | none: role default | ANALYSIS-041/042; duplicates QA-101/102/103 | scheduler/shell/reliability specs; evidence/dev-007.md | none | returned; frozen |
| QA-REV-007 | QA | Codex / gpt-6-luna | none: role default | functional recheck ANALYSIS-041/042 and QA duplicates | reports/qa-007.md, evidence/qa-007/ | QA-121 through QA-140 | assigned |
| ANALYSIS-REV-004 | code-analyzer | Codex / gpt-6.1-sol | none: role default | narrowed self-routing recheck ANALYSIS-042 | reports/analysis-004.md, evidence/analysis-004/ | ANALYSIS-061 through ANALYSIS-080 | assigned |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORCH-001 | DEV-001 baseline browser output, reports/qa-001.md | 1.1, baseline browser reliability | warning | resolved; failed attempt retained | verified | orchestrator | QA-001 reconciles first failure and fresh61/61 |
| QA-001 | reports/qa-001.md, reports/qa-003.md | 1.2, reproducible capture | warning | resolved | verified | orchestrator | QA-003 independent replay/hash/image comparison passed |
| ANALYSIS-001 | reports/analysis-001.md, reports/qa-002.md, reports/qa-004.md | 2.6, teardown publication | warning | resolved | verified | orchestrator | QA-004 independent startup/root/401 regression pass |
| QA-021 | reports/qa-002.md, reports/qa-004.md | 2.6, teardown publication | warning | canonical ANALYSIS-001 resolved | duplicate | orchestrator | QA-004 verifies canonical and duplicate |
| ANALYSIS-041 | reports/analysis-003.md, reports/qa-006.md | 4.4 teardown | warning | blocks required lifecycle | verified | orchestrator | QA-007 / analysis-004 |
| ANALYSIS-042 | reports/analysis-003.md | 4.2 assertion preservation | warning | blocks required coverage | verified | orchestrator | QA-007 / analysis-004 |
| QA-101 | reports/qa-006.md | 4.4 | warning | canonical ANALYSIS-041 blocks | duplicate | developer | DEV-007 |
| QA-102 | reports/qa-006.md | 4.2 | warning | canonical ANALYSIS-042 blocks | duplicate | developer | DEV-007 |
| QA-103 | reports/qa-006.md | 4.1 startup assertion | warning | canonical ANALYSIS-042 covers startup assertion | duplicate | developer | DEV-007 |

## Finding details and history

No open findings. Resolved history is in findings-archive.md.

## Completion assessment

- Groups 1-4 accepted; groups 5-6 remain.
- Current evidence: QA-006 / analysis-003 plus QA-007 / analysis-004 correction coverage.
- All reported findings triaged and resolved; no open blocker.
- No provider restriction or scope deferral established.
- Local checkpoint follows hygiene scan; no push.
