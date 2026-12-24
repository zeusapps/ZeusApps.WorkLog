Ledger format: 1

# Ledger: retarget-dashboard-view-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24 21:30
- Stage: 6 Close; gate B approved, push and CI next
- Target: baseline `81086ac`, reviewed identity `files=47 diff=78df6dd696ca untracked=22/a49842989665`, committed on the branch `retarget-dashboard-view-tests`
- Waiting for the user: nothing now. Not approved: archive
- Next: push the branch, wait for the `Validate` run, merge into `main`, then ask to archive; follow-up list and roadmap at the close

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session started 2026-12-24 21:20
- Since (UTC): 2026-12-24 21:30
- Previous owner: Claude Code 2.1.357, PM session started 2026-12-23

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
| 2026-12-24 21:30 | Gate B: the user keeps the choices made in their place, with no change, and approves the push of the branch and the merge into `main` after the `Validate` run passes | Push, CI and merge may go on; the archive is asked separately |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: tasks 1.1-1.3 | `81086ac` | 2026-12-24 13:35 | 2026-12-24 13:48 | handed off | `inventory.md`; handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Group 2: tasks 2.1, 2.2; duplicates D11, D12 | `81086ac` + `files=0`, inventory written | 2026-12-24 13:48 | 2026-12-24 13:55 | handed off | handoff in History | none |
| Build 3 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Groups 3 and 4: tasks 3.1, 4.1; duplicates D7-D10 | `81086ac` + `files=21 diff=ff163048fd5f untracked=8/2f3747e1582f` | 2026-12-24 13:55 | 2026-12-24 14:09 | handed off | handoff in History | none |
| Build 4 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Groups 5 and 6: tasks 5.1, 6.1-6.3; duplicates D1-D6 | `81086ac` + `files=36 diff=f62e57d76e7f untracked=16/28a092b167d1` | 2026-12-24 14:09 | 2026-12-24 14:21 | handed off | handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Final review: all tasks, the inventory against the result, task 7.1 | `81086ac` + `files=47 diff=4efc962962fd untracked=22/e5a068a7db0e` | 2026-12-24 14:21 | 2026-12-24 15:37 | handed off | [qa-001.md](qa-001.md); `evidence/qa-001-*` | QA-001-020 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, high | none | Final review of the whole change, with the `steady-state` add-on | `81086ac` + `files=47 diff=4efc962962fd untracked=22/e5a068a7db0e` | 2026-12-24 14:21 | 2026-12-24 15:37 | handed off | [analysis-001.md](analysis-001.md); `evidence/analysis-001-*` | ANALYSIS-001-020 |
| Build 5 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Fix round 1: QA-001, QA-002, QA-003, ANALYSIS-001-007 | `81086ac` + `files=47 diff=4efc962962fd untracked=22/e5a068a7db0e` | 2026-12-24 15:37 | 2026-12-24 16:24 | handed off | handoff in History | none |
| QA 2 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Recheck of QA-001, QA-002, QA-003; task 7.1 for what changed since QA 1; run time against the baseline | `81086ac` + `files=47 diff=78df6dd696ca untracked=22/a49842989665` | 2026-12-24 16:24 | 2026-12-24 17:59 | handed off | [qa-002.md](qa-002.md); `evidence/qa-002-*` | QA-021-040 |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, high | none | Recheck of ANALYSIS-001 to 007 | `81086ac` + `files=47 diff=78df6dd696ca untracked=22/a49842989665` | 2026-12-24 16:24 | 2026-12-24 17:59 | handed off | [analysis-002.md](analysis-002.md); `evidence/analysis-002-*` | ANALYSIS-021-040 |

## Findings

Open 0 · deferred 1 · verified 8 · dismissed 0 · duplicate 2

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001.md](qa-001.md) | design decision 3 | warning | yes: an empty check | verified | Build 5 | QA 2 |
| QA-002 | [qa-001.md](qa-001.md) | design decision 3; design risk on glue code | warning | yes: moved tests no longer fail when a shell or overlay method does nothing | verified | Build 5 | QA 2 |
| QA-003 | [qa-001.md](qa-001.md) | 6.3 | suggestion | no | verified | Build 5 | QA 2 |
| ANALYSIS-001 | [analysis-001.md](analysis-001.md) | steady unit tests | warning | yes: tests fail by file order | verified | Build 5 | Analysis 2 |
| ANALYSIS-002 | [analysis-001.md](analysis-001.md) | design decision 3 | warning | yes: an empty check | verified | Build 5 | Analysis 2 |
| ANALYSIS-003 | [analysis-001.md](analysis-001.md) | design risk on glue code | warning | part of QA-002 | duplicate | Build 5 | QA 2 and Analysis 2, with QA-002 |
| ANALYSIS-004 | [analysis-001.md](analysis-001.md) | design decision 3 | warning | yes: a weakened check | verified | Build 5 | Analysis 2 |
| ANALYSIS-005 | [analysis-001.md](analysis-001.md) | design risk on glue code; inventory section 6 | warning | part of QA-002 | duplicate | Build 5 | QA 2 and Analysis 2, with QA-002 |
| ANALYSIS-006 | [analysis-001.md](analysis-001.md) | simplification | suggestion | no | verified | Build 5 | Analysis 2 |
| ANALYSIS-007 | [analysis-001.md](analysis-001.md) | simplification | suggestion | no | verified | Build 5 | Analysis 2 |
| ANALYSIS-008 | [analysis-001.md](analysis-001.md) | steady unit tests | suggestion | no | deferred | unassigned | pending |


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

