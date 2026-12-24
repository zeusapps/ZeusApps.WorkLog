Ledger format: 1

# Ledger: retarget-dashboard-view-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24 13:55
- Stage: 2 Build; Build 3 (groups 3 and 4: daily, board, reviews, live status) is running
- Target: baseline `81086ac`, identity after Build 2 `files=21 diff=ff163048fd5f untracked=8/2f3747e1582f`
- Waiting for the user: nothing. Unattended work, up to gate B
- Next: groups 5-7, the final review by QA and the code analyzer, acceptance, and the stop before the push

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
| 2026-12-24 13:48 | In the user's place: one test file per owner; a second file by topic only when the first passes about 600 lines with its setup. The developer's inventory proposed 34 target files, many with fewer than 8 tests. The other option: the 34 small files | Fewer, larger test files |
| 2026-12-24 13:48 | In the user's place: the board test that also checks that a phrase is absent keeps its full check and mounts the shell. The other option: mount only the Ongoing view and check less | No assertion is weakened |
| 2026-12-24 13:48 | In the user's place: a test title that names the wrong owner after the move (two reliability tests say "DashboardShell" and go to the search slice) is reworded, and the inventory records the old and the new title. The other option: keep every title | Titles stay true |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: tasks 1.1-1.3 | `81086ac` | 2026-12-24 13:35 | 2026-12-24 13:48 | handed off | `inventory.md`; handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Group 2: tasks 2.1, 2.2; duplicates D11, D12 | `81086ac` + `files=0`, inventory written | 2026-12-24 13:48 | 2026-12-24 13:55 | handed off | handoff in History | none |
| Build 3 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Groups 3 and 4: tasks 3.1, 4.1; duplicates D7-D10 | `81086ac` + `files=21 diff=ff163048fd5f untracked=8/2f3747e1582f` | 2026-12-24 13:55 |  | running | handoff in History | none |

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

### 2026-12-24 13:48 · Build 1 handed off, Build 2 assigned

- Build 1: `inventory.md` written. 237 root-level tests in 11 files (the plan said about 230): 225 move, 12 leave through the duplicate list (3 removed, 9 merged into the test that stays). No test is marked "cannot move", by reading the code, not by a trial move. The PM read the duplicate list, the list of test-only members and the gaps; `git status` showed only `inventory.md`.
- Baseline: 575 tests in 45 files; three runs passed in 39.0, 24.7 and 21.0 seconds wall time. The whole run is short already, so the gain in time from this change will be small; the gain is in where the tests live.
- Only one test-only member loses its user after the move: the getter `keyboard` of the shell. Ten gaps in coverage are listed in the inventory and are not filled here.
- Tasks 1.1-1.3 checked.
- Build 2 assigned with the three choices above.

### 2026-12-24 13:55 · Build 2 handed off, Build 3 assigned

- Build 2: six root files deleted, 35 tests moved, 2 merged (D11, D12), none removed; 573 tests in 45 files, three runs passed in 19.7, 19.9 and 19.5 seconds; the type check of the tests passed. Six mutation checks failed the moved tests as expected and the product code was restored.
- The PM ran the review identity and got the developer's value. The changed paths are test files, two new test helper files and one changed helper; no product file, no markup, no style, nothing in `dashboard/e2e`.
- Corrections to the inventory during the move: three link tests mount the Ongoing view and not the ticket list, to keep their board checks; no test uses the shell's `keyboard` getter any more.
- Tasks 2.1 and 2.2 checked. Build 3 takes groups 3 and 4 in one run, because no review runs between groups.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: open
- Findings: none yet
- Gaps not verified: none recorded yet
- Commit: not yet committed, and its CI run: not run
- OpenSpec tasks: 5 of 12 done
