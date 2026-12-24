Ledger format: 1

# Ledger: open-dashboard-in-app-window

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24 13:40
- Stage: Closed
- Target: merged to `main` at `80a94c5`; the CI check `Validate` passed on that commit
- Waiting for the user: nothing for this change. The development build 0.5.9001 stays selected in the user's installation until the user asks for a rollback
- Next: roadmap step 8, the change `retarget-dashboard-view-tests`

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
| 2026-12-23 22:02 | The three drafted plan revisions are confirmed: split the long requirement, review plan per the profile, real-window checks run by QA | The PM applies them to the planning files |
| 2026-12-23 22:08 | Gate A: plan approved, by the request to apply the change | The build may start with group 1 |
| 2026-12-23 22:12 | QA may open the real window on the desktop for the trial of group 1 | The visible checks of tasks 1.1 and 1.2 may run once, after Build 1 |
| 2026-12-23 22:30 | QA may open the real window once more, for about 25 seconds, to observe outside links and navigation. The window run comes first; the route for decision 2 is not chosen yet | QA 2 may run its visible check once |
| 2026-12-23 22:30 | Idea from the user, not a decision: with a window, a plain shortcut might replace the `worklog dashboard` command | The PM weighs it with the options for decision 2 and answers; no plan change yet |
| 2026-12-23 22:31 | The plan for moving the dashboard tests to the parts they cover is approved, as a follow-up change that starts after this change is done. The user saw in that plan that the PM plans and builds it while the user is away, approves its plan in the user's place, changes no product code, and stops before the push | Roadmap step 8 is recorded. The change `retarget-dashboard-view-tests` starts after this change is merged; unattended work on it is allowed up to gate B |
| 2026-12-23 22:35 | The shortcut route is chosen for design decision 2: the Start menu shortcut is the main entry, `worklog dashboard` holds the window with no detached launch, and QA may open the real window once more to try a shortcut that starts the launcher with no console, in a disposable folder | QA 3 may run its visible check once. The PM then revises the plan; QA-001 is resolved by the plan revision |
| 2026-12-23 22:42 | The plan revision for the shortcut route is confirmed, including the Start menu entry that relies on the undocumented `conhost.exe --headless` option | The PM writes the revision; group 2 may start |
| 2026-12-24 08:40 | A start from the Start menu entry without the web view runtime shows a clear message and stops; no hidden server and no browser | The PM revises the spec, design, proposal and tasks (new task 2.7) and assigns it to the developer |
| 2026-12-24 09:58 | Three answers in one: QA may open the real window on the desktop for the final review, including a ticket link in the default browser, one clipboard write and a step with the browser closed; the PM may add the design notes and the sentence on the second launch operation to the plan; the fix of ANALYSIS-001 is kept although a registered program that fails to start is no longer reported | QA 5 may run its visible checks once on the current target. The PM revises the planning files. ANALYSIS-001 keeps its fix |
| 2026-12-24 10:33 | The user wants to try a development build, and confirms the narrower scenario "Unsupported address" (links only) | The PM narrows the scenario and starts the skill `install-dev-build`, asking before each operation. QA-081 is resolved by the plan revision |
| 2026-12-24 10:35 | The user authorizes the switch of the installation to the development build 0.5.9001 | The PM ran the switch through the skill `install-dev-build`. Previous selection 0.5.0 is recorded for rollback |
| 2026-12-24 10:50 | After the trial of the development build the user reports: "looks good". The user named no problem and no skipped step | The PM records the trial as passed and checks tasks 3.2 and 4.5. This is not an approval of push or merge |
| 2026-12-24 13:20 | Gate B: the user approves push and merge ("yes, go ahead"), after the PM listed push of the branch and of `main` with its 8 earlier commits, merge after the CI check, archive, follow-up list and roadmap. The user gave no word on a rollback | The PM pushes, merges, archives and closes. The installation is left as it is, on the development build, as the PM recommended |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: developer part of task 1.1 | `582dbbf` | 2026-12-23 22:15 | 2026-12-23 22:20 | handed off | handoff in History; logs in `artifacts/trial-window/` | none |
| QA 1 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Trial: QA part of tasks 1.1 and 1.2, with visible checks | `582dbbf` + `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f` | 2026-12-23 22:25 | 2026-12-23 22:28 | partial | [qa-001.md](qa-001.md); `evidence/qa-001-*` | QA-001-020 |
| QA 2 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Trial: the rest of task 1.2 (`window.open`, navigation), one visible run | `582dbbf` + `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f` | 2026-12-23 22:30 | 2026-12-23 22:33 | handed off | [qa-002.md](qa-002.md); `evidence/qa-002-*` | QA-021-040 |
| QA 3 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Trial: a shortcut that starts the launcher with no console, one visible run | `582dbbf` + `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f` | 2026-12-23 22:35 | 2026-12-23 22:38 | handed off | [qa-003.md](qa-003.md); `evidence/qa-003-*` | QA-041-060 |
| Build 2 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 2: tasks 2.1-2.6 | `582dbbf` + `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f` | 2026-12-23 22:42 | 2026-12-23 22:50 | handed off | handoff in History; logs in `artifacts/trial-window/` | none |
| Build 3 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 3: tasks 3.1-3.4, fix for QA-002 | `582dbbf` + `files=21 diff=5a3da928102b untracked=10/f7a3929f55e6` | 2026-12-23 22:50 | 2026-12-23 23:04 | handed off | handoff in History; logs in `artifacts/trial-window/` | none |
| Build 4 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 4: tasks 4.1 and 4.2, and the window's application ID | `582dbbf` + `files=41 diff=bf4cb6d021fc untracked=24/610f43771e1e` | 2026-12-23 23:04 | 2026-12-23 23:24 | partial | handoff in History; logs `artifacts/trial-window/b4-*` | none |
| Build 5 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Task 2.7 and a README link to the notices | `582dbbf` + `files=52 diff=cbc2cce2c1b6 untracked=30/ab8bc954920c` | 2026-12-24 08:42 | 2026-12-24 08:44 | handed off | handoff in History; logs `artifacts/trial-window/b5-*` | none |
| QA 4 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Final review, the part with no window: all tasks and scenarios, full validation of task 4.3 | `582dbbf` + `files=52 diff=3d777bdaa7d4 untracked=30/17ae4693f859` | 2026-12-24 08:44 | 2026-12-24 09:26 | handed off | [qa-004.md](qa-004.md); `evidence/qa-004-*` | QA-061-080 |
| Analysis 1 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6, high | none | Final review of the whole change, with the `steady-state` add-on | `582dbbf` + `files=52 diff=3d777bdaa7d4 untracked=30/17ae4693f859` | 2026-12-24 08:44 | 2026-12-24 09:05 | handed off | [analysis-001.md](analysis-001.md); `evidence/analysis-001-*` | ANALYSIS-001-020 |
| Build 6 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Fix round 1: ANALYSIS-001, 003, 005, 006, 007, 008, 009; QA-061, 062, 064 | `582dbbf` + `files=52 diff=3d777bdaa7d4 untracked=30/17ae4693f859` | 2026-12-24 09:26 | 2026-12-24 09:39 | handed off | handoff in History; logs in `artifacts/build6/` |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, high | none | Recheck of the fixes of round 1 and of the new `ShellOpener` | `582dbbf` + `files=54 diff=162ee9b7d664 untracked=30/0315a65173ab` | 2026-12-24 09:39 | 2026-12-24 09:45 | handed off | [analysis-002.md](analysis-002.md); `evidence/analysis-002-*` | ANALYSIS-021-040 |
| Build 7 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Fix round 1 for ANALYSIS-021 and ANALYSIS-023; the security sentence of ANALYSIS-022 | `582dbbf` + `files=54 diff=162ee9b7d664 untracked=30/0315a65173ab` | 2026-12-24 09:45 | 2026-12-24 09:51 | handed off | handoff in History; logs in `artifacts/build7/` |
| Analysis 3 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6, high | none | Recheck of ANALYSIS-021 and ANALYSIS-023 | `582dbbf` + `files=54 diff=2becd8c1239e untracked=30/4d211c8834c4` | 2026-12-24 09:51 | 2026-12-24 09:52 | handed off | [analysis-003.md](analysis-003.md); `evidence/analysis-003-*` | ANALYSIS-041-060 |
| Build 8 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Fix round 1 for ANALYSIS-041, a test | `582dbbf` + `files=54 diff=2becd8c1239e untracked=30/4d211c8834c4` | 2026-12-24 09:52 | 2026-12-24 09:55 | handed off | handoff in History; logs in `artifacts/build8/` | none | none | none |
| QA 5 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Final review, second part: recheck of QA-061, 062, 064, ANALYSIS-022, ANALYSIS-041 and QA-002; the visible checks of tasks 2.1, 2.7, 3.1, 3.2, 3.3, 4.2; ANALYSIS-001 with a real browser, ANALYSIS-002, QA-063 | `582dbbf` + `files=54 diff=2becd8c1239e untracked=30/070b9ab6494b` | 2026-12-24 09:58 | 2026-12-24 10:14 | handed off | [qa-005.md](qa-005.md); `evidence/qa-005-*` | QA-081-100 |
| Build 9 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Fix round 1 for QA-063 | `582dbbf` + `files=54 diff=2becd8c1239e untracked=30/070b9ab6494b` | 2026-12-24 10:14 | 2026-12-24 10:18 | handed off | handoff in History; logs in `artifacts/build9/` |
| QA 6 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Recheck of QA-063, no window | `582dbbf` + `files=54 diff=2becd8c1239e untracked=30/202053a928f0` | 2026-12-24 10:18 | 2026-12-24 10:20 | handed off | [qa-006.md](qa-006.md); `evidence/qa-006-checks.log` | QA-101-120 |
| QA 7 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Task 4.3: the full validation on the final tree, no window | `582dbbf` + `files=54 diff=2becd8c1239e untracked=30/202053a928f0` | 2026-12-24 10:20 | 2026-12-24 10:31 | handed off | [qa-007.md](qa-007.md); `evidence/qa-007-*` | QA-121-140 | none |

