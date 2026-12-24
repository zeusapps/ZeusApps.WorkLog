# Project profile

## Product

WorkLog is a local work journal for Windows. Claude Code and Codex record what the user worked on through its MCP server, and a local dashboard shows it. Its releases are public.

## Commands

Run from the repository root. CI runs the same sequence in `.github/workflows/validate.yml`.

- Restore: `dotnet restore --locked-mode`, and `npm ci --prefix dashboard --no-audit --no-fund` for the dashboard
- Build: `dotnet build -c Release --no-restore` (also builds the dashboard assets embedded in `worklog`)
- Tests: `dotnet test -c Release --no-build --no-restore`
- Interface tests. They need the dashboard restore once:
  - Unit tests: `npm test --prefix dashboard`
  - Browser tests: `npm run test:e2e --prefix dashboard`. They need the Release build, run with no window, and take about 3 to 5 minutes. They make their own fixture under `artifacts/dashboard-e2e/` and use port 47942, so only one run can work at a time. `WORKLOG_DASHBOARD_TEST_PORT` sets another port. Most tests of `dashboard.spec.ts` share one fixture and run in order, so a single test does not replace the suite.
- Packaged checks (QA):
  - Package: `./scripts/package.ps1` (produces `artifacts/releases/worklog-<version>-win-x64/`).
  - Browser acceptance against the packaged build: set `WORKLOG_DASHBOARD_EXECUTABLE` to the packaged `worklog.exe` and `WORKLOG_DASHBOARD_NO_NODE=true`, then run `npm run test:e2e --prefix dashboard`.
  - Packaged MCP and update smoke: `dotnet run --project tools/WorkLog.Smoke -c Release --no-build -- --updates-only <packaged worklog.exe>`
  - Mixed-version checks: `./scripts/package-update-fixtures.ps1`. Run it from PowerShell, not from Git Bash.
- Format (developer): CI does not enforce `dotnet format`, and many existing files are not formatter-clean. Follow `.editorconfig` and the surrounding style in new and changed lines. Never reformat whole existing files. Run `dotnet format ZeusApps.WorkLog.slnx --no-restore --include <file>` only on files you created.
- Format (reviewers): CI does not enforce `dotnet format`, and many existing files are not formatter-clean. `dotnet format ZeusApps.WorkLog.slnx --no-restore --verify-no-changes --include <files>` is verify-only. Report only violations on lines the target added or changed. Treat other output as pre-existing, and never run the mutating form.

## Layout

- `src/WorkLog`: the `worklog` executable.
  - `Cli`: commands.
  - `Configuration`: private settings and repository contexts.
  - `Dashboard`: local HTTP host, catalog, documents, timeline, review markers. It is part of the interface for a change that affects what the dashboard shows or does. Such a change also needs the browser tests.
  - `Infrastructure`, `Integration`: `init`, managed instructions, per-client adapters under `Clients`.
  - `Installation`: checks packages and selects versions.
  - `Journaling`, `Persistence`: SQLite journal, schema 2.
  - `Mcp`: stdio tools `log_work`, `save_digest` and `query_work`.
  - `Reporting`, `Repositories`, `Updates`.
- `src/WorkLog.Launcher`: the small launcher that starts the selected version.
- `dashboard/`: Angular client (`src/`), Playwright acceptance (`e2e/`), pinned toolchain (`.nvmrc`, `package-lock.json`). This is an interface. Its browser tests are in `dashboard/e2e`.
- `tests/WorkLog.Tests`: xUnit tests. `tools/WorkLog.Smoke`: packaged acceptance and dashboard fixtures. `tools/WorkLog.LauncherProbe`. `tools/WorkLog.DevInstall`: installs dev builds.
- `openspec/specs/`: capability specs. `openspec/changes/`: active and archived changes.
- Validation evidence lives in `docs/dashboard-validation.md` and `docs/mcp-validation.md`.
- Claude Code and Codex parity: In WorkLog, the AI features are the integration and MCP behavior: `worklog init`, managed instruction text (shared in `src/WorkLog/Integration/AgentInstructions.cs`), per-client adapters (`src/WorkLog/Integration/Clients`), MCP tool contracts, and launcher behavior. For those changes, reviewers state which client(s) each check covers and flag duplicated per-client policy and unexplained parity gaps. The dashboard is client-neutral. The policy is in [AGENTS.md](../AGENTS.md).
- Style rules: `.editorconfig` and the style of the code around the change. Architecture rules: `docs/architecture.md`. For `dashboard/`, also the "Shared decisions" of `docs/roadmaps/dashboard-modernization.md`; a change may record a justified exception. Follow and judge against them. Do not restate them. Items 1 and 8 of the "Shared decisions", and the rule of identical DOM in item 9, apply only to a change that moves code in the split.

