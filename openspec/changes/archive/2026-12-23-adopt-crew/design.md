# Design

## Context

Observed on 2026-12-23 at `734c9dc` (`main`, clean tree, one commit ahead of `origin/main`):

| Local file | Lines | Crew counterpart |
| --- | --- | --- |
| `.agents/roles/developer.md`, `qa.md`, `code-analyzer.md` | 42, 70, 50 | `roles/developer.md`, `qa.md`, `code-analyzer.md`, and `roles/contract.md` |
| `.agents/roles/project-facts.md` | 67 | `templates/profile.md` (becomes `.agents/profile.md`) |
| `.agents/workflows/openspec-delegation.md` | 116 | `roles/workflow.md`, `roles/pm.md` |
| `.agents/templates/qa-report.md`, `analysis-report.md`, `findings.md` | 67, 61, 57 | `templates/qa-report.md`, `analysis-report.md`, `ledger.md` |
| `.claude/agents/*.md` (3), `.codex/agents/*.toml` (3) | 7-8 each | Crew's plugin agents and Codex roles |
| `AGENTS.md`, "Required checks are authorized" and "Delegated OpenSpec workflow" | 2 sections | `roles/workflow.md`, "Planning and authorization"; Crew's how-to, "Start and activate" |
| `docs/agent-workflow.md` | 68 | Crew's `docs/how-to.md` |
| `openspec/specs/repository-agent-workflow/spec.md` | 9 requirements | Crew's own specs; three requirements are specific to WorkLog |
| `scripts/review-identity.ps1` | the same Git blob as Crew's; only the line ends of the working copy differ | `scripts/review-identity.ps1` of the kit |

- `AGENTS.md` also holds the Claude Code and Codex parity policy, a product rule of WorkLog.
- `CLAUDE.local.md` and `.codex/config.toml` are excluded in `.git/info/exclude`. WorkLog's own integration writes them.
- There is no `.claude/settings.json`, and no PM role or output style of WorkLog's own.
- OpenSpec skills are from 1.13.1 and the CLI is 2.4.1. Without `skillsScope: project`, `openspec update --dry-run` plans to write skills in the home folder.
- `crew check` reports 9 errors and 2 warnings: the local roles and templates use Crew's names, there is no profile, `skillsScope` is missing, and the skill versions differ.
- One open change, `open-dashboard-in-app-window`, with 0 of 19 tasks done and no ledger. There is nothing to migrate.
- The CI workflows are `validate.yml` and `release.yml`. `Validate` runs on a pull request and on a push to `main` only.
- Crew is installed on this machine: the `crew` and `opsx` plugins in Claude Code, and `crew-*` roles and the `crew-pm` skill for Codex.

## Goals / Non-Goals

**Goals:**

- WorkLog runs under Crew in Claude Code and in Codex, with the same text for both.
- Each rule of the local workflow has a decision of the user.

**Non-Goals:**

- A change to Crew. A gap becomes a proposal row, not an edit.

## Decisions

### 1. Safety net first

Before any file changes, the PM tags `734c9dc` as `pre-crew`. The tag is local until the user approves its push at gate B. The developer copies every file that this change replaces or deletes into `before-crew/<original path>` in the change folder, and writes `before-crew/manifest.md`: one row for each file, with its path, its SHA-256 hash and the commit `734c9dc`. The main spec `repository-agent-workflow` is copied too. Generated OpenSpec skills and the `/opsx` command files are listed in the manifest but not copied: OpenSpec rewrites them and the tag holds them. The copy keeps line endings.

### 2. The comparison is a review with the user's decision on each row

The code analyzer compares each local file of the Context table with its Crew counterpart, reading Crew from `D:\Code\ZeusApps.Crew` at `main`. It writes `reports/comparison.md`: one row for each difference that changes what an agent does, with an ID (`CMP-<n>`), the local text (file and lines), Crew's text or "none", and a proposed category:

- **In Crew:** Crew already has the rule, maybe in other words.
- **WorkLog rule:** specific to WorkLog. The row gives the proposed text and where it goes (a profile section, or a project add-on).
- **Proposal for Crew:** good for every project. The row says why.
- **Drop:** out of date, or replaced by a later Crew rule. The row says which.