## Findings

Open 0 · deferred 1 · verified 17 · dismissed 3 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-081 | [QA 5](qa-005.md) | 3.1, scenario "Unsupported address" | suggestion | No | verified: the scenario now covers links with other schemes only | PM | plan revision of 2026-12-24 10:33, confirmed by the user |
| ANALYSIS-041 | [Analysis 3](analysis-003.md) | 3.1, test of ANALYSIS-021 | suggestion | No | verified | Build 8 | [QA 5](qa-005.md) |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 3.1; main spec `openspec-browser`, editor scenario | warning | Yes: an editor that is not installed is no longer reported | verified | Build 7 | [Analysis 3](analysis-003.md) |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 3.1; main spec `work-dashboard`, "Local data access boundary" | warning | Yes: the delta must modify the requirement | verified | PM, Build 7 | [QA 5](qa-005.md) |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 3.1, 2.3 | warning | Yes: a hung Explorer holds the request and the end of the program | verified | Build 7 | [Analysis 3](analysis-003.md) |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 3.1, "Navigation out of the application window" | critical | Yes: closing the window can end the user's browser | verified: the mechanism; a real browser waits for the window run | Build 6 | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 2.1, add-on `steady-state` | suggestion | No | dismissed: measured in the real window; a minimized window is hidden and sends no request | none | [QA 5](qa-005.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 4.2 | suggestion | No | verified | Build 6 | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 4.2 | suggestion | No | dismissed: the job protects the desktop when the check itself is stopped by force | none | PM decision, recorded in History |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 3.1, 2.3 | suggestion | No | verified | Build 6 | [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 2.3, 3.4 | suggestion | No | verified | Build 6 | [Analysis 2](analysis-002.md) |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 2.5 | suggestion | No | verified | Build 6 | [Analysis 2](analysis-002.md) |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 2.1, 3.3 | suggestion | No | verified | Build 6 | [Analysis 2](analysis-002.md) |
| ANALYSIS-009 | [Analysis 1](analysis-001.md) | 2.3, 3.1, 3.4 | suggestion | No | verified for the fake window; the three older installation fixtures are deferred | Build 6 | [Analysis 2](analysis-002.md) |
| QA-061 | [QA 4](qa-004.md) | 3.4, design "Migration Plan" | warning | Yes, until the limit is documented and the migration plan corrected | verified: the limit is documented and the migration plan corrected | Build 6, PM | [QA 5](qa-005.md) |
| QA-062 | [QA 4](qa-004.md) | "Start menu entry", 2.4 | suggestion | No | verified | Build 6 | [QA 5](qa-005.md) |
| QA-063 | [QA 4](qa-004.md), [QA 5](qa-005.md) | 2.2, "Placement restored" | warning (raised from suggestion: reproduced in the real window) | Yes: the maximized state is required behavior | verified by code and tests; the real window waits for the user's trial | Build 9 | [QA 6](qa-006.md) |
| QA-064 | [QA 4](qa-004.md) | 4.1 | suggestion | No | verified | Build 6 | [QA 5](qa-005.md) |
| QA-002 | [QA 1](qa-001.md), [QA 2](qa-002.md) | 1.2, 3.1, design decision 5 | warning | Yes: outside links and blocked navigation are required behavior | verified | Build 3 | [QA 5](qa-005.md) |
| QA-001 | [QA 1](qa-001.md) | 2.4, design decision 2 | critical | No longer: the user dropped the detached launch from the required behavior | dismissed | none | plan revision of 2026-12-23, recorded in History |

