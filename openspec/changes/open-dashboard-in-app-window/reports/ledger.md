Ledger format: 1

# Ledger: open-dashboard-in-app-window

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23 22:30
- Stage: 3. Review of the trial of group 1, second window run (QA 2 running)
- Target: baseline `582dbbf`, identity `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f`
- Waiting for the user: the route for design decision 2 (QA-001). The user wants the window run first, and asked whether a plain shortcut could replace the `worklog dashboard` command; the PM answers that after QA 2
- Next: triage QA 2, answer the shortcut idea with the options for decision 2, then record the trial results in design.md and revise decisions 2 and 5 before group 2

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 2.4, design decision 2 | critical | Yes: the detached default launch is required behavior | awaiting-user-decision | unassigned | pending |
| QA-002 | [QA 1](qa-001.md) | 1.2, 3.1, design decision 5 | warning | Yes: outside links and blocked navigation are required behavior | reported | unassigned | pending |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: developer part of task 1.1 | `582dbbf` | 2026-12-23 22:15 | 2026-12-23 22:20 | handed off | handoff in History; logs in `artifacts/trial-window/` | none |
| QA 1 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Trial: QA part of tasks 1.1 and 1.2, with visible checks | `582dbbf` + `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f` | 2026-12-23 22:25 | 2026-12-23 22:28 | partial | [qa-001.md](qa-001.md); `evidence/qa-001-*` | QA-001-020 |
| QA 2 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Trial: the rest of task 1.2 (`window.open`, navigation), one visible run | `582dbbf` + `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f` | 2026-12-23 22:30 | | running | `qa-002.md` | QA-021-040 |

## Findings

Open 2 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 2.4, design decision 2 | critical | Yes: the detached default launch is required behavior | awaiting-user-decision | unassigned | pending |
| QA-002 | [QA 1](qa-001.md) | 1.2, 3.1, design decision 5 | warning | Yes: outside links and blocked navigation are required behavior | reported | unassigned | pending |

The trial review QA 1 ran. The final review has not run yet.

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

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: [qa-001.md](qa-001.md), a trial review of group 1 on identity `files=10 diff=588e72bad82c untracked=3/6b9174d72d9f`
- Acceptance: not started
- Findings: none
- Gaps not verified: none recorded yet
- Commit: not yet committed, and its CI run: not run
- OpenSpec tasks: 1 of 18 done (1.3)
