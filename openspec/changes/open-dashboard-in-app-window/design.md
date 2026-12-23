# Design

## Context

See [proposal.md](proposal.md) for the motivation. What shapes the approach:

- `worklog.exe` is one self-contained single-file console program (about 107 MB) that is the CLI, the stdio MCP server and the dashboard server. `application-distribution` requires the dashboard assets inside that executable "so the release file allowlist is unchanged". The installation's top-level `worklog.exe` is the launcher, which never updates itself.
- `DashboardHost.RunAsync` already has everything a window needs: a lease and lock file per data directory, `/health`, the signed `/api/launch` call for a repeat launch, and a one-time `#connect=` token exchanged for a 365-day cookie. `--no-open` already gives a server without a browser, and both Playwright suites start the dashboard that way.
- The dashboard opens outside addresses with `window.open(url, "_blank", "noopener,noreferrer")` (`external-link.ts`, `reader-overlay.ts`) and copies with `navigator.clipboard.writeText` with an existing manual fallback.
- The reference is `src/ZeusApps.Git.Desktop` in the owner's ZeusApps.Git repository (`PhotinoWindowHost`, `WindowPlacement`, `WebViewRuntime`, `WindowActivation`, `StartMenuShortcut`, `WindowsShellLink`). That project publishes its desktop program as a folder, not a single file, and as a GUI program.

## Goals / Non-Goals

**Goals:**

- One process hosts the dashboard server and its window, started by `worklog dashboard`, with no console window left behind.
- No new file in the release package and no change to the launcher, the update flow or the MCP server.
- The Angular dashboard and both browser suites stay as they are.

**Non-Goals:**

- macOS or Linux windows; the macOS parts of the reference are not copied.
- A shared library with ZeusApps.Git.
- A tray icon, start with Windows, or keeping the server alive after the window closes.
- Opening copied `http://127.0.0.1:47831/...` links in the window. They keep opening in a browser, as today.
- Routed views (roadmap step 6).

## Decisions

### 1. The window lives inside `worklog.exe`

`worklog dashboard` gains an internal app mode in the existing executable: it starts the server exactly as today and then shows the window on a dedicated STA thread, which the window library needs. `Photino.NET` is pinned to the exact version ZeusApps.Git uses (4.0.16), and its native library travels inside the single file through the existing `IncludeNativeLibrariesForSelfExtract`.

*Alternative: a separate GUI program (as ZeusApps.Git has).* Rejected: a second self-contained program adds about 100 MB, a new payload file, and either a launcher change or a shortcut that points into a version folder.

The single-file combination is untested in the reference project, so task group 1 is a bounded trial that must pass before the rest is built.

### 2. The default launch detaches

`worklog dashboard` (without `--no-open`) does not show the window itself. It:

1. checks the web view runtime (decision 6);
2. checks for a running dashboard (decision 3);
3. starts the app mode as a new process through the entry point it was itself started from, with the same `--repository`, `--data-dir` and `--port`, no console window and no inherited standard streams;
4. waits, bounded at 15 seconds, until the lock file names the new instance and `/health` answers for it, then exits 0. On a timeout or an early exit it reports the failure with the path of the app log and exits non-zero.

This is what makes the terminal free again and lets one command serve both the terminal and the Start menu entry. The app mode is an internal hidden option, not a documented one. It writes startup and shutdown failures to a log file in the data directory, because it has no console.

*Alternative: show the window in the launching process.* Rejected: a Start menu entry would keep a console window open for the life of the dashboard.

`--no-open` is untouched: foreground, prints the URL, stops on cancellation.

### 3. Repeat launches reuse the existing lock and launch call

No named pipe is added. The lock file gains whether the instance has a window. A repeat `worklog dashboard`:

- **instance with a window:** grants that process the right to take the foreground (`AllowSetForegroundWindow` with the recorded process ID) and sends the existing signed `/api/launch` request with a "front" marker; the owner brings its window forward, restoring it if minimized. No connect token is issued for this.
- **instance without a window** (started with `--no-open`): today's behavior, print the URL and open the browser.
- **`--no-open`:** today's behavior, print the URL.

The signature check, the health check against the recorded instance and the "port is not trusted" rule stay as they are.

### 4. Window host

A small `IWindowHost` (run with a URL, bring to front, close) with one Photino implementation, adapted from the reference: title "WorkLog", icon, the web view's files in a `webview` folder under the data directory, the library's own log off (it would print the connect address), certificate-error tolerance and browser permissions off. Placement (size, position, maximized) is stored in its own small JSON file in the data directory, using the reference's rules for screens that are gone. It is not stored in the dashboard's `/api/state`, which belongs to the interface.

