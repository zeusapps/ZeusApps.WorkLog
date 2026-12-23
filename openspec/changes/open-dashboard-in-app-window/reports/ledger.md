Ledger format: 1

# Ledger: open-dashboard-in-app-window

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23 22:15
- Stage: 2. Build of group 1, the trial (Build 1 running)
- Target: none yet; base commit `582dbbf` of `main`
- Waiting for the user: nothing now; after Build 1, the answer whether QA may open the real window for the trial
- Next: check the handoff of Build 1, ask the user about the visible checks, then assign the trial checks of 1.1 and 1.2 to QA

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / role default (sonnet) | none | Group 1: developer part of task 1.1 | `582dbbf` | 2026-12-23 22:15 | | running | handoff in History | none |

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

### 2026-12-23 22:10 · Plan revised

- Spec: "Local dashboard lifecycle" keeps its header and its six existing scenarios, with a description cut to the command, its serving and its limits. Its launch rules moved to the new requirements "Dashboard launch modes" and "Repeat dashboard launch". OpenSpec does not let a modified requirement drop a scenario, so the existing scenarios stay under the old header.
- Proposal: the line on the modified capability names the split.
- Tasks: the review plan follows the profile, task 3.5 (milestone review) is removed, real-window checks go to QA, task 1.3 is the PM's, and task 4.2 lists the packaged window check under "Visible checks" in the profile. 18 tasks remain.
- `openspec validate --strict` passes. `brief.md` is written.

### 2026-12-23 22:15 · Gate A and task 1.3

- The user approved the plan by asking to apply the change.
- Task 1.3: the PM rewrote step 7 of the roadmap to the application-window plan. Every relative link of the file resolves.
- Build 1 assigned: the developer part of task 1.1 (pinned window library, minimal internal app mode, a real package, the packaged smoke run for `serve`). The developer opens no window.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: none recorded yet
- Commit: not yet committed, and its CI run: not run
- OpenSpec tasks: 1 of 18 done (1.3)
