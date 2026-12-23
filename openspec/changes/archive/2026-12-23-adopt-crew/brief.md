# Brief: adopt-crew

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.WorkLog\openspec\changes\adopt-crew`
- Branch: `change/adopt-crew` in `D:\Code\ZeusApps.WorkLog`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `734c9dc` (`main`; tag `pre-crew` after task 1.1)

## Goal

WorkLog moves from its own copy of the delegated workflow to Crew, with no loss of the user's flow and with every replaced file kept. Crew's roadmap step 7, the last repository.

## Read first

- Profile: none yet; this change writes it. Until then, WorkLog's facts are in `.agents/roles/project-facts.md`: its Safety and "Committable content hygiene" sections bind every run of this change. Never stop, restart or replace the running WorkLog instance of this machine.
- Crew, the kit: the repository `D:\Code\ZeusApps.Crew` at `main` (read only). Roles `roles/`, contract `roles/contract.md`, templates `templates/`, how-to `docs/how-to.md`. `crew check`: `pwsh -NoProfile -File D:\Code\ZeusApps.Crew\scripts\crew.ps1 check D:\Code\ZeusApps.WorkLog`.
- The models: the archived changes `D:\Code\ZeusApps.Git\openspec\changes\archive\2026-12-21-adopt-crew` and `D:\Code\ZeusApps.BellTower\openspec\changes\archive\2026-12-21-adopt-crew` (read only), their `reports/comparison.md` and `before-crew/manifest.md` above all.
- Skill: OpenSpec apply, `.claude/skills/openspec-apply-change/SKILL.md` in WorkLog
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- The comparison and the user's decisions: `reports/comparison.md` and the ledger's User decisions
- Ledger: `reports/ledger.md` in the change root, made before the first run
- Review settings: defaults (QA and the code analyzer on the finished change; 2 fix rounds). WorkLog's own settings, written in group 3, apply to later changes.
- Models: defaults
- Add-ons on: none

## Task groups

| Group | Code area | Task IDs | Permitted paths in WorkLog |
| --- | --- | --- | --- |
| 1 | Safety net | 1.2 | `openspec/changes/adopt-crew/before-crew/` |
| 2 | Comparison | 2.1 | `openspec/changes/adopt-crew/reports/comparison.md` (code analyzer) |
| 3 | Profile and rules | 3.1-3.3 | `.agents/profile.md`, `.agents/addons/steady-state/`, `.claude/settings.json`, `AGENTS.md` |
| 4 | Removal, OpenSpec and CI | 4.1-4.3 | `.github/workflows/validate.yml`, the files of design decision 5, `docs/agent-workflow.md`, `README.md`, `scripts/review-identity.ps1`, `openspec/changes/adopt-crew/before-crew/`, `openspec/config.yaml`, `.agents/skills/`, `.claude/skills/`, `.claude/commands/opsx/` |

Review identity of every run, from the WorkLog root: `pwsh -NoProfile -File D:\Code\ZeusApps.Crew\scripts\review-identity.ps1 -Baseline 734c9dc -Paths .agents .claude .codex/agents AGENTS.md README.md docs/agent-workflow.md scripts/review-identity.ps1 openspec/config.yaml .github/workflows/validate.yml`

## Writes that no specialist makes

- Planning files, this brief, task checkboxes and `reports/ledger.md`
- Git: commits, tags, branches
- `CLAUDE.local.md`, `.codex/config.toml`, and anything in `openspec/changes/open-dashboard-in-app-window/`
- Anything in `D:\Code\ZeusApps.Crew`, in Switchyard, in Bell Tower, in the home folder, or in this machine's Claude Code or Codex settings
- Product code, tests, `.github/` other than `workflows/validate.yml`, and the scripts other than `scripts/review-identity.ps1`

## Decisions every specialist needs

- Never run `install.ps1`, `claude plugin` or `openspec init`. Never run `openspec update` outside group 4, and only after `skillsScope: project` is in `openspec/config.yaml`.
- The user accepted every row of `reports/comparison.md` and its proposed settings as written. Design decision 6 gives the summary; the report gives each text and its place.
- No build, test or install of WorkLog is needed for this change: it changes no product file.
- `python3` can hang on this machine; use `pwsh` or `python`.
