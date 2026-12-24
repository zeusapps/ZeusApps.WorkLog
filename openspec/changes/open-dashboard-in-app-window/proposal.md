# Proposal

Roadmap: [dashboard modernization](../../../docs/roadmaps/dashboard-modernization.md), step 7. This change replaces the step's earlier plan (an installable web app with a service worker).

## Why

The dashboard opens as a tab in the default browser and lives only while a terminal runs `worklog dashboard`. It has no entry in the Start menu, no window of its own, and nothing starts it when it is not running. The earlier plan for step 7, an installable web app, could not start the server either: it needed a "WorkLog is not running" screen, a cached copy of the interface that can go stale against a newer server, and one install per port.

ZeusApps.Git already solves this the other way round: the program starts its local server and shows the interface in its own desktop window. WorkLog has the same parts (a loopback server, a one-time connect token, a cookie), so the same approach gives an app that starts itself, with none of the web-app problems.

## What Changes

- **BREAKING** `worklog dashboard` opens the dashboard in its own application window instead of a browser tab. The dashboard runs until the window is closed, and the command ends then. The Start menu entry is the main way to start it, with no terminal and no console window.
- `worklog dashboard --no-open` keeps today's behavior: a foreground server without a window or browser that prints its URL and stops on cancellation. The browser test suites and anyone who prefers a browser tab use this mode.
- A second `worklog dashboard` brings the running window to the front instead of opening another one.
- The window remembers its size, position and maximized state.
- Links that leave the dashboard (tickets, repositories, branches) open in the default browser; the window never navigates away from the dashboard.
- The first launch from an installation adds a "WorkLog" entry to the Start menu, once. The entry starts the dashboard with no console window. When such a start fails, a message box says why.
- When the web view runtime that the window needs is missing, the command says so and falls back to today's behavior (foreground server and default browser). A start from the Start menu entry shows a message instead, and nothing keeps running.
- The roadmap's step 7 is rewritten to this plan. No web app manifest, service worker or "not running" screen is added.
- Windows only, matching the current `win-x64` release. No code or package is shared with ZeusApps.Git: the few window-host files are copied and adapted.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `work-dashboard`: the "Local dashboard lifecycle" requirement keeps the command, its serving and its limits. Its launch rules move to two new requirements: "Dashboard launch modes" (a default launch in an application window, `--no-open`, the fallback without the web view runtime) and "Repeat dashboard launch" (fronting the window, port trust, browser authorization). More new requirements cover the application window, navigation out of it, and the Start menu entry. The "Local data access boundary" requirement is split by topic with its wording kept, and its launch rule, now "Dashboard local launch operations", gains a second operation: opening an http or https address for a dashboard that runs in its window.

`application-distribution` is not modified: the window is hosted by the existing payload executable, so the release file allowlist, the launcher contract and the update flow stay as they are.

## Impact

- **Code:** `src/WorkLog/Cli/DashboardCommand.cs`, `src/WorkLog/Dashboard/DashboardHost.cs` (launch flow, repeat launch), new window-host files under `src/WorkLog/Dashboard/` (window host, placement, Start menu entry, web view runtime check). The Angular dashboard changes how it opens outside links when it runs in the window (design decision 5); its markup and styles do not change. The server gains the open-external call.
- **Dependencies:** `Photino.NET`, pinned to an exact version, with its native library inside the single-file executable. Lock files and third-party notices follow.
- **Package:** same files as today; `worklog.exe` grows by the window library.
- **Tests:** both Playwright suites keep starting the server with `--no-open` and stay unchanged. New .NET tests cover the launch flow, placement rules and the Start menu entry; a packaged check opens the real window.
- **Agent integration:** none. MCP tools, `worklog init` and the instructions for Claude Code and Codex are untouched, and dashboard startup still never touches MCP servers.
- **Docs:** README, INSTALL, `docs/architecture.md`, `docs/dashboard-validation.md`, the roadmap.
