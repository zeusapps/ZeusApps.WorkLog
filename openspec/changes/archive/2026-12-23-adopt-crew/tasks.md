# Tasks

Groups run in order. Group 2 ends at a user decision: no file outside the change folder changes before the user has decided every row of the comparison and the settings. QA and the code analyzer review the finished change.

## 1. Safety net

- [x] 1.1 (PM) Tag `734c9dc` as `pre-crew`. Verify: `git rev-parse --short pre-crew` gives `734c9dc`.
- [x] 1.2 Copy every file that this change replaces or deletes into `before-crew/<original path>` in the change folder, and write `before-crew/manifest.md` (path, SHA-256, commit `734c9dc`; generated OpenSpec skills and `/opsx` command files listed, not copied), as design decision 1 says. Verify: each hash in the manifest equals the hash of the file at `734c9dc` (`git show 734c9dc:<path>`); every file of the design's Context table, `README.md`, `AGENTS.md` and `openspec/config.yaml` is in it; no file outside the change folder changed.

## 2. Comparison

- [x] 2.1 Compare each local agent file with its Crew counterpart and write `reports/comparison.md`, as design decision 2 says. Verify: every file of the design's Context table is covered; each row has an ID, the local text with file and lines, Crew's text or "none", a proposed category and, for a WorkLog rule, the proposed text and its place; the three requirements that are specific to WorkLog and `scripts/review-identity.ps1` each have a row; the report ends with the "Moves to the profile" list and the proposed settings.
- [x] 2.2 (PM) Show the comparison and the proposed settings to the user and record each decision in the ledger's User decisions. Verify: every row and every setting has a decision.

## 3. Profile and rules

- [x] 3.1 Write `.agents/profile.md` from Crew's profile template, `project-facts.md` and the decided rules, with the settings the user decided (design decision 3). Write the add-on `.agents/addons/steady-state/addon.md` with the text of the comparison (design decision 6). Verify: `crew check` reports no error for the profile or an add-on; each decided WorkLog rule is in the place its decision names; the three rules from the retired spec are among them.
- [x] 3.2 Create `.claude/settings.json` with `"outputStyle": "crew:PM"` (design decision 4). Verify: the file parses as JSON and holds only that key, and a `$schema` key when Crew's how-to shows one.
- [x] 3.3 Rewrite the workflow sections of `AGENTS.md` as design decision 4 says, with the Codex line. Verify: `git diff` shows no change in the parity section.

## 4. Removal and OpenSpec

- [x] 4.1 Delete the local roles, agents, templates, workflow file and `docs/agent-workflow.md`, and point the link in `README.md` to `AGENTS.md` (design decision 5). Delete `scripts/review-identity.ps1` (CMP-007). Verify: each deleted file is in `before-crew/` with a matching hash; outside `openspec/changes/`, `openspec/specs/repository-agent-workflow/` and `docs/handoffs/`, no tracked file names a removed file (`git grep`).
- [x] 4.2 Add `skillsScope: project` to `openspec/config.yaml` and run `openspec update`. Verify: `.claude/commands/opsx/` is gone; `openspec update --dry-run --json` lists no change; nothing was written in the home folder; the workflow skills that Crew uses are present.
- [x] 4.3 In `.github/workflows/validate.yml`, make the `push` trigger run on every branch (design decision 6, CMP-011). Verify: `git diff` shows only the branch filter of `push`; the file parses as YAML; the `pull_request` trigger is unchanged.

## 5. Close

- [x] 5.1 (PM) `crew check` on WorkLog reports no error and no warning, and `openspec validate adopt-crew --strict` passes. Verify: both outputs are in the ledger.

## Workflow follow-up

- After the merge: the user's checks of design decision 7 in a new session, in Claude Code and in Codex.
- Archive the change. The archive deletes `openspec/specs/repository-agent-workflow/`.
- Crew's `docs/roadmap.md`: step 7, WorkLog adopted. CMP-012 and CMP-022 as proposals there.
- Each "Proposal for Crew" row becomes its own change in Crew.
