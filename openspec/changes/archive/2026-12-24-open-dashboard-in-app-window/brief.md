# Brief: open-dashboard-in-app-window

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.WorkLog\openspec\changes\open-dashboard-in-app-window`
- Branch: `open-dashboard-in-app-window`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `582dbbf` of `main`

## Goal

`worklog dashboard` opens the dashboard in its own desktop window (Photino on WebView2) inside the existing `worklog.exe` and runs until the window is closed. A second launch fronts the window. A Start menu entry starts it with no console. `--no-open` keeps today's foreground server. Roadmap step 7.

## Read first

- Profile: `D:\Code\ZeusApps.WorkLog\.agents\profile.md`
- Skill: `openspec-apply-change`, `D:\Code\ZeusApps.WorkLog\.claude\skills\openspec-apply-change`
- Planning files: `proposal.md`, `design.md`, `specs/`, `tasks.md` in the change root
- Ledger: `reports/ledger.md` in the change root
- Review settings: `groups` none, `final` QA and code analyzer, `fixRounds` 2
- Models: defaults, `overrides` ask
- Add-ons on: `steady-state`, `D:\Code\ZeusApps.WorkLog\.agents\addons\steady-state\addon.md`, reader: code analyzer

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Trial: window library in the single-file package | 1.1, 1.2 (1.3 is the PM's) | `src/WorkLog/WorkLog.csproj`, `src/WorkLog/Cli/DashboardCommand.cs`, `src/WorkLog/Dashboard/`, lock files |
| 2 | Window host and launch flow | 2.1-2.6 | `src/WorkLog/Cli/`, `src/WorkLog/Dashboard/`, `tests/WorkLog.Tests/`, `README.md`, `docs/installation.md`, `docs/architecture.md` |
| 3 | Links, clipboard, icon, Start menu | 3.1-3.4 | `src/WorkLog/`, `tests/WorkLog.Tests/`, `docs/installation.md`, `docs/architecture.md`, and `dashboard/src/` for the link handling of design decision 5 (no markup or style change) |
| 4 | Package and acceptance | 4.1-4.3 | lock files, third-party notices, `tools/WorkLog.Smoke/`, `docs/dashboard-validation.md`, `.agents/profile.md` ("Visible checks" only), `.github/workflows/validate.yml` |

Review identity of every run: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 582dbbf -Paths <the paths of the assignment>`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`. The PM records the trial results in `design.md` from the returned results.
- Reports and screenshots that another role owns
- `docs/roadmaps/dashboard-modernization.md`

## Decisions every specialist needs

- A check that opens the real window is a visible check: only QA runs it, and only when the assignment says that the user agreed. The developer verifies with tests and fakes that open no window.
- The trial passed; its results are at the end of `design.md`. There is no detached launch: the command holds the window (design decision 2).
- `INSTALL` in the tasks means `docs/installation.md`: the package builds its INSTALL file from it.
- Tests never write to the real Start menu or the default data directory. The Start menu directory has an override for tests.
- The Angular markup and styles do not change; only the link handling of design decision 5 does. Both Playwright suites stay as they are and start the server with `--no-open`.