## Product rules

- Roadmaps: the roadmap of the current effort is `docs/roadmaps/dashboard-modernization.md`. It owns the order of the dashboard steps and their shared decisions. The PM updates its status column when a step closes. Work outside the dashboard adds no row there. There is no standing roadmap for the product. With no open change and no planned step, the PM asks the user.
- Follow-up list: `docs/follow-ups.md`. When a change closes, the PM adds a section for it there, with each deferred finding and a link to the ledger. The PM makes the file at the first close that needs it.
- Claude Code and Codex parity: the policy is in `AGENTS.md`. The acceptance of a change to integration or MCP behavior names a matched case for each client. The dashboard is the same for both clients and needs no such case.
- Before the PM archives a change, it searches the change's Markdown files for lines that start with `<!-- REVIEW`, outside code fences. When it finds one, it gives the user each file and line, and asks: resolve them first, or archive them as they are. It records the answer in the ledger's User decisions. With no answer, it does not archive.
- An evaluation with live agents is planned work. It is a task of the change, with the clients, the number of sessions and the budget of each session. The user sees it at gate A. Claude Code and Codex are evaluated in the same way, unless a restriction is proved.

## Scope of robustness

WorkLog has one main user, on Windows x64, who uses it all day with Claude Code and Codex. The releases are public. Rate findings and fixes by their effect on that use, and prefer the simplest fix.

What always matters:

- No loss and no damage of the journal, the settings or the saved digests, also after an upgrade.
- Several agent sessions, MCP servers and one dashboard that use the same data directory at the same time, also with different installed versions.
- An update never stops a session that runs, and a rollback works.
- The dashboard stays private to the user of the machine.
- `worklog init` keeps the user's own instructions and settings.

What is not supported, so add no code for it and raise no findings about it:

- Systems other than Windows x64.
- Attackers who already run programs as the same user.
- Data in a format that only a development build wrote and no release had.
- Rare cases that the user does not hit. Such a case gets one line as a known limitation, not code.

## Tests

- Test rules:
  - Tests follow the areas of the product code. A test that needs files or Git uses the isolated workspace in `tests/WorkLog.Tests/Testing`.
  - A change that saves state or adds polling has a test for a later day and a test for repeated use. Use an injected clock.
  - When a check fails at run time, read the logs, exit codes and crash records of its own processes first, and cite them. `0xE0434352` is a .NET exception that nobody caught.
  - Give each long check a time limit for the whole run, and keep its log: browser suites, fault runs, packaged runs. For the full browser suite, use 30 minutes at most. A run with no result in its limit is reported as failed, with its log. Do not repeat it unchanged.
- Functional checks for QA:
  - Name the build that each check ran on: the Release build, or the packaged `worklog.exe`. A pass on the Release build does not replace a packaged check that the acceptance names. QA runs the packaged checks of "Commands" by what the change touches:
    - Packaging: all four checks.
    - The launcher, `Installation` or `Updates`: Package, Packaged MCP and update smoke, and Mixed-version checks.
    - How the dashboard files are built or embedded: Package, and Browser acceptance against the packaged build.
  - QA also runs each packaged check that the acceptance names. For each packaged check that QA does not run, the `Validate` run gives this evidence.
- Residue patterns: lines that start with `<!-- REVIEW` in a document that is not under review, `test comment`, `foo bar`, `lorem`, `TODO remove`, and fixture text in a real document
- Screenshots: each dashboard view or state whose look the change alters, in light and dark, from the browser tests with fixture data. Never of the user's dashboard or screen. None when the look does not change. A comparison of many states before and after is made only when the change's design asks for it.

## Visible checks