Wording alone is not a row. The report has a row for each of the three requirements that are specific to WorkLog, and one for `scripts/review-identity.ps1` (keep the local script, or remove it and use the kit's). It ends with the list "Moves to the profile" and the proposed settings. The PM shows the table to the user and records each decision in the User decisions. No file outside the change folder changes before the user has decided every row and the settings.

The archived adoptions of Bell Tower and Switchyard are the models for the report and the manifest.

### 3. The profile and the rules

- `.agents/profile.md` comes from Crew's `templates/profile.md`. Commands, Layout, Scope of robustness, Tests and Safety come from `project-facts.md`, as the comparison's "Moves to the profile" list says.
- Rules for specialists go in Commands, Layout, Scope of robustness, Tests or Safety, because specialists do not read Product rules. The parity rule for specialists goes in Layout. The parity summary for the PM goes in Product rules.
- Product rules names the dashboard roadmap as the roadmap of the current effort.
- A project add-on is used only when a decided rule applies to some roles and not to others, or is long enough to crowd the profile. The review heuristics are a candidate.
- Settings: `clients`, `commits` (`defaultBranch` `main`, the CI check of `validate.yml`), `platforms`, `addons`, `skills` (`install-dev-build`), `review` and `models`. The user decides `review` and `models` with the comparison. This change itself runs on Crew's defaults.
- "Committable content hygiene" from `project-facts.md` is not copied: Crew's role contract holds the rules.

### 4. Entry points for both clients

- **Claude Code:** a new committed file `.claude/settings.json` holds `"outputStyle": "crew:PM"`. Without it, a session does not start as the PM.
- **Codex:** `AGENTS.md` gets the line "In Codex, the main agent is the PM and uses the `crew-pm` skill before the first repository work".
- `AGENTS.md` keeps the parity section unchanged. "Required checks are authorized" is removed when its row of the comparison says that Crew holds the rule. "Delegated OpenSpec workflow" becomes three lines: the PM is Crew's PM, the project facts are in `.agents/profile.md`, and specialists are Crew's roles.
- `CLAUDE.local.md` and `.codex/config.toml` are not touched.

### 5. Removal and OpenSpec

- The developer deletes the files of decision 1 with plain file operations, and `docs/agent-workflow.md`. The link to it in `README.md` points to `AGENTS.md`. `docs/handoffs/` keeps its old paths as history.
- The delta removes the nine requirements of `repository-agent-workflow`, and `.openspec.yaml` sets `retire_capabilities: true`, so the archive deletes the spec.
- `openspec/config.yaml` gets `skillsScope: project`. Only then `openspec update` runs in WorkLog. It removes `.claude/commands/opsx/` and refreshes the skills, and it writes nothing in the home folder.

### 6. The user's decisions on the comparison

The user accepted all 28 rows of `reports/comparison.md` and the proposed settings as the report recommends (2026-12-23). The report holds the text of each rule and its place. In short:

- Settings: `addons` `steady-state`; `platforms` Windows; `clients` both; `commits` `main`, `Validate`, `merge`; `review` with no group reviews and both roles on the finished change, 2 fix rounds; no `models` key, so the role defaults apply; `skills` `install-dev-build`.
- The project add-on `.agents/addons/steady-state/addon.md`, for the code analyzer, with the text of the report (CMP-003).
- "Scope of robustness" gets the draft of the report (CMP-021). The browser suite stays under "Interface tests", so the developer and QA both run it (CMP-017).
- The follow-up list is `docs/follow-ups.md`; the PM makes it at the first close that needs it (CMP-014).
- `scripts/review-identity.ps1` is removed (CMP-007).
- `validate.yml` runs on a push to every branch: `branches: ['**']` for `push` (CMP-011). Nothing else in `.github/` changes. It works the same for both clients, because the PM of either client pushes the branch.
- CMP-012 and CMP-022 are proposals for Crew, each its own change there. Until then WorkLog makes one implementation commit at the end, and the rule of CMP-022 is in the profile.

### 7. Checks after the merge

The user asks a new session in WorkLog, started after the merge, "who are you?" and "which subagents can you start?", in Claude Code and in Codex. A subagent cannot make this check. Codex answers as Codex until the first repository work, then as the PM.

### 8. Rollback

`git reset --hard pre-crew` on `main`, or a revert of the merge, restores every file. The copies in `before-crew/` stay in the archive of this change.

## Risks / Trade-offs

- [The comparison misses a rule] → `before-crew/` keeps every original. A gap found later is checked against it and becomes a WorkLog rule or a proposal for Crew.
- [A safety rule for the live WorkLog instance is lost with the spec] → The rule has its own row, and the profile's Safety section holds it before the spec is retired at the archive. QA checks that each of the three rules is in its decided place.
- [The planned change was written under the old workflow] → Its planning files do not change. Its first session after the merge runs under Crew and writes a brief and a ledger then.
- [`openspec update` writes in the home folder] → It runs only after `skillsScope: project` is in the configuration, and the task verifies that nothing was written there.
- [`main` is one commit ahead of the remote] → The push at gate B publishes that commit too. The PM names it in the approval question.
