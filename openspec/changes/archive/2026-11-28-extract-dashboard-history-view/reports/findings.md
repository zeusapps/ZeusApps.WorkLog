# Findings: extract-dashboard-history-view

## Current orchestrator

- Client / version: Codex CLI 0.169.0
- Session identity: codex-history-archive-20261128
- Since (UTC): 2026-11-28T17:51:20Z
- Previous owner: codex-history-20261121; implementation finished

## Current state

- Archived on 2026-11-28 at `openspec/changes/archive/2026-11-28-extract-dashboard-history-view` after the user requested archival. No incomplete tasks, review markers or delta specs.
- Archive link housekeeping complete: DEV-009 updated the roadmap link; light QA-009 passed archive preservation, link correctness and content hygiene. Product acceptance remains unchanged.
- 23/23 tasks complete; both final reports accepted and all required evidence reconciled. Implementation completion commit: `f9ee1cc7929734e257266b930c32c21a0fa91ebe`.
- Branch `change/extract-dashboard-history-view`; implementation completion commit `f9ee1cc`.
- Frozen product accepted by QA-006 / analysis-004; all findings are resolved, including ORCH-002 and QA-101.
- Final validation: 471 dashboard units, 500 .NET tests, warning-free Release build, unchanged browser suites 61/61 and realtime repeat 10/10.
- Initial bundle 689.46 kB raw / 181.71 kB transfer, within unchanged budgets.
- Capture-only correction passed analysis-005 and QA-007 on matching identities; QA independently replayed 32 screenshots, with 15 exact pairs and one sparse raster difference.
- QA-007 records the initial fail-closed baseline Search race, one passing baseline repeat and first-try current success; all dimensions/content match.
- DEV-008 updated only roadmap step 3's status/link after acceptance. QA-008 and analysis-006 passed on the matching final target.
- Final product/helper/docs review target is the frozen 14-file identity in analysis-006; no product changes followed the full runtime checks.
- History milestone: QA-001 / analysis-001. Corrected Search: QA-005 / analysis-003. Prior capture fixes: QA-002 / QA-004.
- SDK 10.0.114 under ignored artifacts matches linker lock 10.0.14; system SDK 10.0.115 does not. No global installation changed.
- Builds, tests and Context7 are authorized. No provider restriction, user decision, installation, archive or publication is needed for completion.
## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | developer | Codex / gpt-6-luna | none: role default | 1.1-2.7; baseline 0376563 | evidence/dev-001.md, evidence/baseline/ | none; return concerns for triage | returned |
| DEV-002 | developer | Codex / gpt-6-luna | none: role default | 1.1-1.2; isolated baseline 0376563 | evidence/dev-002.md, evidence/baseline-browser/, screenshots/baseline-* | none; return concerns for triage | returned |
| QA-REV-001 | QA | Codex / gpt-6-luna | none: role default | 2.1-2.8; baseline 0376563, 12-file target | reports/qa-001.md, evidence/qa-001/ | QA-001 through QA-020 | returned; no findings |
| ANALYSIS-REV-001 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 2.1-2.8; baseline 0376563, 12-file target | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | returned; no findings |
| DEV-003 | developer | Codex / gpt-6-luna | none: role default | 3.1-3.4; baseline 36504c8 | evidence/dev-003.md | none; return concerns for triage | returned |
| QA-REV-002 | QA | Codex / gpt-6-luna | none: role default | 1.1-1.2; ORCH-001 corrected baseline harness | reports/qa-002.md, evidence/qa-002/, screenshots/qa-002-* | QA-021 through QA-040 | returned |
| QA-REV-003 | QA | Codex / gpt-6-luna | none: role default | 3.1-3.5; baseline 36504c8 | reports/qa-003.md, evidence/qa-003/ | QA-041 through QA-060 | returned |
| ANALYSIS-REV-002 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 3.1-3.5; baseline 36504c8 | reports/analysis-002.md, evidence/analysis-002/ | ANALYSIS-021 through ANALYSIS-040 | returned |
| DEV-004 | developer | Codex / gpt-6-luna | none: role default | ANALYSIS-021 / duplicate QA-041, Search coverage | evidence/dev-004.md | none | returned |
| DEV-005 | developer | Codex / gpt-6-luna | none: role default | QA-021, settled baseline search capture | evidence/dev-005.md, screenshots/baseline-v3-* | none | returned |
| QA-REV-004 | QA | Codex / gpt-6-luna | none: role default | QA-021 recheck (when stable) | reports/qa-004.md, evidence/qa-004/, screenshots/qa-004-* | QA-061 through QA-080 | returned |
| QA-REV-005 | QA | Codex / gpt-6-luna | none: role default | ANALYSIS-021 / QA-041 Search recheck | reports/qa-005.md, evidence/qa-005/ | QA-081 through QA-100 | returned |
| ANALYSIS-REV-003 | code-analyzer | Codex / gpt-6.1-sol | none: role default | ANALYSIS-021 Search recheck | reports/analysis-003.md, evidence/analysis-003/ | ANALYSIS-041 through ANALYSIS-060 | returned |
| DEV-006 | developer | Codex / gpt-6-luna | none: role default | 4.1-4.4, 5.1-5.3 (status finalization pending reviews) | evidence/dev-006.md, evidence/dev-006/, screenshots/dev-006/ | none | returned |
| QA-REV-006 | QA | Codex / gpt-6-luna | none: role default | group 4 milestone and final acceptance (stable handoff pending) | reports/qa-006.md, evidence/qa-006/, screenshots/qa-006-* | QA-101 through QA-120 | returned |
| ANALYSIS-REV-004 | code-analyzer | Codex / gpt-6.1-sol | none: role default | group 4 milestone and final acceptance (stable handoff pending) | reports/analysis-004.md, evidence/analysis-004/ | ANALYSIS-061 through ANALYSIS-080 | returned |
| DEV-007 | developer | Codex / gpt-6-luna | none: role default | QA-101 capture-only correction and matched matrix | evidence/dev-007.md, screenshots/dev-007/ | none | returned |
| QA-REV-007 | QA | Codex / gpt-6-luna | none: role default | QA-101 corrected capture/matched matrix recheck | reports/qa-007.md, evidence/qa-007/, screenshots/qa-007/ | QA-121 through QA-140 | returned; QA-101 verified |
| ANALYSIS-REV-005 | code-analyzer | Codex / gpt-6.1-sol | none: role default | capture-only delta and unchanged product mapping | reports/analysis-005.md, evidence/analysis-005/ | ANALYSIS-081 through ANALYSIS-100 | returned; no findings |
| DEV-008 | developer | Codex / gpt-6-luna | none: role default | 5.3 roadmap status/link after acceptance | docs/roadmaps/dashboard-modernization.md | none | returned |
| DEV-009 | developer | Codex / gpt-6-luna | none: role default | archive housekeeping; roadmap link | docs/roadmaps/dashboard-modernization.md | none | returned |
| QA-REV-009 | QA | Codex / gpt-6-luna | none: role default | archive housekeeping; docs-only links and hygiene | reports/qa-009.md | QA-161 through QA-180 | returned; no findings |
| QA-REV-008 | QA | Codex / gpt-6-luna | none: role default | 5.3-5.4 final documentation delta and coverage mapping | reports/qa-008.md, evidence/qa-008/ | QA-141 through QA-160 | returned; no findings |
| ANALYSIS-REV-006 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 5.3-5.4 final documentation delta and coverage mapping | reports/analysis-006.md, evidence/analysis-006/ | ANALYSIS-101 through ANALYSIS-120 | returned; no findings |

