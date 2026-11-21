# Findings: extract-dashboard-history-view

## Current orchestrator

- Client / version: Codex CLI 0.169.0
- Session identity: codex-history-20261121
- Since (UTC): 2026-11-21T12:14:08Z
- Previous owner: none

## Current state

- Apply authorized; 0/23 tasks verified complete.
- Baseline: `0376563`; implementation scope initially clean.
- Branch: `change/extract-dashboard-history-view`.
- DEV-001 returned a stable History state milestone (2.1-2.7); implementation is frozen for reviews.
- QA-REV-001 and ANALYSIS-REV-001 passed the History milestone on the same implementation identity.
- Active assignment: DEV-002, baseline/browser evidence (1.1-1.2) in isolated baseline checkout.
- Next: checkpoint the verified History state target and start Search; baseline theme correction proceeds independently.
- Search and view work follow only after the History checkpoint.
- Required acceptance remains pending; ORCH-001 blocks acceptance of the original baseline screenshots.
- User authorized autonomous documentation lookups and required validation without routine questions.
- Baseline unit suite passed (454 tests), production bundle 683.89 kB.
- Baseline locked restore and Release build passed using isolated SDK 10.0.114.
- Installed SDK 10.0.115 requires linker 10.0.15 against locked 10.0.14; isolated SDK preserves project locks/config.
- Baseline browser suites now running in the detached original-source checkout.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | developer | Codex / gpt-6-luna | none: role default | 1.1-2.7; baseline 0376563 | evidence/dev-001.md, evidence/baseline/ | none; return concerns for triage | returned |
| DEV-002 | developer | Codex / gpt-6-luna | none: role default | 1.1-1.2; isolated baseline 0376563 | evidence/dev-002.md, evidence/baseline-browser/, screenshots/baseline-* | none; return concerns for triage | assigned |
| QA-REV-001 | QA | Codex / gpt-6-luna | none: role default | 2.1-2.8; baseline 0376563, 12-file target | reports/qa-001.md, evidence/qa-001/ | QA-001 through QA-020 | returned; no findings |
| ANALYSIS-REV-001 | code-analyzer | Codex / gpt-6.1-sol | none: role default | 2.1-2.8; baseline 0376563, 12-file target | reports/analysis-001.md, evidence/analysis-001/ | ANALYSIS-001 through ANALYSIS-020 | returned; no findings |

Baseline capture ownership transferred from DEV-001 to DEV-002 before either wrote capture scripts or screenshots. DEV-001 retains existing baseline unit/build logs and current implementation sources. DEV-002 owns only the detached baseline checkout, its disposable outputs and the named baseline browser evidence. No shared implementation writes.

DEV-001 returned `evidence/dev-001.md`: 460 unit tests and production/Release builds passed. The current production/unit target identity excludes the still-running baseline capture evidence, which is not part of this History milestone implementation. Both reviewers receive the same full 12-file identity; final review will also include any delivered acceptance harness. Review reports and tracking artifacts are outside the implementation identity.

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORCH-001 | Orchestrator image inspection | 1.2, both-theme visual baseline | warning | yes: light evidence is dark | assigned | DEV-002 | corrected captures and independent check pending |

## Finding details and history

### ORCH-001: Light baseline screenshots were captured in dark theme

- Original default dark/light 600px screenshots both render dark with the theme control offering Light; original light evidence is invalid.
- DEV-002 assigned to assert the actual theme after startup/navigation and recapture all states/themes/widths under new baseline-v2 names.
- Preserve original images as invalid historical evidence; no product source change is required.
- Independent light QA verification of the corrected harness and both-theme evidence is required before accepting task 1.2.

## Completion assessment

- Current QA / analysis reports: `qa-001.md` and `analysis-001.md` passed the History state milestone, with matching 12-file identities.
- Required acceptance: baseline, implementation, milestone reviews and final validation remain.
- Findings: ORCH-001 baseline theme correction remains assigned independently of the verified History implementation.
- Nonblocking follow-ups: preserve the roadmap's existing deferred work.
- Evidence gaps / provider restrictions: none established.
- Commit: not yet committed.
- OpenSpec task reconciliation: 2.1-2.8 verified by DEV-001 and both independent milestone reports; baseline and later work remain pending.