The final review ran: QA 4 and Analysis 1 to 3 without a window, QA 5 with the visible checks.

## History

### 2026-12-23 22:05 · Ledger created

- The change was planned before the project moved to Crew. `crew migrate` found no older ledger, so this ledger starts from the template.
- The change branch `open-dashboard-in-app-window` starts from `582dbbf` of `main`. The four planning files were committed on `main` before the move to Crew (`734c9dc`); later records go on the change branch.
- `openspec validate --strict` fails on one warning: the rewritten "Local dashboard lifecycle" requirement is longer than 500 characters.
- The planning files name a review plan (a light QA check of group 1, a milestone review of groups 2 and 3) that differs from the profile's `review` setting (`groups` empty, `final` QA and code analyzer, `fixRounds` 2). The profile wins; a revision of `tasks.md` is drafted.
- Several tasks verify behavior in a real window. The workflow lets only QA run checks that open a window, after the user agrees. A revision of `tasks.md` is drafted.

### 2026-12-23 22:10 · Plan revised

- Spec: "Local dashboard lifecycle" keeps its header and its six existing scenarios, with a description cut to the command, its serving and its limits. Its launch rules moved to the new requirements "Dashboard launch modes" and "Repeat dashboard launch". OpenSpec does not let a modified requirement drop a scenario, so the existing scenarios stay under the old header.
- Proposal: the line on the modified capability names the split.
- Tasks: the review plan follows the profile, task 3.5 (milestone review) is removed, real-window checks go to QA, task 1.3 is the PM's, and task 4.2 lists the packaged window check under "Visible checks" in the profile. 18 tasks remain.
- `openspec validate --strict` passes. `brief.md` is written.

### 2026-12-23 22:15 · Gate A and task 1.3

- The user approved the plan by asking to apply the change.
- Task 1.3: the PM rewrote step 7 of the roadmap to the application-window plan. Every relative link of the file resolves.
- Build 1 assigned: the developer part of task 1.1 (pinned window library, minimal internal app mode, a real package, the packaged smoke run for `serve`). The developer opens no window.