### 2026-12-24 14:09 · Build 3 handed off, Build 4 assigned

- Build 3: `app.daily`, `app.board`, `app.reviews` and `app.live-status` deleted; 118 tests moved, 2 merged (D8, D10), 2 removed (D7, D9); 569 tests in 45 files, three runs passed in 19.4, 19.3 and 19.5 seconds; the type check passed. Six mutation checks failed moved tests as expected; product code restored.
- The PM ran the review identity and got the developer's value; only test files and test helper files changed. The largest new test file has 529 lines.
- Only `app.reliability.spec.ts` is left at the root (`app-window.spec.ts` tests the module `app-window.ts` and is not a root-level test).
- Tasks 3.1 and 4.1 checked. Build 4 takes groups 5 and 6 in one run.

### 2026-12-24 14:21 · Build 4 handed off, final review started

- Build 4: `app.reliability.spec.ts` deleted; 72 tests moved, 5 merged (D1, D2, D4, D5, D6), 1 removed (D3); 563 tests in 49 files; three runs passed in 16.6, 16.8 and 16.7 seconds (baseline 39.0, 24.7, 21.0); type check and production build passed. Six mutation checks failed moved tests as expected; product code restored.
- From 575 to 563: 225 moved, 9 merged, 3 removed, none that could not move. One title reworded.
- Task 6.1 removed nothing: the inventory was wrong about the shell's `keyboard`; it is the shell's key handler, not a test-only member. Every other listed member still has a test user. So no product file changes in this change.
- The PM ran the review identity and got the developer's value. Outside `openspec/`, the changed paths are test files, test helper files, `docs/architecture.md` and `docs/dashboard-validation.md`.
- Flags from the developer for the reviewers: two reader tests also attach the coordinator; one test replaces the shell destroy by `store.disposeSession()`; a helper in the daily-refresh tests repeats three steps of the shell and can drift; `dashboard-shell.spec.ts` has 598 lines.
- The roadmap's text on step 8 still describes the old files; the PM updates it at the close.
- Tasks 5.1 and 6.1-6.3 checked. QA 1 and Analysis 1 assigned on the same target.

### 2026-12-24 15:37 · QA 1 and Analysis 1 triaged, Build 5 assigned

- Both reports cover the same identity, before and after. Task 7.1 passed in QA 1: Release build with no warnings, .NET tests 575 of 575, unit tests 563 of 563 three times (23.1, 32.1, 19.6 seconds while the other review also ran), type check, both browser suites 61 of 61. Only tests and the two documents changed. No test is missing by name; D1-D12 hold in both reports.
- QA-002 blocks: moved tests call the store where the old tests called the component, so eight methods of the shell and the reader overlay can be emptied with all tests passing, while the old tests failed. ANALYSIS-003 and ANALYSIS-005 are parts of it and are linked as duplicates; both reports stay. QA's sweep did not reach the views and the ticket list (stopped for low memory); Build 5 repeats it for all components.
- QA-001, ANALYSIS-002 and ANALYSIS-004: checks that became empty or weaker. ANALYSIS-001: one moved test group leaves fake timers on, so results depend on the file order. All fixed in round 1, in test code only.
- ANALYSIS-006 and the small part of ANALYSIS-007 (one shared `journalReader`) are fixed now because they are cheap. The rest of ANALYSIS-007 (one live-connection fake for 16 hand-written copies) and ANALYSIS-008 (diff tests depend on 50 ms of real time, also at the baseline) go to the follow-up list, with the analyzer's two follow-up ideas.
- QA-003: the validation document names the detail drawer's test file.
- Task 7.1 is not checked yet: it is repeated on the tree after the fixes.

### 2026-12-24 16:24 · Build 5 handed off, recheck started

