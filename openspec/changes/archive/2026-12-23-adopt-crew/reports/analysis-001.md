# Analysis report: adopt-crew / final review

## Review target

- Reviewer / role: Analysis 2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, Agent SDK subagent, auto mode / `claude-opus-5-6`. The client version is not shown to the subagent; the ledger records 2.1.357.
- Date: 2026-12-23 21:40 UTC
- Change root / assignment: `openspec/changes/adopt-crew` / Analysis 2, the final review
- Task and requirement references: tasks 3.1 to 4.3 in [tasks.md](../tasks.md); design decisions 3 to 6 in [design.md](../design.md); the accepted rows of [comparison.md](comparison.md)
- Scope: `.agents/profile.md`, `.agents/addons/steady-state/addon.md`, `AGENTS.md`, `.claude/settings.json`, `README.md` (one sentence), `openspec/config.yaml`, `.github/workflows/validate.yml`
- Neighboring paths read: the copies in `before-crew/`, `dashboard/package.json`, `dashboard/playwright.config.ts`, `dashboard/e2e/`, `dashboard/scripts/run-browser-acceptance.ps1`, `scripts/`, `tools/WorkLog.Smoke`, `src/WorkLog/Mcp`, `src/WorkLog/Persistence`, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`, the skill `install-dev-build`, `release.yml`. In Crew: the roles, the templates, `docs/how-to.md`, the add-ons. The profiles and `AGENTS.md` of Switchyard and Bell Tower.
- Not reviewed, as assigned: the deleted files, the generated OpenSpec skills, the commit `b4f3486`
- Baseline commit: `734c9dc`
- Implementation identity (before): `head=a09f5af baseline=734c9dc files=68 diff=013079675b71 untracked=11/c5a23413b177`. It equals the expected line.
- Before/after identity: the after line is in the hand-back. This run writes only this report, which is not in the identity paths.
- Prior reports / rechecked findings: none

Line numbers below are the lines at that identity.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Accepted rules are in the profile | A script looked for each quoted text of the comparison in the profile | All 12 quoted items are there word for word. The add-on text and the settings block equal the accepted text | Passed. The command text, the scope text and the parity item were compared by reading; they agree too |
| Facts moved with no change of meaning | The same script, for each line of the old `project-facts.md`, lines 1 to 55 | Each line that is not word for word is in the "Moves to the profile" list or in a row | Passed, except ANALYSIS-002: a rule of the old developer role is lost |
| Readers | Each rule against the sections that its reader reads | No rule for specialists is only in "Product rules" | Passed |
| Contradictions with Crew | The profile and the add-on against `roles/workflow.md`, `pm.md`, `contract.md`, `qa.md`, `code-analyzer.md`, `developer.md` | No Crew rule is relaxed. One item forbids the PM what Crew gives to the PM | ANALYSIS-001 |
| Commands exist | Reading of `package.json`, `scripts/`, the solution file and `tools/WorkLog.Smoke/Program.cs` | `test`, `test:e2e`, `package.ps1`, `package-update-fixtures.ps1`, `--updates-only`, `ZeusApps.WorkLog.slnx`, and the three environment variables all exist. The browser tests are headless by configuration | Passed by reading. No command ran |
| Settings and front matter | `crew.ps1 check` on the repository | `crew check: no problems.`, exit code 0 | Passed. The add-on has the three required keys, and its name equals its folder |
| `.claude/settings.json`, `openspec/config.yaml` | Reading, and `git diff` | One key, `outputStyle`; one added line, `skillsScope: project` | Passed |
| `validate.yml` | Reading, with `release.yml` | Only the branch filter of `push` changed. A tag push does not match a branch filter, so a release does not start a second run | Passed. The first real run on a change branch is not verified yet |
| Names of removed files | `git grep` outside the change folders, the retired spec and the handoffs | No live reference. The hits for "code-analyzer" in two validation pages are history | Passed |
| Duplication / simplification | Reading | Repeated text in the profile | ANALYSIS-005 |
| Performance | Not applicable | The target is instruction text and one CI trigger | The cost of the packaged checks is in ANALYSIS-003 |

## Findings

### ANALYSIS-001: The item that binds the PM forbids the PM's own push, tag and marker work

- Severity: warning
- Related task / requirement: 3.1; CMP-005, CMP-006; the setting `commits.flow`
- Locations: `.agents/profile.md` L97, with L90, L94, L95; L49; L109. Crew `roles/workflow.md` L160 and `roles/pm.md` L32-33
- Observation: L97 says "These limits bind the PM too", for the whole list. The old list was for specialists only, and three of its items do not fit the PM:
  - L94, "Never publish releases, push, or create tags". The setting `flow` `merge` and gate B need the PM to push after the user's approval.
  - L90, never edit or delete review comments in this repository's OpenSpec documents. L49 tells the PM to offer the user to resolve them first. To resolve one, the PM must edit or delete it.
  - L95, the inspection must not change the main session's OpenSpec selection. The PM is the main session.

  Read as written, the PM can never push. Crew's text says that the PM follows Crew when a profile contradicts it, and tells the user about the conflict. So the likely effect is a report of the conflict at each gate B, or a refused push.
- Proposed improvement and benefit: limit the item to what CMP-005 wanted, the user's WorkLog instance. For example: "The limits on the user's data, port, processes, installation, client settings and agent accounts bind the PM too. The PM pushes, tags and publishes only after the user approves that action, and edits a review comment only when the user asks to resolve it. A dev build goes into the user's installation only through the skill `install-dev-build`, and only when the user approves that operation." The other items do not change.
- Behavior-preservation risks: low. The live-instance limits stay for the PM. The user accepted the old wording, so the PM tells the user about the new one.
- Evidence type: source observation
- Verification / measurement plan: read the item against L49, L90, L94, L95 and `roles/workflow.md` L160
- Relationship: none

### ANALYSIS-002: The browser tests are no longer asked for when the dashboard host changes

- Severity: warning
- Related task / requirement: 3.1; CMP-017
- Locations: `.agents/profile.md` L30 and L37; `before-crew/.agents/roles/developer.md` L22-23; `before-crew/openspec/specs/repository-agent-workflow/spec.md` L40; Crew `roles/developer.md` L26
- Observation: the old rule had two parts: unit tests for a change in `dashboard/`, and browser acceptance when dashboard **behavior** changes. The second part also covered the C# host in `src/WorkLog/Dashboard`. Crew's developer runs the interface tests only when the changed paths include an area that "Layout" names as an interface. The profile names only `dashboard/`. So a change of the host, for example of `DailyService`, `DashboardLiveCoordinator` or `ReviewMarker`, no longer asks the developer for the browser suite, and no text asks QA for it. The suite starts the real host (`dashboard/e2e/server.mjs` L26, `dashboard.spec.ts` L93), so it is the test that finds a break there. CMP-017 records the change for markup and styles, but not this loss, so the user did not decide it.
- Proposed improvement and benefit: add to L30: "It serves the interface: a change here that affects what the dashboard shows or does also needs the browser tests." The old rule is back, with no new run for a change with no effect on the dashboard.
- Behavior-preservation risks: a developer run of 3 to 5 minutes more for such changes, as before this change
- Evidence type: source observation
- Verification / measurement plan: read L30 and L37 against Crew's developer role: a change in `src/WorkLog/Dashboard` must lead to the browser tests
- Relationship: none

### ANALYSIS-003: It is not clear when QA runs the packaged checks for a dashboard change, or which ones

- Severity: suggestion
- Related task / requirement: 3.1; CMP-018
- Locations: `.agents/profile.md` L79 and L17-21
- Observation: "the embedded dashboard files" has two readings. The build embeds all of the client, so each change in `dashboard/src` touches them. The other reading is only the way in which the files are embedded. The first reading adds a package, a second full browser run and the mixed-version checks to each dashboard change. The text also does not say whether one trigger asks for all four checks. The mixed-version checks build two more packages and do not test the dashboard.
- Proposed improvement and benefit: say "how the dashboard files are built or embedded", and give each trigger its checks. For example: the launcher, `Installation` and `Updates` need the smoke and the mixed-version checks; the embedding needs the package and the browser run on it. `Validate` runs all four on each pushed branch, so nothing stays unchecked before the merge.
- Behavior-preservation risks: a defect that shows only in the package is found by `Validate`, after the push and before the merge
- Evidence type: source observation. The cost is a hypothesis from the recorded 3 to 5 minutes for each browser run; no time was measured.
- Verification / measurement plan: ask which checks a change of one style file needs. The text must give one answer.
- Relationship: none

### ANALYSIS-004: Two "Shared decisions" hold only for the split, but specialists judge each dashboard change against all nine

- Severity: suggestion
- Related task / requirement: 3.1; CMP-015
- Locations: `.agents/profile.md` L42; `docs/roadmaps/dashboard-modernization.md` "Shared decisions", items 1 and 9
- Observation: item 1 freezes the behavior during steps 1 to 6 and says that the browser suites pass unchanged. A part of item 9 says that each step keeps the DOM, the classes and the test IDs identical. Step 6 is optional and still planned, so the freeze has no clear end. A reviewer who follows L42 can report each new dashboard feature as drift. The planned app window and step 7 both change behavior.
- Proposed improvement and benefit: add to L42: "Items 1 and 8, and the rule of identical DOM in item 9, are only for a change that moves code in the split." This stops false drift findings.
- Behavior-preservation risks: none for the split steps
- Evidence type: source observation
- Verification / measurement plan: read L42 for a change that adds a dashboard feature: only the structure rules apply
- Relationship: none

### ANALYSIS-005: The profile says five things twice

- Severity: suggestion
- Related task / requirement: 3.1
- Locations: `.agents/profile.md` L41, L31, L21, L11 and L14, L22 and L23
- Observation:
  - L41 gives the list of the integration and MCP behavior two times, one after the other. A later edit can change one list only.
  - L31 says two times that `Clients` holds the client adapters.
  - L21 gives the same command two times.
  - L11 and L14 both give the `npm ci` command.
  - L22 and L23 both start with the same sentence about `dotnet format`. This one is useful, because each role reads its own item.
- Proposed improvement and benefit: in L41, keep the second list, which has the paths, and start it with "In WorkLog, the AI features are". In L31, remove the last sentence. In L21, write "Run it from PowerShell, not from Git Bash." In L14, write "They need the dashboard restore once." About 50 words go. Every agent run reads this file.
- Behavior-preservation risks: none. Each fact stays once.
- Evidence type: source observation
- Verification / measurement plan: read the four lines, and run `crew check`
- Relationship: none

### ANALYSIS-006: `AGENTS.md` does not say that the main agent is the PM in Claude Code, and does not name the roles

- Severity: suggestion
- Related task / requirement: 3.3
- Locations: `AGENTS.md` L14-16
- Observation: "The PM is Crew's PM" does not say who the PM is. The next sentence says it for Codex only. "The specialists are Crew's roles" gives no names. For Claude Code, only `.claude/settings.json` makes the session the PM, and nothing here says so. The two sister repositories say both. The text follows design decision 4, so this is not a defect of the build. The deleted section named the main agent for both clients.
- Proposed improvement and benefit: use the text of the sister repositories: "The main agent is Crew's PM. In Claude Code the repository's `.claude/settings.json` selects the PM output style (`crew:PM`). In Codex, the main agent is the PM and uses the `crew-pm` skill before the first repository work." Then: "The specialists are Crew's roles: `crew:developer`, `crew:qa` and `crew:code-analyzer` in Claude Code, and the `crew-*` roles in Codex." All three repositories then read the same.
- Behavior-preservation risks: none. Keep the parity section unchanged.
- Evidence type: source observation
- Verification / measurement plan: compare with the `AGENTS.md` of the sister repositories; the two questions of design decision 7
- Relationship: none

### ANALYSIS-007: "Layout" leaves out the MCP tool `save_digest`

- Severity: suggestion
- Related task / requirement: 3.1; CMP-016
- Locations: `.agents/profile.md` L34; `src/WorkLog/Mcp/JournalTools.cs` L14, L24, L38
- Observation: L34 names `log_work` and `query_work`. The server has a third tool, `save_digest`. The fact was already out of date in `project-facts.md`. L41 makes the MCP tool contracts part of the parity rule, so the list should be complete.
- Proposed improvement and benefit: write "stdio tools `log_work`, `save_digest` and `query_work`"
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: compare L34 with the `McpServerTool` names in `JournalTools.cs`
- Relationship: none

## Re-verification

Not applicable: no recheck was assigned.

## Assessment and limitations

- The result holds the accepted decisions. The profile, the add-on, the settings and the CI trigger agree with the comparison, and `crew check` passes.
- Recommendation: fix ANALYSIS-001 and ANALYSIS-002 before gate B. Each is one line in the profile. The five suggestions are small text edits in `.agents/profile.md` and `AGENTS.md`. They can go in the same edit if the user wants them; otherwise they are deferred.
- The add-on is clear for its reader. It adds a section to the report and relaxes nothing.
- Not performed: no build, test, package or browser run, as the brief says. The run times are from the comparison. A `Validate` run on a pushed change branch, and the start of a session as the PM in each client, are checks for later (design decision 7).
- Unexpected writes: none seen.