### 2026-12-23 22:25 · Build 1 handed off, QA 1 assigned

- Build 1: `Photino.NET [4.0.16]` builds into the single-file `worklog.exe`. The PM checked the handoff: the identity matches, `test.log` shows 502 of 502 passed, `build.log` shows no warnings, `smoke.log` shows the packaged smoke passed. The package file list is unchanged by the developer's comparison, and the payload grew by 562,591 bytes. The developer opened no window.
- Build 1, design finding on decision 2: the launcher puts the payload in a job that is killed when the launcher exits, with no breakaway (`src/WorkLog.Launcher/WindowsChildProcess.cs`, limit flag 0x2000; the PM read the source). A process that `worklog dashboard` starts therefore ends when the command returns. The detached launch of decision 2 does not work from an installation as designed. The launcher does not update itself. This needs the user's decision.
- Build 1, design finding on decision 5: Photino 4.0.16 exposes no new-window, navigation-starting or page-loaded event. Outside links need the `POST /api/open-external` fallback. Nothing cancels top-level navigation yet.
- Build 1, design findings on decision 4: the library's notifications must stay off, because they register the program in the real Start menu; `GrantBrowserPermissions = false` leaves WebView2's default prompt; the web view folder must always be set, and the native code copies its path into a 256-character buffer.
- Build 1 reported one test timeout in an earlier run on older binaries (`DashboardLiveCoordinatorTests`, a debounce test). It did not recur in two later runs, and its log was overwritten. Not verified.
- QA 1 assigned: the real-window checks of tasks 1.1 and 1.2. The user agreed to these visible checks. Evidence is logs; no capture of the user's screen.

### 2026-12-23 22:30 · QA 1 returned partial, triage

- QA 1, task 1.1: passed. The window showed the dashboard from the packaged single-file executable, no console window was left, and closing freed the port and the lock. The PM read the app log in the evidence: the token exchange and the first authorized request answered 200, and the window closed cleanly.
- QA 1, task 1.2: the clipboard write passed, with a simulated click. `window.open` and top-level navigation were not performed, because QA's script had a quoting error and the user had agreed to one window run. A second run of about 25 seconds needs the user's agreement.
- QA 1, safety defaults: passed. The real Start menu is unchanged, the web view folder is under the disposable data directory, and no token is in the app log or the arguments.
- QA-001: confirmed by measurement with a stand-in payload and by the source. It needs the user's decision on the route, so it is awaiting-user-decision.
- QA-002: a source observation only; the run-time behavior is not measured. It stays reported until the second window run shows what the window does. Decision 5 needs a revision either way.
- The PM ran the hygiene search over the report and the evidence: no connect address, secret, cookie or personal data.
- Task 1.1 and 1.2 stay unchecked until the second run and the record in design.md.

### 2026-12-23 22:33 · QA 2 handed off, triage

- QA 2: task 1.2 is fully observed. `window.open` opened a second window inside the application, and the default browser did not open. `location.assign` took the window away from the dashboard to the outside address. Both came from script with a simulated click; schemes other than `https` were not tried.
- QA-002: confirmed by live observation. It is not a defect of the trial code, which was never meant to handle links. It is the proof that decision 5 needs its fallback for outside links and a mechanism that blocks navigation away. The fix belongs to group 3 (task 3.1) after the revision of decision 5, so the finding stays open until then.
- The PM ran the hygiene search over the second report and its evidence: nothing found.
- The user approved the plan for moving the dashboard tests. The PM recorded it as step 8 of the roadmap.

### 2026-12-23 22:38 · QA 3 handed off, triage

- QA 3: a shortcut with the target `conhost.exe --headless` and the packaged launcher started the window with no console or terminal window at any moment, on Windows build 26300 with Windows Terminal as the default terminal. The dashboard loaded. After the close, all processes ended with code 0 and the port and the lock were freed. No findings.
- QA 3, limits: `--headless` is not documented by Microsoft; one Windows build and one terminal setting were tried; a click in the real Start menu, taskbar pinning and paths with spaces were not tried. A headless start shows no error text, so a failed start needs its own way to reach the user.
- QA-001 stays awaiting-user-decision until the plan revision for the shortcut route is confirmed and written.
- The PM ran the hygiene search over the third report and its evidence.

### 2026-12-23 22:42 · Plan revised to the shortcut route, Build 2 assigned

- The user confirmed the revision. Design: decision 2 is now a default launch that holds the window, with a message box for a failed start from the Start menu entry; decision 5 builds the open-external call and the interface's guard; decision 7 targets the headless console host; decision 4 names the library defaults that stay overridden; the trial results are recorded at the end.
- Spec: "Dashboard launch modes" says that the dashboard runs until the window is closed. "Start menu entry" says that no console or terminal window shows and that a failed start tells the user why, with a new scenario. The "Unsupported address" scenario is worded for links in dashboard content.
- Proposal, tasks and brief follow. Tasks 1.1 and 1.2 are checked: the trial has independent evidence in QA 1, QA 2 and QA 3, and its results are in design.md.
- `openspec validate --strict` passes.
- QA-001: dismissed. The finding was correct, and the user's decision removed the detached launch from the plan, so nothing is left to fix. No fix round was used.
- QA-002: assigned to group 3, task 3.1. QA rechecks it in the final review, in the real window.
- Build 2 assigned: tasks 2.1 to 2.6. The developer opens no window.

