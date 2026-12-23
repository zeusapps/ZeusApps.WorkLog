Ledger format: 1

# Ledger: adopt-crew

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23 21:30
- Stage: 2. Build; stopped at task 2.2, the user's decisions on the comparison
- Target: baseline `734c9dc`, tagged `pre-crew`; no file outside the change folder has changed
- Waiting for the user: a decision on each of the 28 rows of `comparison.md` and on the proposed settings; and what to do with the commit `b4f3486`
- Next: group 3, the profile and the entry points, after the decisions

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: task 1.2 | `734c9dc` | 2026-12-23 21:23 | 2026-12-23 21:24 | handed off | `before-crew/` | none |
| Analysis 1 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6 | none | Group 2: task 2.1, the comparison | `734c9dc` | 2026-12-23 21:23 | 2026-12-23 21:29 | handed off: 28 rows | `comparison.md` | CMP-001-060 |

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

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not yet checked
- Findings: none yet
- Gaps not verified: not yet known
- Commit: not yet committed
- OpenSpec tasks: 3 of 9
