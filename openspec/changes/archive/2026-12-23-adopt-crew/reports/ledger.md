Ledger format: 1

# Ledger: adopt-crew

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-23 21:52
- Stage: 6. Close
- Target: `head=f84eb2d baseline=734c9dc files=68 diff=948c833ba04e untracked=0/e3b0c44298fc`, accepted
- Waiting for the user: nothing
- Next: merge into `main` and archive, both local. No push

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
| 2026-12-23 | Gate B: do ANALYSIS-003 to 007 in this change. Then push the branch and the tag `pre-crew`, merge into `main`, push `main` and archive. Do not wait for the `Validate` run: the change holds agent files and no product code | Fix 2 and rechecks, then the closing steps. The merge does not wait for CI, for this change only |
| 2026-12-23 | No push. Merge into `main` only, so that the user's product work can go on under Crew | The branch, the tag `pre-crew` and `main` stay local. This replaces the push of the earlier decision. The archive stays approved |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Group 1: task 1.2 | `734c9dc` | 2026-12-23 21:23 | 2026-12-23 21:24 | handed off | `before-crew/` | none |
| Analysis 1 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6 | none | Group 2: task 2.1, the comparison | `734c9dc` | 2026-12-23 21:23 | 2026-12-23 21:29 | handed off: 28 rows | `comparison.md` | CMP-001-060 |
| Build 2 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Groups 3 and 4: tasks 3.1 to 3.3, 4.1 to 4.3 | `734c9dc` | 2026-12-23 21:35 | 2026-12-23 21:37 | partial: one criterion of 4.2 | hand-back in History | none |
| QA 1 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Final review, tasks 1.2 to 5.1 | `734c9dc` + `diff=013079675b71 untracked=11/c5a23413b177` | 2026-12-23 21:38 | 2026-12-23 21:40 | handed off: 1 finding | `qa-001.md` | QA-001-020 |
| Analysis 2 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6 | none | Final review, tasks 3.1 to 4.3 | `734c9dc` + `diff=013079675b71 untracked=11/c5a23413b177` | 2026-12-23 21:38 | 2026-12-23 21:42 | handed off: 7 findings | `analysis-001.md` | ANALYSIS-001-020 |
| Fix 1 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Fix round 1: ANALYSIS-001 (with QA-001), ANALYSIS-002 | `734c9dc` + `diff=013079675b71 untracked=11/c5a23413b177` | 2026-12-23 21:42 | 2026-12-23 21:44 | handed off | hand-back in History | none |
| QA 2 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Recheck of QA-001 (ANALYSIS-001) and regression | `734c9dc` + `untracked=11/46e02594b647` | 2026-12-23 21:44 | 2026-12-23 21:45 | handed off: 1 verified, 0 new | `qa-002.md` | QA-021-030 |
| Analysis 3 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6 | none | Recheck of ANALYSIS-001, ANALYSIS-002 and regression | `734c9dc` + `untracked=11/46e02594b647` | 2026-12-23 21:44 | 2026-12-23 21:45 | handed off: 2 verified, 0 new | `analysis-002.md` | ANALYSIS-021-030 |
| Fix 2 | developer | Claude Code 2.1.357 / claude-sonnet-5-6 | none | ANALYSIS-003 to ANALYSIS-007 | `734c9dc` + `untracked=11/46e02594b647` | 2026-12-23 21:48 | 2026-12-23 21:49 | handed off | hand-back in History | none |
| QA 3 | qa | Claude Code 2.1.357 / claude-sonnet-5-6 | none | Regression and hygiene after Fix 2 | `734c9dc` + `diff=948c833ba04e` | 2026-12-23 21:49 | 2026-12-23 21:51 | handed off: 0 findings | `qa-003.md` | QA-031-040 |
| Analysis 4 | code-analyzer | Claude Code 2.1.357 / claude-opus-5-6 | none | Recheck of ANALYSIS-003 to 007 and regression | `734c9dc` + `diff=948c833ba04e` | 2026-12-23 21:49 | 2026-12-23 21:51 | handed off: 5 verified, 0 new | `analysis-003.md` | ANALYSIS-031-040 |

## Findings

Open 0 · deferred 0 · verified 7 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 2](analysis-001.md) | 3.1; CMP-005 | warning | yes: the profile forbids the PM's approved push | verified | Fix 1 | [QA 2](qa-002.md), [Analysis 3](analysis-002.md) |
| ANALYSIS-002 | [Analysis 2](analysis-001.md) | 3.1; CMP-017 | warning | yes: a rule of the old workflow is lost with no decision | verified | Fix 1 | [Analysis 3](analysis-002.md) |
| ANALYSIS-003 | [Analysis 2](analysis-001.md) | 3.1; CMP-018 | suggestion | no | verified | Fix 2 | [Analysis 4](analysis-003.md) |
| ANALYSIS-004 | [Analysis 2](analysis-001.md) | 3.1; CMP-015 | suggestion | no | verified | Fix 2 | [Analysis 4](analysis-003.md) |
| ANALYSIS-005 | [Analysis 2](analysis-001.md) | 3.1 | suggestion | no | verified | Fix 2 | [Analysis 4](analysis-003.md) |
| ANALYSIS-006 | [Analysis 2](analysis-001.md) | 3.3 | suggestion | no | verified | Fix 2 | [Analysis 4](analysis-003.md) |
| ANALYSIS-007 | [Analysis 2](analysis-001.md) | 3.1; CMP-016 | suggestion | no | verified | Fix 2 | [Analysis 4](analysis-003.md) |
| QA-001 | [QA 1](qa-001.md) | 3.1; CMP-005 | warning | no: see ANALYSIS-001 | duplicate | none | n/a |