### 2026-12-23 22:50 · Build 2 handed off, Build 3 assigned

- Build 2: tasks 2.1 to 2.6 are implemented. The PM checked the handoff: the identity matches, `test.log` shows 530 of 530 passed and is newer than the last source edit, `build.log` shows no warnings, and only `PhotinoWindowHost.cs` names the window library. No window, message box or browser was opened, so the real window host has not run yet. The task checkboxes stay open until the final review gives independent evidence.
- Build 2, gap in design decision 6: with the runtime missing, a start from the Start menu entry leaves a foreground server under the headless console host, with no window to close and nothing visible. The developer built the design as written. This changes required behavior, so it waits for the user.
- Build 2, addition beyond the design: a repeat launch without `--no-open` waits up to 5 seconds for an instance that holds the lease but is still starting or stopping, so a double launch does not fail. The PM accepts it as part of decision 3; the design gets a line at the next revision.
- Build 2, other notes: the runtime check loads the loader by name, because a single file extracts it elsewhere; a repeat launch from the Start menu entry may lack the right to take the foreground (not verified, for the user's trial in 4.5); a window closed while minimized from maximized reopens not maximized; DevTools and the context menu are at the library defaults.
- `INSTALL.md` does not exist in the repository; the package builds it from `docs/installation.md`. The brief now says so.
- Build 3 assigned: tasks 3.1 to 3.4, with the fix for QA-002 in 3.1, and one stale sentence in `docs/architecture.md`.

### 2026-12-23 23:04 · Build 3 handed off, Build 4 assigned

- Build 3: tasks 3.1 to 3.4 are implemented. The PM checked the handoff: the identity matches, `test.log` shows 559 of 559 passed, `dashboard-test.log` shows 575 of 575 passed, `build.log` shows no warnings, no template or style file of the dashboard changed, and the user's real Start menu has no WorkLog entry. No window, message box or browser was opened.
- QA-002: the developer's fix routes the interface's outside links through `POST /api/open-external` and adds a guard on the document. The interface detects the window by the library's page bridge, so a browser tab on the same instance behaves as before. The finding is awaiting-verification; QA rechecks it in the real window, and must confirm that the detection is true there.
- Build 3, warning for every later run: an unzipped package counts as a versioned installation. A default launch from it writes a Start menu entry unless `WORKLOG_START_MENU_DIR` points to a disposable folder. Each assignment that starts the window names this.
- Build 3, fixed beyond the design: a launch from the Start menu entry has no launch directory, so that the entry's working folder is not added as a repository. The PM accepts it.
- Build 3, open point: the window has no application ID, so pinning it to the taskbar would probably pin the payload with no arguments. The PM adds the application ID on the window and the entry to Build 4, because the user's trial of task 4.5 includes pinning.
- Build 3, known limits for the design: the entry uses the default data directory and port; its icon lives in the data directory of the first launch; a start of the real entry from a path with spaces is not verified beyond the entry's fields; a non-JSON body to the open-external call gets the page fallback and opens nothing.
- Build 3 reported two test failures on cleanup in one earlier full run (occupied-port tests, a child process held the fixture folder); the tests were changed and four later runs passed.
- Build 4 assigned: tasks 4.1 and 4.2 and the application ID. The developer does not run the packaged window check; QA runs it in the final review.

### 2026-12-23 23:24 · Build 4 returned partial

- Build 4: tasks 4.1 and 4.2 and the application ID are built. The PM checked: the identity matches, the build log shows no warnings, the profile gained only the "Visible checks" heading, and the user's real Start menu has no WorkLog entry. The packaged window check has never run: it opens a real window, and QA runs it in the final review.
- Build 4 is partial because the full test suite is not steady. Of the ten saved runs, eight passed with 576 of 576 and two failed on `DashboardLiveCoordinatorTests.InjectedClockPromotesExactlyTheOneHundredTwentyNinthHintToOverflow` with a 10-second timeout. That test file is not changed by this change, and a test of the same class timed out once during Build 1 on binaries from before the change. The PM treats it as a problem that was there before, to be confirmed by QA and then moved to the follow-up list.
- Build 4 also reported one failure of the new test `OpenExternalTests.OnlyTheAuthorizedPageOfAWindowInstanceOpensAddresses` in a run whose log was overwritten. Not verified. QA watches for it in the final review.
- Build 4, 4.1: no notices file existed. The developer added `THIRD-PARTY-NOTICES.md`, embedded in the program and served by the dashboard. A README link to it is still missing.
- Build 4, application ID: set on the process and on the entry. Grouping and pinning in the taskbar are not verified without a real window.
- Design decisions 7 and 8 do not mention the application ID or the notices yet; they get a line at the next revision of the design.
### 2026-12-24 08:42 · Missing-runtime decision, plan revision, Build 5 assigned

- The user chose the message for a start from the Start menu entry without the web view runtime. The PM revised the planning files: the launch-modes requirement now speaks of a launch from a terminal, the Start menu entry requirement has a new scenario, design decision 6 has the entry's behavior, and task 2.7 is new. Strict validation passes.
- Correction: two finding rows had been copied into the Runs table by mistake. The PM removed them there; the Findings table is unchanged.
- Build 5 assigned: task 2.7 and a README link to the notices. No window, message box or browser is opened.
### 2026-12-24 08:44 · Build 5 handed off, final review started

- Build 5: task 2.7 and the README link to the notices are built. The PM checked: the identity matches, `b5-test.log` shows 577 of 577 passed in one run, `b5-build.log` shows no warnings. No window, message box or browser was opened.
- Build 5: the start from the entry without the runtime uses the failed-start path and exits with 1. It shows the message also when a dashboard already runs for the data directory, and does not open the browser on it. The PM accepts this: it follows design decision 6 as written.
- Build 5, not verified: the real message box, and a machine without the runtime. The notices link in the README does not resolve inside the package, which does not hold that file; the dashboard serves the notices.
- The package under `artifacts/trial-window/build4/` predates Build 5. QA packages again before any packaged check.
- Final review started without the visible checks, because the user has not yet allowed them. They run as a separate QA run on the same target after the user's word.
### 2026-12-24 09:26 · QA 4 and Analysis 1 triaged, Build 6 assigned

- Both reports cover the identity `files=52 diff=3d777bdaa7d4 untracked=30/17ae4693f859`, the same before and after each run. The PM searched the new reports and evidence for a cookie or a connect link and found none.
- QA 4: locked restore, Release build with no warnings, dashboard unit tests 575 of 575, package with the release's file list, the packaged checks with no window, the update fixtures and the mixed-version check passed. Browser suites: 60 of 61, then 61 of 61. `dotnet test`: four clean runs of five.
- Unsteady tests, none caused by this change by QA's and the analyzer's evidence: `InjectedClockPromotesExactlyTheOneHundredTwentyNinthHintToOverflow` (fails on baseline too; a race in the test), one failure of a `SlowOpenSpecSource` test, one failure of `c06-realtime.spec.ts:138`. They go to the follow-up list at acceptance. The `OpenExternalTests` failure did not recur in QA's runs or in the analyzer's 51 runs.
- ANALYSIS-001: fix. The developer tries a start of the address through the running Explorer and proves it with the analyzer's probe. If no route works, the PM asks the user.
- ANALYSIS-004: dismissed. The PM keeps the job in the window check, because it closes the window when the check is stopped by force.
- QA-061: the PM chooses the documented limit over an entry that works with older payloads. An entry without the option would start a hidden server on an old payload, which is worse than a start that does nothing. A rollback to the version before the window is rare.
- ANALYSIS-002 and QA-063 are source observations that only a real window can confirm. They join the window run.
- Design lines that wait for the user's confirmation: the migration plan says that after a rollback to a version without the window the entry does nothing (QA-061); outside addresses are started outside the launcher's job (ANALYSIS-001, after the route is proven); and the lines noted earlier: the 5-second wait of a repeat launch, the application ID, the notices, no launch directory from the entry, the known limits.
- Build 6 assigned: fix round 1. No window, message box or browser is opened.
### 2026-12-24 09:39 · Build 6 handed off, Analysis 2 started

- Build 6: the fixes of round 1 are built. The PM checked: the identity matches, `build-3.log` shows no warnings, `test-3.log` shows 566 of 566 (the count fell because the tests of the removed window-check rules are gone), the probe log shows the stand-in alive after the launcher exits with the new call and gone with the old one, and the user's real Start menu has no WorkLog entry. No window, message box or browser was opened.
- ANALYSIS-001: the new `ShellOpener` asks the running Explorer to start the address or file, and falls back to the direct call when that fails. Not verified: a real browser or editor through this route, whether the browser comes to the front, and a session with no Explorer.
- ANALYSIS-001, cost of the fix: when Explorer takes the request, WorkLog learns no result. A link that Windows cannot open then gives no error in the interface, and the editor button reports success. The PM asks the user whether to keep the fix with this cost.
- One test failed in the first of three runs: `DevInstallTests.RetireRefusesAPayloadWhoseExecutableIsRunningAndNeverStopsIt`, an access error on a running executable. Test and installer code are unchanged by this change. It joins the list of unsteady tests.
- Format check: passes on the new files. On existing files it reports line endings of the checkout and the one-line style of `DashboardHost.cs`; the PM accepts the file's style.
- Analysis 2 assigned: recheck of the fixed ANALYSIS findings. QA's recheck of QA-061, 062 and 064 goes with the window run.
### 2026-12-24 09:45 · Analysis 2 triaged, Build 7 assigned

- Analysis 2 covers the identity `files=54 diff=162ee9b7d664 untracked=30/0315a65173ab`, the same before and after. It verified ANALYSIS-001 (the mechanism, by its own probe), 003, 005, 006, 007, 008 and the fake-window part of 009.
- ANALYSIS-021: fix. Before the Explorer route, check that the scheme or file type has a program; with none, use the direct call, which reports the failure. This also narrows the cost of ANALYSIS-001 that the PM put to the user.
- ANALYSIS-023: fix. The Explorer call runs on a background thread with a wait of about 10 seconds and no direct call after it.
- ANALYSIS-022: the PM agrees. The delta gets the requirement "Local data access boundary" as modified, naming the second launch operation. The wording waits for the user. The developer adds the matching sentence to the security text of `docs/installation.md`.
- Build 7 assigned. No window, message box or browser is opened.
### 2026-12-24 09:51 · Build 7 handed off, Analysis 3 started

- Build 7: the fixes for ANALYSIS-021 and ANALYSIS-023 and the security sentence for ANALYSIS-022 are built. The PM checked: the identity matches, the build log shows no warnings, both test logs show 572 of 572, the probe run after formatting shows the stand-in alive with the new call, and the user's real Start menu has no WorkLog entry. No window, message box, browser or editor was opened.
- What stays unreported after the fix: a registered program that cannot start, and a document file with no program for the "system" editor preset. This is the remaining cost of ANALYSIS-001 that the user decides on.
- Not verified: a real browser or editor, the foreground, a session with no Explorer, the window check.
### 2026-12-24 09:52 · Analysis 3 triaged, Build 8 assigned

- Analysis 3 covers the identity `files=54 diff=2becd8c1239e untracked=30/4d211c8834c4`, the same before and after. It verified ANALYSIS-021 (by reading; no real shell call) and ANALYSIS-023 (by a probe with a call that never answers), and that the documentation sentence for ANALYSIS-022 matches the code. The spec text for ANALYSIS-022 is still open.
- ANALYSIS-041: fix. The test for a missing program must fail when the Explorer route is called. QA rechecks it in its next run.
### 2026-12-24 09:55 · Build 8 handed off; the review waits for the user

- Build 8: the test of ANALYSIS-041 now asserts that the Explorer route was not called, and the developer showed that it fails when the condition is broken. Only `ShellOpenerTests.cs` changed. The PM checked: the identity matches, the build log shows no warnings, `test-2.log` shows 572 of 572. The first run failed on `SlowOpenSpecSourceDoesNotBlockIndependentJournalRevision`, one of the known unsteady tests.
- Nothing is running. The rest of the review needs the real window and the user's word.
### 2026-12-24 09:58 · The user's answers, plan revision, QA 5 assigned

- The user allowed the window run, confirmed the plan texts and kept the fix of ANALYSIS-001 with its cost.
- Plan revision. Design: the wait of a repeat launch (decision 3), the Explorer route with its limits and cost (decision 5), the application ID, no launch directory and the known limits of the entry (decision 7), a new decision 8 for the notices (tests are now decision 9), and the corrected migration plan (QA-061). Proposal: one sentence on the split requirement.
- ANALYSIS-022: the validator rejects a requirement text over 500 characters, and "Local data access boundary" has about 1,900. The PM split it by topic with the wording kept: the modified requirement keeps its first three sentences and all ten scenarios; three added requirements take the launch rule (with the second operation and a new scenario), the content and outbound-data rules, and the live-connection rules, each with one new scenario. The user had confirmed one sentence; the PM tells the user about the split. Strict validation passes.
- QA 5 assigned on the package `artifacts/build7/final/`, whose product code equals the target; only a test file changed since.
### 2026-12-24 10:14 · QA 5 triaged, Build 9 assigned

- QA 5 covers the identity `files=54 diff=2becd8c1239e untracked=30/070b9ab6494b`, the same before and after. QA packaged again into `artifacts/qa-005/`, because a source file was newer than the earlier package. The PM searched the new evidence for a cookie or a connect link and found none.
- Passed in the real window: the packaged window check; start, authorization with no prompt, title, icon, close frees port and lock, repeat launch fronts the window, placement after resize and move; ticket and document links open the default browser and the window keeps its view, no second window; one copy with its confirmation; the Start menu entry written once into the disposable folder, with no console at any moment, started through a copy of the entry with a disposable data directory and port; the message box for a failed start. `dotnet test` 572 of 572, dashboard unit tests 575 of 575.
- Verified: QA-002, QA-061, QA-062, QA-064, ANALYSIS-022, ANALYSIS-041.
- ANALYSIS-002: dismissed. Minimized, the page is hidden and sends no request; it refreshes 0.3 seconds after the restore.
- QA-063: reproduced, raised to warning, fix assigned.
- QA-081: a script navigation (`location.assign`) replaces the page; links do not. Design decision 5 already says that only links are filtered. The PM proposes to narrow the scenario to links with other schemes and asks the user at gate B.
- Not run, and left for the user's own trial: the browser staying alive when no browser ran before the click (the user's browser was running, and QA did not close it); the real Start menu entry and pinning; copying a work item and a document link; a second screen. The missing-runtime message box cannot be produced on this machine.
- QA's script cleanup stopped three `bash.exe` processes. QA reports that their command lines held the text of QA's own script. The PM tells the user.
- Left on the user's desktop by QA: two browser tabs, and `WL-156` on the clipboard.
### 2026-12-24 10:18 · Build 9 handed off, QA 6 assigned

