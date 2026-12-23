Ledger format: 1

# Ledger: open-dashboard-in-app-window

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23 22:05
- Stage: 1. Plan; revisions to the planning files are drafted and wait for the user's confirmation
- Target: none yet; base commit `582dbbf` of `main`
- Waiting for the user: confirmation of the drafted plan revisions (split of the "Local dashboard lifecycle" requirement, review plan per the profile, real-window checks run by QA)
- Next: apply the confirmed revisions, pass `openspec validate --strict`, write `brief.md`, then gate A

## Current orchestrator

- Client / version: Claude Code 2.1.357
- Session identity: PM session started 2026-12-23
- Since (UTC): 2026-12-23 21:45
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 (before this ledger) | `worklog dashboard` opens the app window, not a browser tab; nothing is shared with ZeusApps.Git; Windows only. Recorded in `docs/handoffs/2026-12-23-dashboard-app-window.md` | The plan follows these decisions |
| 2026-12-23 21:55 | Continue with the plan of this change | The PM finishes stage 1 and stops at gate A |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run yet.

## History

### 2026-12-23 22:05 · Ledger created

- The change was planned before the project moved to Crew. `crew migrate` found no older ledger, so this ledger starts from the template.
- The change branch `open-dashboard-in-app-window` starts from `582dbbf` of `main`. The four planning files were committed on `main` before the move to Crew (`734c9dc`); later records go on the change branch.
- `openspec validate --strict` fails on one warning: the rewritten "Local dashboard lifecycle" requirement is longer than 500 characters.
- The planning files name a review plan (a light QA check of group 1, a milestone review of groups 2 and 3) that differs from the profile's `review` setting (`groups` empty, `final` QA and code analyzer, `fixRounds` 2). The profile wins; a revision of `tasks.md` is drafted.
- Several tasks verify behavior in a real window. The workflow lets only QA run checks that open a window, after the user agrees. A revision of `tasks.md` is drafted.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: none recorded yet
- Commit: not yet committed, and its CI run: not run
- OpenSpec tasks: 0 of 19 done
