# Proposal

## Why

WorkLog carries its own copy of the delegated workflow: roles and agents for Claude Code and Codex, templates, a workflow file under `.agents/`, a how-to and a spec. Crew, the shared kit, now holds the same workflow with later improvements: the ledger, the change brief, the review and model settings, add-ons, and OpenSpec 2. Bell Tower and Switchyard already moved to Crew. WorkLog is the last repository of the roll-out, step 7 of Crew's roadmap.

This change is a tooling step outside the product. It is not a step of [the dashboard roadmap](../../../docs/roadmaps/dashboard-modernization.md), and it adds no row there. It runs before the planned change `open-dashboard-in-app-window` is built, so that the build already runs under Crew.

The two conditions for a move to Crew apply here too:

- No loss of the flow the user works with: every local agent file is compared with its Crew counterpart, and each difference that matters becomes a rule that the user decides.
- Every file that Crew replaces is kept, for a rollback or as a reference when a gap shows up later.

## What Changes

- A Git tag `pre-crew` on the commit before the move, and a copy of every file that the move replaces or deletes in `before-crew/` in this change, with a list of paths, hashes and the source commit.
- A comparison report: each local agent file against its Crew counterpart, one row for each difference that matters, with a proposed category. The user decides each row: already in Crew, a rule for WorkLog (profile or project add-on), a proposal for Crew, or dropped.
- `.agents/profile.md`, made from `.agents/roles/project-facts.md` and the decided rules, with WorkLog's settings, its review and models settings among them. A project add-on in `.agents/addons/` only when the decided rules need one.
- `AGENTS.md` keeps the parity section and points to Crew instead of the local workflow. A new `.claude/settings.json` selects Crew's PM output style (`crew:PM`).
- The local roles, agents, templates and workflow file are removed, and so is the local how-to `docs/agent-workflow.md`. The link to it in `README.md` points to `AGENTS.md`.
- The capability `repository-agent-workflow` is retired. Its three rules that are specific to WorkLog (the review heuristics for time, growth, cost and residue; the safety of the live WorkLog instance; no archive with open review comments) stay in force as project rules.
- The CI check `Validate` runs on a push to every branch, so that a pushed change branch gets the run that Crew waits for (comparison row CMP-011).
- OpenSpec skills move to 2.4.1 with `skillsScope: project`. The old `/opsx` command files go.
- `crew check` reports no error and no warning.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `repository-agent-workflow`: retired. All nine requirements are removed, and `.openspec.yaml` sets `retire_capabilities: true`, so the archive deletes the spec.

## Non-goals

- Product code, tests and the release process. In CI, only the branch filter of `validate.yml` changes.
- The planned change `open-dashboard-in-app-window`. Its planning files do not change. Its build starts after this change is merged.
- The later steps of the dashboard roadmap: 6 `route-dashboard-views` and 7 `make-dashboard-installable`.
- The proposals for Crew that the comparison may produce. Each becomes its own change in Crew.
- Installing Crew on this machine. The `crew` and `opsx` plugins and Crew's Codex files are already installed.
- The files that WorkLog's own integration writes: `CLAUDE.local.md` and `.codex/config.toml`. Both are untracked and stay as they are.

## Impact

- Removed: `scripts/review-identity.ps1`, `.agents/roles/`, `.agents/templates/`, `.agents/workflows/`, `.claude/agents/`, `.codex/agents/`, `.claude/commands/opsx/`, `docs/agent-workflow.md`, and at the archive `openspec/specs/repository-agent-workflow/`.
- Added: `.agents/profile.md`, `.claude/settings.json`, the project add-on `.agents/addons/steady-state/addon.md`, `openspec/changes/adopt-crew/before-crew/`.
- Changed: `AGENTS.md`, `README.md` (one link), `openspec/config.yaml`, the OpenSpec skills in `.agents/skills/` and `.claude/skills/`. `.github/workflows/validate.yml` (the branch filter). `scripts/review-identity.ps1` is removed: it is the same file as the kit's.
- The project skill `install-dev-build` stays.
- `docs/handoffs/` keeps its old paths as history.
