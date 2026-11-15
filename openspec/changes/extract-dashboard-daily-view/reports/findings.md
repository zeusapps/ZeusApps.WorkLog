# Findings: extract-dashboard-daily-view

Orchestrator-owned ledger. Reviewers write their assigned reports; developers write implementation. Preserve entries and dated history across rechecks, resumption, and archive.

## Current orchestrator

Advisory marker; resume and hand-off rules are in the [workflow](../../../../.agents/workflows/openspec-delegation.md#mixed-client-operation).

- Client / version: Claude Code 2.1.325
- Session identity: Claude Code apply session, 2026-11-15
- Since (UTC): 2026-11-15T15:44Z
- Previous owner: none

## Current state

- Review plan (user decision, 2026-11-15): same as steps 1 and 1b. The developer implements all task groups, then one final QA and code-analysis review. Local checkpoint commits on `change/extract-dashboard-daily-view` are allowed; no push.
- Baseline: `11f87d3` on `main`; change branch `change/extract-dashboard-daily-view`.
- DEV-1 returned 2026-11-15: all tasks implemented, uncommitted. It declared 8 deviations in `evidence/change-notes.md`. One spec assertion changed beyond retargeting (`app.links.spec.ts`, DEP-13 → UNK-7); QA is asked to judge it.
- Review target: `head=11f87d3 baseline=11f87d3 files=41 diff=0b7ab0d2c9fa untracked=23/03d85e3b0454`. It matched DEV-1's reported identity.
- QA-R1 returned 2026-11-15 ([qa-001](qa-001.md)):
  - All checks passed, including a clean rebuild and a pixel comparison against a baseline build.
  - `app.links.spec.ts` (DEP-13 → UNK-7) was judged a stronger test rather than masked behavior.
  - Two documentation suggestions: QA-201 (roadmap) and QA-202 (`design.md`).
  - Its after-identity differs only by its assigned `qa-001` files.
- AN-R1 returned 2026-11-15 ([analysis-001](analysis-001.md)). The client refused its report write, so the orchestrator saved the text with a header. It raised ANALYSIS-201 to 205, all suggestions, none blocking. It judged ANALYSIS-025, 101 (the documentation part), 102, 103(a) and 106 resolved.
- User decisions 2026-11-15: fold in the documentation and small code suggestions (QA-201, ANALYSIS-201 to 205), and the view lookup rule is ANALYSIS-202 option (a): call the store directly.
- QA-202 was fixed by the orchestrator in `design.md`, as revision notes on decisions 2, 4, 6 and 8.
- DEV-2 returned 2026-11-15. All checks passed. Target: `diff=f489d2458f44 untracked=35/53a24fdaae20`.
- AN-R2 returned 2026-11-15 ([analysis-002](analysis-002.md)). The client refused its report write again, so the orchestrator saved the text with a header. It verified QA-201, QA-202 and ANALYSIS-201 to 205, and raised ANALYSIS-206: a one-space indentation regression in the roadmap at line 69.
- DEV-3 fixed ANALYSIS-206 and set step 2 to done in the roadmap. [qa-002](qa-002.md) verified both, plus hygiene over everything written after qa-001. It raised no findings.
- Active assignments: none.
- Next step: none. The change is complete and committed on the change branch; archiving and merging wait for the user's request.
- Finding ID ranges for this change start at 201, so they stay distinct from step 1 and step 1b IDs, which this change references.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-2 | developer | Claude Code / role default (sonnet) | none: role default | QA-201, ANALYSIS-201 to 205 | `evidence/dev-2-*` | none | returned |
| DEV-1 | developer | Claude Code / role default (sonnet) | none: role default | 1.1–4.2 from `11f87d3` | `evidence/` | none | returned (claude-sonnet-5-5) |
| QA-R1 | qa | Claude Code / role default (sonnet) | none: role default | final target `diff=0b7ab0d2c9fa untracked=23/03d85e3b0454` | `reports/qa-001.md`, `evidence/qa-001-*`, `screenshots/qa-001-*` | QA-201 to QA-220 (201-202 used) | returned |
| AN-R2 | code-analyzer | Claude Code / role default (opus, high) | none: role default | recheck of `diff=f489d2458f44 untracked=35/53a24fdaae20` | `reports/analysis-002.md` | ANALYSIS-206 to ANALYSIS-210 (206 used) | returned (write refused; saved by orchestrator) |
| QA-R2 | qa | Claude Code / role default (sonnet) | none: role default | docs and hygiene, `diff=85497f462e0e untracked=35/53a24fdaae20` | `reports/qa-002.md` | QA-221 to QA-230 (unused) | returned |
| AN-R1 | code-analyzer | Claude Code / role default (opus, high) | none: role default | final target `diff=0b7ab0d2c9fa untracked=23/03d85e3b0454` | `reports/analysis-001.md`, `evidence/analysis-001-*` | ANALYSIS-201 to ANALYSIS-220 (201-205 used) | returned (write refused; saved by orchestrator) |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-201 | [qa-001](qa-001.md) | 4.2 (roadmap: the carried "two runs of daily-digest" was dropped, though both runs remain) | suggestion | no (severity gate) | verified | DEV-2 | [analysis-002](analysis-002.md) |
| QA-202 | [qa-001](qa-001.md) | `design.md` decisions 2 and 5 (still describe `dailyScope` as a computed and `dailyRouted(day)`) | suggestion | no (severity gate) | verified | orchestrator | [analysis-002](analysis-002.md) |
| ANALYSIS-201 | [analysis-001](analysis-001.md) | 3.2, D2/D8 (a second `APP_STORE_SELF` lookup) | suggestion | no (severity gate) | verified | DEV-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-202 | [analysis-001](analysis-001.md) | 3.4, D4 (the view lookup rule; `board` JSDoc) | suggestion | no (severity gate) | verified | DEV-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-203 | [analysis-001](analysis-001.md) | 3.3, roadmap decision 9 (shared-component styles stay global) | suggestion | no (severity gate) | verified | DEV-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-204 | [analysis-001](analysis-001.md) | 2.1, 3.3 (duplicate `openExternal`; copy-link fallback not carried) | suggestion | no (severity gate) | verified | DEV-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-205 | [analysis-001](analysis-001.md) | 4.2 (roadmap timer sentence, bullet indentation, scope-method rule) | suggestion | no (severity gate) | verified | DEV-2 | [analysis-002](analysis-002.md) |
| ANALYSIS-206 | [analysis-002](analysis-002.md) | 4.2 (roadmap decision 9: indentation regression at line 69) | suggestion | yes (it regresses an approved fix; one character) | verified | DEV-3 | [qa-002](qa-002.md) |

## Finding details and history

None.

## Completion assessment

- Current QA / analysis reports:
  - [qa-001](qa-001.md) and [analysis-001](analysis-001.md) cover the implementation (`diff=0b7ab0d2c9fa`).
  - [analysis-002](analysis-002.md) rechecked the DEV-2 fixes (`diff=f489d2458f44`).
  - [qa-002](qa-002.md) covers the final docs and hygiene (`diff=85497f462e0e untracked=35/53a24fdaae20`).
- Required acceptance: satisfied.
  - Unit tests, the build within budget, both Playwright suites unchanged, and a repeat c06 run all passed, for DEV-1, QA-R1 and DEV-2.
  - The pixel comparison against a baseline build passed (QA-R1).
  - The grep gates passed.
- Findings: 0 blocking. QA-201, QA-202 and ANALYSIS-201 to 206 are all verified.
- Nonblocking follow-ups, recorded in the roadmap's "Carried into step 3":
  - the reader's `copyFallback` (step 5);
  - optionally, a URL-only external-link variant for `followLink` (step 5).
- Evidence gaps / provider restrictions:
  - Both code-analyzer report writes were refused on Claude Code 2.1.325 ("Subagents should return findings as text, not write report files."); the orchestrator saved them with headers.
  - QA screenshots are dark theme only.
  - After DEV-2, a single Daily screenshot differed once and two reruns matched; the e2e DOM checks passed.
- Commit: see the checkpoint commit on `change/extract-dashboard-daily-view`; not pushed.
- OpenSpec task reconciliation: 10/10, verified by the reports above.