- Build 9: the placement tracker ignores observations of a minimized window and remembers the maximized state from the others; a window restored as maximized at start is told to the tracker directly. The PM checked: the identity matches, the build log shows no warnings, `test.log` shows 575 of 575, and the user's real Start menu has no WorkLog entry. No window was opened.
- Not verified: the order of the window's events at minimize, restore and start in a real window. The user allowed the window for the review target of QA 5, not for this one. QA 6 rechecks by code and tests; the reproduction in the real window goes into the user's own trial.
### 2026-12-24 10:20 · QA 6 triaged, QA 7 assigned

- QA 6: QA-063 is verified by code and tests on the identity `files=54 diff=2becd8c1239e untracked=30/202053a928f0`; `dotnet test` 575 of 575. No test covers the host wiring, so the real window decides; the steps are in the report and go into the user's trial.
- The browser suites, the update fixtures and the mixed-version check last ran on the target of QA 4, before the fix rounds. Task 4.3 asks for the final tree, so QA 7 runs the full validation again, with no window.
### 2026-12-24 10:31 · QA 7, acceptance

- QA 7 on the final identity `files=54 diff=2becd8c1239e untracked=30/202053a928f0`: task 4.3 passes. Restore, Release build with no warnings, `dotnet test` 575 of 575, dashboard unit tests 575 of 575, the package with the release's ten files, both browser suites 61 of 61 against the package, the update fixtures, the mixed-version check both ways, `--updates-only`, the `serve` probe. No findings.
- Acceptance. The PM looked at QA's screenshots of the window and the message box: they show only the WorkLog window with fixture data. Every scenario has evidence by a test, a packaged check or the window run of QA 5, except the three items below.
- Task boxes checked on this evidence: 2.1 to 2.7, 3.1, 3.3, 3.4, 4.1 to 4.4. Open: 3.2, because QA copied only a ticket ID in the real window and the task names a work item and a document link too; 4.5, the user's trial.
- Not verified, for the user's trial: the browser staying alive when no browser ran before the click (ANALYSIS-001 in a real browser); the maximized state after a close while minimized, in the real window (QA-063); the real Start menu entry and pinning; a second screen. The missing-runtime message box is covered by tests only.
- QA-081 stays open as a wording question for the user. It blocks nothing.
- The real window check last ran in QA 5, before Build 9, which changed only the placement code.
### 2026-12-24 10:35 · Development build installed for the user's trial