- Build 5 fixed QA-001, QA-002 (with ANALYSIS-003 and 005), QA-003 and ANALYSIS-001, 002, 004, 006 and the small part of 007, in test code and `docs/dashboard-validation.md` only. 563 tests in 49 files, three runs passed (27.7, 32.2, 29.3 seconds on a loaded machine; the tree before the fixes took 31.8 and 34.0 seconds in the same session); the type check passed.
- The developer's sweep: 83 methods of the shell, the views and the components that the old root tests reached, each emptied in a scratch copy. 78 failed a test at the baseline and all 78 fail a test now; 5 fail in neither and are on the inventory's gap list. The sweep does not cover arrow functions in class fields. One more loss was found and fixed (`isHidden` of the shell).
- `state/with-session.spec.ts` still leaves a `fetch` mock behind; this change did not touch that file. To the follow-up list.
- The PM ran the review identity and got the developer's value; no product file differs from the baseline.
- Correction: the count line of the Findings table said 9 open; 8 findings were assigned.
- QA 2 and Analysis 2 assigned on the same target.

### 2026-12-24 17:59 · Recheck passed, accepted, committed on the branch

- QA 2 and Analysis 2 cover the same identity, before and after; the PM ran the review identity and got the same value. No new finding in either report.
- QA 2: QA-001, QA-002 and QA-003 verified. QA finished the sweep: 40 methods of the views and the ticket list and 10 arrow functions emptied; nothing that failed a test at the baseline passes now. 13 methods and 4 arrow functions fail a unit test in neither tree: gaps older than this change, to the follow-up list. No test is missing against the baseline beyond the 12 duplicates and the reworded title; no product file differs from `81086ac`.
- Analysis 2: ANALYSIS-001, 002, 004, 006 and the assigned part of 007 verified; the parts ANALYSIS-003 and 005 of QA-002 verified. All 563 tests pass in one worker in 5 file orders. 496 faults in the reader, live-sync, review and time-refresh slices: none is caught only by an old test; 2 made an endless loop and gave no result.
- Task 7.1 checked. On the final tree QA 2 ran the Release build (no warnings), the unit tests three times (563 of 563) and the type check. The .NET tests (575 of 575) and both browser suites (61 of 61) passed in QA 1 and were not repeated: since then only test files of the dashboard unit tests and one document changed, and neither is an input of those runs.
- Run time, baseline and current tree in turn on a machine loaded by the other review: wall 52.7, 27.0, 23.6 seconds before and 25.4, 22.0, 19.7 seconds now; Vitest's own time 28.96, 14.38, 12.99 before and 11.13, 9.69, 8.67 now. The first baseline run was probably cold.
- Acceptance by the PM: the change has no user-visible result; the PM compared the committed paths with the intent (test files, test helpers, two documents, the change's records) and searched them for secrets and links with a connect fragment: none.
- Not verified: the arrow functions of the reader, the coordinator and the store were not swept; the faults of the smaller slices were not run.

### 2026-12-24 21:30 · Gate B approved

- A new PM session took the change over from the files; no run was active.
- The PM listed the five kinds of choices made in the user's place. The user kept them all and approved the push and the merge after a passing CI run.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-008 | Reader diff tests depend on 50 ms of real time and can fail on a busy machine; the same at the baseline | at close: `docs/follow-ups.md` |
| ANALYSIS-007 (part) | One shared live-connection fake in place of 16 hand-written copies in the tests | at close: `docs/follow-ups.md` |
| Analysis 1, ideas | A check on a static member that can never fail (`dashboard-shell.startup.spec.ts`, from the baseline); three nearly equal board setups in `dashboard-shell.spec.ts` | at close: `docs/follow-ups.md` |
| Build 5, note | `state/with-session.spec.ts` leaves a `fetch` mock behind for the next file; older than this change | at close: `docs/follow-ups.md` |
| QA 2, older gaps | Emptied with no unit test failing, in the baseline too: eight control handlers of the history view; `setScope`, `changeEditor`, `repositoryLabel`, `sourceShort`, `formatTime` of the Ongoing view; `applyTheme`, the link guard handler, `selectedRepoLabel`, `reviewTotal` | at close: `docs/follow-ups.md` |
| Inventory, section 6 | Gaps in coverage that the inventory lists and this change does not fill | at close: `docs/follow-ups.md` |

## Completion

- Current reports: [qa-002.md](qa-002.md), [analysis-002.md](analysis-002.md); the first round: [qa-001.md](qa-001.md), [analysis-001.md](analysis-001.md)
- Acceptance: accepted by the PM on 2026-12-24 17:59; waits for the user at gate B
- Findings: 8 verified, 2 duplicates of QA-002 verified with it, 1 deferred (ANALYSIS-008)
- Gaps not verified: arrow functions of the reader, the coordinator and the store not swept; faults of the smaller slices not run; the .NET tests and the browser suites ran on the tree before fix round 1, which changed none of their inputs
- Commit: on the branch `retarget-dashboard-view-tests`, not pushed; its CI run: not run
- OpenSpec tasks: 12 of 12 done
