# Findings: extract-dashboard-history-view

## Current orchestrator

- Client / version: Codex CLI 0.169.0
- Session identity: codex-history-20261121
- Since (UTC): 2026-11-21T12:14:08Z
- Previous owner: none

## Current state

- Baseline and Search acceptance verified; checkpoint preparation covers 15/23 tasks (groups 1-3).
- Branch: `change/extract-dashboard-history-view`; History checkpoint `36504c8`.
- History milestone passed QA-001 and analysis-001 on matching identities.
- Search correction passed QA-005 and analysis-003 with matching identities.
- Baseline theme issue ORCH-001 verified by QA-002; QA-021 correction verified by QA-004's full 16-image replay.
- All assignments returned; no open implementation or evidence blocker.
- Next: Search/baseline checkpoint, then History view and styles (4.1-4.4).
- Baseline: 454 units, 683.89 kB bundle, locked restore/Release build passed; fresh full browser retry passed 61.
- Original baseline browser relative-range timeout is retained in DEV-002; no assertion/source changes were made.
- Latest Search evidence: DEV-004, QA-005 and analysis-003; 469 units, unchanged runtime build 686.95 kB carried from QA-003.
- SDK 10.0.114 isolated under ignored artifacts matches linker lock 10.0.14; global SDK 10.0.115 requires 10.0.15.
- User authorized autonomous builds, tests and Context7 lookups; tool-enforced escalation remains applicable.
- Required view extraction, visual comparison and final validation remain pending.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | developer | Codex / gpt-6-luna | none: role default | 1.1-2.7; baseline 0376563 | evidence/dev-001.md, evidence/baseline/ | none; return concerns for triage | returned |
| DEV-002 | developer | Codex / gpt-6-luna | none: role default | 1.1-1.2; isolated baseline 0376563 | evidence/dev-002.md, evidence/baseline-browser/, screenshots/baseline-* | none; return concerns for triage | assigned |
| QA-REV-001 | QA | Codex / gpt-6-luna | none: role default | 2.1-2.8; baseline 0376563, 12-file target | reports/qa-001.md, evidence/qa-001/ | QA-001 through QA-020 | returned; no findings |
| ANALYSIS-REV-001 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 2.1-2.8; baseline 0376563, 12-file target | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | returned; no findings |
| DEV-003 | developer | Codex / gpt-6-luna | none: role default | 3.1-3.4; baseline 36504c8 | evidence/dev-003.md | none; return concerns for triage | returned |
| QA-REV-002 | QA | Codex / gpt-6-luna | none: role default | 1.1-1.2; ORCH-001 corrected baseline harness | reports/qa-002.md, evidence/qa-002/, screenshots/qa-002-* | QA-021 through QA-040 | reserved |
| QA-REV-003 | QA | Codex / gpt-6-luna | none: role default | 3.1-3.5; baseline 36504c8 | reports/qa-003.md, evidence/qa-003/ | QA-041 through QA-060 | reserved |
| ANALYSIS-REV-002 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 3.1-3.5; baseline 36504c8 | reports/analysis-002.md, evidence/analysis-002/ | ANALYSIS-021 through ANALYSIS-040 | reserved |
| DEV-004 | developer | Codex / gpt-6-luna | none: role default | ANALYSIS-021 / duplicate QA-041, Search coverage | evidence/dev-004.md | none | assigned |
| DEV-005 | developer | Codex / gpt-6-luna | none: role default | QA-021, settled baseline search capture | evidence/dev-005.md, screenshots/baseline-v3-* | none | assigned |
| QA-REV-004 | QA | Codex / gpt-6-luna | none: role default | QA-021 recheck (when stable) | reports/qa-004.md, evidence/qa-004/, screenshots/qa-004-* | QA-061 through QA-080 | reserved |
| QA-REV-005 | QA | Codex / gpt-6-luna | none: role default | ANALYSIS-021 / QA-041 Search recheck | reports/qa-005.md, evidence/qa-005/ | QA-081 through QA-100 | reserved |
| ANALYSIS-REV-003 | code-analyzer | Codex / gpt-6.1-sol | none: role default | ANALYSIS-021 Search recheck | reports/analysis-003.md, evidence/analysis-003/ | ANALYSIS-041 through ANALYSIS-060 | reserved |

Baseline capture ownership transferred from DEV-001 to DEV-002 before either wrote capture scripts or screenshots. DEV-001 retains existing baseline unit/build logs and current implementation sources. DEV-002 owns only the detached baseline checkout, its disposable outputs and the named baseline browser evidence. No shared implementation writes.

DEV-001 returned `evidence/dev-001.md`: 460 unit tests and production/Release builds passed. The current production/unit target identity excludes the still-running baseline capture evidence, which is not part of this History milestone implementation. Both reviewers receive the same full 12-file identity; final review will also include any delivered acceptance harness. Review reports and tracking artifacts are outside the implementation identity.

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORCH-001 | Orchestrator image inspection, reports/qa-002.md | 1.2, both-theme visual baseline | warning | resolved | verified | orchestrator | qa-002 verifies all requested themes |
| QA-021 | reports/qa-002.md | 1.2, settled shared-search baseline | warning | resolved | verified | orchestrator | qa-004 full replay and visual assertions passed |
| ANALYSIS-021 | reports/analysis-002.md, reports/qa-003.md | 3.1, roadmap test-retargeting rule | warning | resolved | verified | orchestrator | qa-005 and analysis-003 verify restored assertions |
| QA-041 | reports/qa-003.md | 3.1 | warning | canonical ANALYSIS-021 resolved | duplicate | orchestrator | qa-005 verifies duplicate coverage |

## Finding details and history

No open findings. Resolved histories are in `findings-archive.md`.

## Completion assessment

- Current QA / analysis reports: `qa-001.md` and `analysis-001.md` passed the History state milestone, with matching 12-file identities.
- Required acceptance: baseline, implementation, milestone reviews and final validation remain.
- Findings: ORCH-001, QA-021 and ANALYSIS-021 verified; QA-041 is a verified duplicate. No open blockers.
- Nonblocking follow-ups: preserve the roadmap's existing deferred work.
- Evidence gaps / provider restrictions: none established.
- History checkpoint: `36504c877e7e75cffc4959695e3388a6fc42a8ba` on `change/extract-dashboard-history-view`; reviewed implementation and stable change artifacts only. Baseline capture evidence remains outside this commit pending ORCH-001.
- OpenSpec task reconciliation: 2.1-2.8 verified by DEV-001 and both independent milestone reports; baseline and later work remain pending.