- Packaged window check: `dotnet run --project tools/WorkLog.Smoke -c Release --no-build -- --window-check <packaged worklog.exe>`
  - Opens: the real WorkLog window, on a disposable data directory, for a few seconds.
  - Applies to: changes to the window host, the launch flow, the Start menu entry, or the packaging of the window library.
  - Needs: a packaged build (`./scripts/package.ps1`) and the Release build.

## Safety

- Never use the user's real data directory (`%LOCALAPPDATA%\ZeusApps.WorkLog`, or the one `WORKLOG_DATA_DIR` points to). Always pass `--data-dir` (or set `WORKLOG_DATA_DIR`) to a disposable directory under `artifacts/` or the system temp directory.
- Never bind to, connect to, or probe the user's dashboard port 47831. Launch dashboards with `--port <free port> --no-open`. The Playwright fixture uses 47942.
- Never stop, restart, or replace the user's running dashboard, MCP servers, or agent sessions.
- Never run `worklog init`, `worklog update`, or the installer against the user's repositories, client settings, or installation. Use disposable repository copies with `--data-dir`. Run `init` only with `--dry-run`: it locates Claude's `~/.claude.json` through the Windows profile folder, and overriding `USERPROFILE` or `HOME` does not redirect it. A non-dry-run init would modify the user's real Claude configuration even inside a disposable repository.
- Never edit personal client configuration (`~/.claude`, `~/.codex`). In this repository, never edit the WorkLog-owned blocks in `.codex/config.toml` (`worklog:begin`/`worklog:end`, `worklog:server:begin`/`worklog:server:end`).
- Never insert, edit, or delete review comments in this repository's own OpenSpec documents. Exercise review comments only in fixture sources.
- `tools/WorkLog.Smoke` with `--live-agents` uses the user's authenticated agent accounts and sends prompts to their services. Run it only when the assignment includes a planned live-agent evaluation (for example, judging how real clients follow managed instructions or tool-result prompts). The assignment names the clients, the number of sessions, and the per-session budget. Run only in disposable repositories and data directories with the smoke tool's isolation flags. Never use the user's real repositories, data directory, installation, or client settings, and never put secrets or personal data in prompts. Record client versions, models, and redacted prompts and outputs as evidence. Without such an assignment, do not run live agents. The default isolated smoke run is always allowed.
- Before starting a long-running probe (a dashboard or a server), arrange for it to stop by itself: prefer harness-managed lifetimes (the Playwright webServer, a script that stops the process it started in the same command, or a time limit). Never leave a probe running. If a probe cannot be stopped, report its port, process ID, and disposable data directory in the return block's limitations. Never stop processes you did not start.
- A check that requires the live installation (the user's real data directory, running dashboard or MCP servers, the installation, or client settings) is recorded as not performed, not run against it.
- Never publish releases, push, or create tags.
- Your inspection must not change the main session's OpenSpec selection.
- Fetch current library or API documentation with the `ctx7` CLI when you depend on it (`npx ctx7@latest library <name> "<question>"`, then `npx ctx7@latest docs <id> "<question>"`).
- The limits of the live installation bind the PM too: the user's real data directory, the dashboard port 47831, the user's running dashboard, MCP servers and agent sessions, `worklog init`, `worklog update` and the installer, personal client configuration and the WorkLog-owned blocks, and runs with live agents. A dev build goes into the user's installation only through the skill `install-dev-build`, and only when the user approves that operation. The items on releases, pushes, tags and review comments in OpenSpec documents are for specialists, and the PM pushes, tags and resolves review comments only as Crew's rules and the user's approval allow.
- Never write these in a file that Git would commit: a dashboard session cookie, the content of `dashboard.secret`, a link with `#connect=`, or content of a real journal. QA also searches for `#connect=`.

## Settings and extensions

```json
{
  "addons": ["steady-state"],
  "platforms": [
    { "name": "Windows", "checks": ["restore", "build", "tests", "interface tests", "packaged checks", "format check"] }
  ],
  "clients": ["claude-code", "codex"],
  "commits": { "defaultBranch": "main", "ciCheck": "Validate", "flow": "merge" },
  "review": { "groups": [], "final": ["qa", "code-analyzer"], "fixRounds": 2 },
  "skills": [
    { "name": "install-dev-build", "when": "The user wants to try a change before gate B. Each switch, rollback and removal needs the user's approval." }
  ]
}
```