Baseline capture ownership transferred from DEV-001 to DEV-002 before either wrote capture scripts or screenshots. DEV-001 retains existing baseline unit/build logs and current implementation sources. DEV-002 owns only the detached baseline checkout, its disposable outputs and the named baseline browser evidence. No shared implementation writes.

DEV-001 returned `evidence/dev-001.md`: 460 unit tests and production/Release builds passed. The current production/unit target identity excludes the still-running baseline capture evidence, which is not part of this History milestone implementation. Both reviewers receive the same full 12-file identity; final review will also include any delivered acceptance harness. Review reports and tracking artifacts are outside the implementation identity.

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORCH-001 | Orchestrator image inspection, reports/qa-002.md | 1.2, both-theme visual baseline | warning | resolved | verified | orchestrator | qa-002 verifies all requested themes |
| QA-021 | reports/qa-002.md | 1.2, settled shared-search baseline | warning | resolved | verified | orchestrator | qa-004 full replay and visual assertions passed |
| ANALYSIS-021 | reports/analysis-002.md, reports/qa-003.md | 3.1, roadmap test-retargeting rule | warning | resolved | verified | orchestrator | qa-005 and analysis-003 verify restored assertions |
| QA-041 | reports/qa-003.md | 3.1 | warning | canonical ANALYSIS-021 resolved | duplicate | orchestrator | qa-005 verifies duplicate coverage |
| ORCH-002 | evidence/dev-006.md, reports/analysis-004.md, reports/qa-006.md | 4.3, unchanged History styling | warning | resolved | verified | orchestrator | source declarations and rendered controls verified |
| QA-101 | reports/qa-006.md | 1.2, 4.3, complete settled visual matrix | warning | resolved | verified | orchestrator | QA-007 independent matched replay; analysis-005 source review |

## Finding details and history

No open findings.

## Completion assessment

- Accepted ownership milestones: QA-001 / analysis-001 (History), QA-005 / analysis-003 (Search).
- Product accepted by QA-006 / analysis-004; capture correction and complete matched matrix accepted by QA-007 / analysis-005.
- Both current role reports accepted: QA-008 / analysis-006 on the exact final 14-file target; unchanged product/helper coverage explicitly mapped to QA-006/007 and analysis-004/005.
- Every finding is triaged and resolved; no blocking finding or unapproved scope deferral remains.
- Existing deferred roadmap work and separate shell-extraction question are preserved.
- No evidence gap or hard provider restriction remains. No installed build, real journal, user dashboard or client configuration was used.
- History checkpoint: `36504c877e7e75cffc4959695e3388a6fc42a8ba`.
- Search/baseline checkpoint: `f80a3b998d6a151fe7e2543d1c8f97265c865f9b`.
- Task reconciliation: 23/23 checked. Required baseline, runtime, visual, documentation and hygiene evidence is accepted and committed.
- Archive requested and performed on 2026-11-28; installation and publication were not requested.
- Archive housekeeping accepted by QA-009: all 229 baseline paths retained, unchanged files byte-identical, metadata preserved and three adjusted links resolve. Unchanged product and evidence retain their prior acceptance; no runtime rerun required.
- Implementation completion commit: `f9ee1cc7929734e257266b930c32c21a0fa91ebe`; this closing ledger record is a separate tracking-only commit.
- Staged patch checking identified whitespace on six copied SCSS blank lines and extra EOF blank lines in two reports. These are nonsemantic formatting notes, not content-hygiene or acceptance failures; reviewed implementation bytes were preserved.
