Ledger format: 1

# Ledger: retarget-dashboard-view-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24 13:35
- Stage: 2 Build; Build 1 (group 1, inventory and baseline) is about to start
- Target: baseline `81086ac`
- Waiting for the user: nothing. Unattended work, up to gate B
- Next: Build 1, then groups 2-7, the final review by QA and the code analyzer, acceptance, and the stop before the push

## Current orchestrator

- Client / version: Claude Code 2.1.357
- Session identity: PM session started 2026-12-23
- Since (UTC): 2026-12-24 13:35
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 22:31 | The user approves the plan for moving the dashboard tests to the parts they cover, to be done after the window change. The user allows the PM to plan and build `retarget-dashboard-view-tests` while the user is away and to approve its plan in the user's place. Limits: no product code change; a test that cannot move without one stays and goes on a list; the work stops before the push. Also decided in that plan: no `app.*.spec.ts` file stays; a moved test may set up its data in a simpler way; duplicates across all dashboard unit tests are merged or removed, each with the test that still covers it; the .NET tests and the browser suites are not part of it | Unattended work on `retarget-dashboard-view-tests`, up to gate B |
| 2026-12-24 13:35 | In the user's place: Gate A, plan approved. The other option: wait for the user | Build may start with group 1 |
| 2026-12-24 13:35 | In the user's place: an owner's test file that would grow beyond about 600 lines is split by topic as `<owner>.<topic>.spec.ts`. The other option: one file per owner, however long | The inventory names target files this way |
| 2026-12-24 13:35 | In the user's place: test-only members of product files that no test uses after the move are removed, as step 7 of the approved plan says, although the limit says no product code change. The other option: leave them and list them | Group 6 may remove them; nothing else in product files changes |
| 2026-12-24 13:35 | In the user's place: a gap in coverage that the inventory finds goes on a list and is not filled in this change. The other option: add the missing tests here | The change stays a move, with no new behavior tests |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: tasks 1.1-1.3 | `81086ac` | 2026-12-24 13:35 |  | running | `inventory.md`; handoff in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run yet.

## History

### 2026-12-24 13:35 · Ledger created, plan written, gate A

- The change starts from `main` at `81086ac`, after `open-dashboard-in-app-window` was merged and archived. The base commit has the profile.
- The plan follows the plan that the user approved on 2026-12-23. It validates with `openspec validate --strict`. It has no spec changes.
- The PM approved the plan in the user's place, as the user allowed.
- Build 1 assigned: the inventory, the duplicate list and the baseline. It writes only `inventory.md`.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: open
- Findings: none yet
- Gaps not verified: none recorded yet
- Commit: not yet committed, and its CI run: not run
- OpenSpec tasks: 0 of 12 done