- Built from commit `ed436a9` with a clean tree: `0.5.9001 dev ed436a9`. Preflight passed and changed nothing. After the user's authorization the switch selected 0.5.9001 for new processes (generation 14); no process was stopped or restarted. Operation record: `artifacts/dev-builds/operations/5716be7d4d8643d2870a5a6e4af63f2d.json`.
- Rollback needs the user's authorization for that operation.

### 2026-12-24 10:50 · The user's trial

- The user tried the development build 0.5.9001 with the eight trial steps given at gate B (terminal launch, the real Start menu entry, repeat launch, pinning, a ticket link with the browser closed before, copy of a work item and a document link, placement, second screen) and answered "looks good".
- The user did not report on each step separately. The PM takes the answer as covering the steps and tells the user so.
- Task 4.5 is checked. Task 3.2 is checked: QA 5 saw the copy of a ticket ID in the real window, and the copy of a work item and a document link was a step of the user's trial.

### 2026-12-24 13:40 · Close

- Pushed the branch; the CI check `Validate` passed on `80a94c5` (run 51593721464). Fast-forwarded `main` to it and pushed `main`.
- Archived the change with its spec changes applied to `work-dashboard` (8 requirements added, 2 modified). `openspec validate --specs` passes; with `--strict` it reports only the long-requirement warnings that the main specs already had.
- Wrote `docs/follow-ups.md` with this change's section and marked roadmap step 7 done.

