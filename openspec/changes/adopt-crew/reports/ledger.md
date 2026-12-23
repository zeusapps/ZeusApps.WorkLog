Ledger format: 1

# Ledger: adopt-crew

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23 21:35
- Stage: 2. Build; Build 2 (groups 3 and 4) is running
- Target: baseline `734c9dc`, tagged `pre-crew`
- Waiting for the user: nothing
- Next: the final review by QA and the code analyzer

## Current orchestrator

- Client / version: Claude Code 2.1.357
- Session identity: not available to the session; it runs from the Crew repository
- Since (UTC): 2026-12-23 21:23
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Move WorkLog to Crew | The planning files, committed as `0fc846e` |
| 2026-12-23 21:22 | Gate A: plan approved, with the tag `pre-crew`, the safety net and the comparison | Groups 1 and 2 on the change branch. No file outside the change folder changes before the decisions on the comparison. No push |
| 2026-12-23 21:34 | All 28 rows of the comparison and the proposed settings are accepted as the report recommends. `.github/workflows/validate.yml` joins this change, so that `Validate` runs on every pushed branch (CMP-011) | Groups 3 and 4 may start. The plan holds the decisions in design decision 6 |
| 2026-12-23 21:34 | No answer on the commit `b4f3486` | It stays on the change branch, untouched. It reaches `main` with the merge |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: task 1.2 | `734c9dc` | 2026-12-23 21:23 | 2026-12-23 21:24 | handed off | `before-crew/` | none |
| Analysis 1 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6 | none | Group 2: task 2.1, the comparison | `734c9dc` | 2026-12-23 21:23 | 2026-12-23 21:29 | handed off: 28 rows | `comparison.md` | CMP-001-060 |
| Build 2 | developer | Claude Code 2.1.357 / role default | none | Groups 3 and 4: tasks 3.1 to 3.3, 4.1 to 4.3 | `734c9dc` | 2026-12-23 21:35 | | running | hand-back in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No review has run yet. The rows of the comparison are decisions for the user, not findings.

## History

### 2026-12-23 21:23 · Gate A, the tag and the first runs

- The user approved the plan. The PM tagged `734c9dc` as `pre-crew`, a local tag.
- Build 1 and Analysis 1 run at the same time. Each writes only its own folder or file in the change folder, and neither needs the other's result.

### 2026-12-23 21:30 · Build 1 and Analysis 1 returned

- Build 1: 20 files copied to `before-crew/`, and a manifest of 57 rows. The PM compared three copies with Git and with the manifest: the hashes are equal.
- Analysis 1: 28 rows. In Crew 5, WorkLog rule 16, proposal for Crew 2, drop 5. The report also proposes the settings, an add-on text, the command text and a draft for "Scope of robustness".
- CMP-007: the local `scripts/review-identity.ps1` is the same Git blob as the kit's. The design's Context table says "differs"; only the line ends of the working copy differ.
- CMP-011: the CI check `Validate` does not run on a pushed change branch. The fix is in `.github/`, outside this change's permitted paths. The user decides.
- A commit that this change did not make is on the change branch: `b4f3486`, a change of `docs/handoffs/2026-12-23-dashboard-app-window.md`, made at 21:23 after the plan commit. The PM did not touch it and asks the user.

### 2026-12-23 21:35 · The user's decisions, and Build 2

- The user accepted every row and every setting. The PM changed the proposal, the design, the tasks and the brief to match: a new design decision 6, a new task 4.3 for the CI trigger, and the corrected Context row for `scripts/review-identity.ps1`.
- Groups 3 and 4 are one developer assignment: both are short, and group 4 needs the result of group 3.
- A session of the old workflow is open in this checkout. It asked questions only, as far as the PM knows.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not yet checked
- Findings: none yet
- Gaps not verified: not yet known
- Commit: not yet committed
- OpenSpec tasks: 4 of 10