The rows of the comparison are decisions for the user, not findings.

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

### 2026-12-23 21:38 · Build 2 returned, reviews started

- Build 2 built tasks 3.1 to 3.3 and 4.1 to 4.3. `crew check` reports no problems. `openspec validate adopt-crew --strict` passes. The second dry run of `openspec update` lists no change. The update also added the `openspec` router skill in both skill folders.
- One criterion of task 4.2 is not met as written: `openspec update` added this repository to OpenSpec's own list of projects, `projects.json` in the OpenSpec folder under `%LOCALAPPDATA%`. The PM read the file: it already lists the other repositories that use OpenSpec 2 on this machine, so the entry is OpenSpec's normal record, not a skill. No skill was written in the home folder. The PM leaves the entry and names it at gate B.
- The PM read the diff of `AGENTS.md`, `README.md`, `openspec/config.yaml` and `validate.yml`, and `.claude/settings.json`: each holds only what its task asks for.
- No product test runs in the reviews: the change holds no product file. The `Validate` run on the pushed branch gives that evidence.

### 2026-12-23 21:42 · Triage of QA 1 and Analysis 2, fix round 1

- QA 1: nine of its ten checks pass in full. `crew check` reports no problems, and the strict validation passes. No hygiene hit.
- ANALYSIS-001 and QA-001 are the same defect: the item that binds the PM covers the whole Safety list, also the items on push, tags and review comments. The row that the user accepted, CMP-005, means the limits of the live installation. The fix narrows the item to them. The PM tells the user the new text at gate B.
- ANALYSIS-002: the old rule asked for the browser tests when dashboard behavior changes, also for a change of the host in `src/WorkLog/Dashboard`. The profile lost it. The fix puts it back in "Layout".
- ANALYSIS-003 to 007: deferred under the severity gate. The PM shows them to the user at gate B.

### 2026-12-23 21:44 · Fix 1 returned, rechecks started

- Fix 1 changed two items of `.agents/profile.md`. `crew check` reports no problems.
- ANALYSIS-002: the developer used other words than the finding proposed. Crew's developer runs the interface tests only for a path that "Layout" names as an interface, so the item now says that the host is part of the interface for a change that affects what the dashboard shows or does. For such a change the developer also runs the dashboard unit tests.

### 2026-12-23 21:45 · Rechecks passed, change accepted

- QA 2 verified QA-001. Analysis 3 verified ANALYSIS-001 and ANALYSIS-002. No regression and no new finding.
- Analysis 3 notes a limit of the new "Layout" item: it covers `src/WorkLog/Dashboard` only. A change in another folder that alters the dashboard gets the browser tests named in its assignment.
- Task 5.1: `crew check` gives "crew check: no problems." and `openspec validate adopt-crew --strict` gives "Change 'adopt-crew' is valid".
- The PM read the text written after QA 2 (this ledger and `tasks.md`) and repeated the hygiene search over it.

### 2026-12-23 · Gate B and Fix 2

- The user approved the closing steps and asked for the five suggestions first. The user decided that the merge does not wait for the `Validate` run. The push still starts a run, because `validate.yml` now runs on every branch. The PM records its result when it is known.

### 2026-12-23 21:49 · Fix 2 returned, rechecks started

- Fix 2 changed `.agents/profile.md` and `AGENTS.md`. `crew check` reports no problems.
- ANALYSIS-003: the developer made two choices. A change of packaging needs all four packaged checks. A change of the launcher, `Installation` or `Updates` also needs the package, because the smoke check needs the packaged program.
- The user changed the closing steps while Fix 2 ran: no push, a local merge only. User decisions has it.

### 2026-12-23 21:52 · Last rechecks passed, closing

- Analysis 4 verified ANALYSIS-003 to 007, with no regression and no new finding. QA 3 found no regression in Fix 2.
- QA 3 notes that the triggers of the packaged checks are now narrower than the text of CMP-018 that the user accepted. The user asked for ANALYSIS-003, and `Validate` still runs all four checks.
- QA 3 ended before `analysis-003.md` was written. The PM searched that report and `qa-003.md` for the hygiene patterns and read them: no hit.
- The closing steps are local: the merge into `main` and the archive. Nothing is pushed, as the user decided. The tag `pre-crew` stays local.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: [QA 3](qa-003.md) and [Analysis 4](analysis-003.md), for the target in Now; the earlier reports for the parts that did not change after them
- Acceptance: satisfied by reading and by `crew check`. Each accepted row of the comparison is in its place
- Findings: 8 in all: 7 verified, 1 duplicate
- Gaps not verified: a session that starts as the PM in Claude Code and in Codex, which the user checks after the merge; the `Validate` run on a pushed branch, which starts only at a push, and the user decided on no push for now; the product build and tests, which no run of this change started
- Commit: the commits on `change/adopt-crew` up to the one that holds this entry, merged into `main` locally. CI run: none, by the user's decision
- OpenSpec tasks: 10 of 10