The window is authorized the same way a browser is: it loads `/#connect=<token>` and the interface exchanges the token for the cookie. The interface code for this already exists and does not change.

Closing the window ends the message loop; the app mode then stops the server, releases the lease and removes its lock, the same path cancellation takes today.

### 5. Outside links and clipboard

The interface keeps calling `window.open`. The window host handles the web view's new-window request: an `http` or `https` address is handed to the default browser, anything else is dropped, and no second window is created. Top-level navigation away from the dashboard origin is cancelled.

Whether Photino 4.0.16 exposes the new-window request on WebView2 is the trial's second question. The fallback, if it does not: an authenticated `POST /api/open-external` that validates the scheme and opens the address with the shell, used by `openExternal` only when the interface runs in the window. The trial records which one is built; the spec scenarios are the same for both.

Clipboard writes are expected to work because loopback is a secure context; the trial checks this with browser permissions off. If they do not, the same fallback endpoint pattern applies to copying, and the existing manual-copy fallback remains the last resort.

### 6. Web view runtime check

Before any window-library call, the command checks for the WebView2 runtime the way the reference does (`WebViewRuntime`), because the library would otherwise try to download an installer. When it is missing, the command prints one line naming the runtime and continues as a foreground server that opens the default browser, which is today's behavior.

### 7. Start menu entry

Created by the app mode after the window's dashboard is ready, only when the process runs from a versioned installation (detected from the installation layout the program already knows). The entry targets the installation's top-level `worklog.exe` with the argument `dashboard`, so it follows updates. A marker in the installation root records that it was offered, which is what keeps a deleted entry deleted. The `.lnk` is written with the reference's `WindowsShellLink` approach.

The entry runs minimized: the launcher is a console program, so Windows creates a console for the short moment until the detached launch (decision 2) returns. This brief taskbar flicker is accepted; removing it needs a GUI launcher, which means launcher maintenance and is left for later.

The icon is a new `.ico` drawn from the existing `favicon.svg`, embedded in the executable and written next to the placement file when missing, because both the window library and a shortcut take an icon as a file. The executable also gets it as `ApplicationIcon`.

Tests never touch the real Start menu: an environment variable overrides the Start menu directory, and the packaged checks that open the window set it to a folder inside their fixture.

### 8. Tests and review scope

- Unit tests (xUnit) cover the launch decision table (decisions 2, 3, 6) with a fake window host and fake runtime check, placement rules, lock compatibility, Start menu entry rules and the link filter.
- A packaged check in `tools/WorkLog.Smoke` opens the real window against a fixture, waits for the interface to report ready (the first authorized API call after the token exchange), fronts it with a second launch, closes it, and asserts that the listener and lock are gone. It runs locally and in Validate when the runner has the WebView2 runtime; otherwise the run records that it was skipped and why.
- Both Playwright suites are unchanged. No visual comparison matrix is needed, because no dashboard markup or style changes.

## Risks / Trade-offs

- [Photino's native library fails to load from the single-file executable] → the trial (task 1.1) checks this first in a real package. If it fails, stop and return to the user with the options (publish as a folder, or a separate program), because both change the package contract.
- [Loading the window library slows or disturbs `worklog serve`] → the library is referenced only from the app mode's code path; the trial's smoke run confirms MCP startup and protocol-only stdout are unchanged.
- [The lock file gains a field while an older payload's dashboard is running] → the field is optional when read; an instance without it is treated as windowless, which is what older payloads are.
- [A dashboard without a console fails silently] → the app log in the data directory, and the launching command reports its path on a failed start.
- [A browser tab on the same dashboard loses its connection when the window closes] → accepted and documented; the tab's existing reconnect and "updates paused" states apply.
- [Brief console flicker from the Start menu entry] → accepted, see decision 7.
- [Users who relied on the browser tab] → `--no-open` keeps it, and the docs say so.

## Migration Plan

No data migration. The placement file, the marker and the `webview` folder are new and optional. Rolling back to the previous payload restores the browser behavior; the Start menu entry then opens the dashboard in the browser, because it only runs `worklog dashboard`.

## Open Questions

- Whether GitHub's Windows runner has the WebView2 runtime, which decides if the window check runs in Validate or only locally. Either answer leaves the specs and tasks unchanged.