## Follow-ups
| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-009 (part) | The three older copies of the installation fixture move to `FakeInstallation` | `docs/follow-ups.md` |
| Tests | Four tests fail now and then, none caused by this change: `DashboardLiveCoordinatorTests.InjectedClockPromotesExactlyTheOneHundredTwentyNinthHintToOverflow` (a race in the test, see [Analysis 1](analysis-001.md)), `DashboardLiveCoordinatorTests.SlowOpenSpecSourceDoesNotBlockIndependentJournalRevision`, `DevInstallTests.RetireRefusesAPayloadWhoseExecutableIsRunningAndNeverStopsIt`, `c06-realtime.spec.ts:138` | `docs/follow-ups.md` |
| Entry | The failed-start message from the Start menu entry suggests `--port`, which the entry cannot take | `docs/follow-ups.md` |
| Limits | Known limitations noted by [Analysis 1](analysis-001.md): a repeat launch in the moment the window closes; placement not saved when the user logs off with the window open | `docs/follow-ups.md` |

## Completion

- Current reports: [qa-004.md](qa-004.md), [qa-005.md](qa-005.md), [qa-006.md](qa-006.md), [qa-007.md](qa-007.md), [analysis-001.md](analysis-001.md), [analysis-002.md](analysis-002.md), [analysis-003.md](analysis-003.md). QA 6 and QA 7 cover the final identity `files=54 diff=2becd8c1239e untracked=30/202053a928f0`; the earlier ones cover the targets before the fixes they asked for
- Acceptance: done by the PM on 2026-12-24 10:31 UTC; the user's trial passed on 2026-12-24 10:50 UTC
- Findings: 17 verified, 3 dismissed, 1 deferred part, none open
- Gaps not verified: see History, "QA 7, acceptance"
- Commit: the commit after this ledger entry on the branch `open-dashboard-in-app-window`, and its CI run: `Validate` passed on `80a94c5`, merged to `main` and pushed on 2026-12-24
- OpenSpec tasks: 19 of 19 done
