# Design

## Context

See [proposal.md](proposal.md) for the motivation. What shapes the approach:

- `worklog.exe` is one self-contained single-file console program (about 107 MB) that is the CLI, the stdio MCP server and the dashboard server. `application-distribution` requires the dashboard assets inside that executable "so the release file allowlist is unchanged". The installation's top-level `worklog.exe` is the launcher, which never updates itself.
- `DashboardHost.RunAsync` already has everything a window needs: a lease and lock file per data directory, `/health`, the signed `/api/launch` call for a repeat launch, and a one-time `#connect=` token exchanged for a 365-day cookie. `--no-open` already gives a server without a browser, and both Playwright suites start the dashboard that way.
- The dashboard opens outside addresses with `window.open(url, "_blank", "noopener,noreferrer")` (`external-link.ts`, `reader-overlay.ts`) and copies with `navigator.clipboard.writeText` with an existing manual fallback.
- The reference is `src/ZeusApps.Git.Desktop` in the owner's ZeusApps.Git repository (`PhotinoWindowHost`, `WindowPlacement`, `WebViewRuntime`, `WindowActivation`, `StartMenuShortcut`, `WindowsShellLink`). That project publishes its desktop program as a folder, not a single file, and as a GUI program.

## Goals / Non-Goals

**Goals:**

- One process hosts the dashboard server and its window, started by `worklog dashboard`. Started from the Start menu entry, no console window shows.
- No new file in the release package and no change to the launcher, the update flow or the MCP server.
- The Angular dashboard and both browser suites stay as they are.

**Non-Goals:**

- macOS or Linux windows; the macOS parts of the reference are not copied.
- A shared library with ZeusApps.Git.
- A tray icon, start with Windows, or keeping the server alive after the window closes.
- A window that outlives the command that started it (see decision 2).
- Opening copied `http://127.0.0.1:47831/...` links in the window. They keep opening in a browser, as today.
- Routed views (roadmap step 6).

## Decisions

### 1. The window lives inside `worklog.exe`

`worklog dashboard` gains an internal app mode in the existing executable: it starts the server exactly as today and then shows the window on a dedicated STA thread, which the window library needs. `Photino.NET` is pinned to the exact version ZeusApps.Git uses (4.0.16), and its native library travels inside the single file through the existing `IncludeNativeLibrariesForSelfExtract`.

*Alternative: a separate GUI program (as ZeusApps.Git has).* Rejected: a second self-contained program adds about 100 MB, a new payload file, and either a launcher change or a shortcut that points into a version folder.

The single-file combination is untested in the reference project, so task group 1 was a bounded trial. It passed: see "Trial results".

### 2. The default launch holds the window

`worklog dashboard` (without `--no-open`) runs the app mode in its own process. It:

1. checks the web view runtime (decision 6);
2. checks for a running dashboard (decision 3);
3. starts the server as today and shows the window;
4. runs until the window is closed, then stops the server and exits 0.

From a terminal, the command holds that terminal until the window is closed, as today's foreground server does. The Start menu entry (decision 7) is the main way to start the dashboard, and there no terminal exists.

The app mode writes startup and shutdown failures to an app log in the data directory. Started from a terminal, it also prints them. Started from the Start menu entry, it has no console to print to: the entry passes an internal hidden option, and with it a failed start shows a message box that names the failure and the path of the app log.

*Earlier plan: the command starts the app mode as a detached process and returns.* Dropped after the trial. The installed launcher keeps everything it starts in a job that Windows ends when the launcher exits, with no way for a child to leave it, so a detached window would die as soon as the command returned. The launcher does not update itself. With the Start menu entry as the main way in, nothing needs the detached launch.

`--no-open` is untouched: foreground, prints the URL, stops on cancellation.
### 3. Repeat launches reuse the existing lock and launch call

No named pipe is added. The lock file gains whether the instance has a window. A repeat `worklog dashboard` exits at once after one of these:

- **instance with a window:** grants that process the right to take the foreground (`AllowSetForegroundWindow` with the recorded process ID) and sends the existing signed `/api/launch` request with a "front" marker; the owner brings its window forward, restoring it if minimized. No connect token is issued for this.
- **instance without a window** (started with `--no-open`): today's behavior, print the URL and open the browser.
- **`--no-open`:** today's behavior, print the URL.

The signature check, the health check against the recorded instance and the "port is not trusted" rule stay as they are.

A repeat launch without `--no-open` waits up to 5 seconds for an instance that holds the lease but is still starting or stopping, so that a double launch does not fail.

### 4. Window host

A small `IWindowHost` (run with a URL, bring to front, close) with one Photino implementation, adapted from the reference: title "WorkLog", icon, the web view's files in a `webview` folder under the data directory, the library's own log off (it would print the connect address), certificate-error tolerance and browser permissions off. Three defaults of the library are always overridden: its notifications stay off, because they would register the program in the user's real Start menu; the web view folder is always set, because the default lies outside the data directory; and its own log stays off. Setting browser permissions off does not deny a permission: the web view then shows its default prompt, which the dashboard never triggers. Placement (size, position, maximized) is stored in its own small JSON file in the data directory, using the reference's rules for screens that are gone. It is not stored in the dashboard's `/api/state`, which belongs to the interface.

The window is authorized the same way a browser is: it loads `/#connect=<token>` and the interface exchanges the token for the cookie. The interface code for this already exists and does not change.

Closing the window ends the message loop; the app mode then stops the server, releases the lease and removes its lock, the same path cancellation takes today.

### 5. Outside links and clipboard

The window library has no event for a new-window request or for a navigation, so the window cannot filter them itself. The trial showed its defaults: `window.open` opens a second window inside the application, and a navigation takes the window away from the dashboard.

So the interface does the filtering when it runs in the window:

- `openExternal` and the reader's links call an authenticated `POST /api/open-external` instead of `window.open`. The server validates that the address is `http` or `https` and opens it with the shell. Any other scheme is refused.
- A guard on the document handles a click on any other link in dashboard content, such as a link in a rendered document: an outside `http` or `https` address goes through the same call, and anything else does nothing. No link navigates the window away, and no second window opens.

The server does not start the browser or an editor as its own child. The installed launcher keeps every process that the payload starts in a job that Windows ends when the launcher exits, so a browser started that way would close, with all its tabs, when the window closes. One helper asks the running Explorer to start the address or file (the `ShellExecute` of the desktop's shell object). It is used for outside links, for the default browser of a launch without a window, and for the editor presets.

- An address whose scheme has no registered program skips Explorer and uses the direct shell call, which reports the failure.
- The Explorer call has a 10-second limit; after it the caller gets a failure and nothing else is started.
- When the Explorer call itself fails, the direct call is the fallback.
- Cost, accepted by the owner on 2026-12-24: Explorer returns no result. A registered program that cannot start, and a document file with no program for the "system" preset, are not reported.

In a browser tab the interface behaves as today. The server tells the interface that it runs in the window; the mechanism is the developer's choice in group 3.

The filter covers links in dashboard content, which is everything the dashboard shows. Script that the dashboard does not ship could bypass it; the dashboard runs only its own script.

Clipboard writes work in the window: the trial confirmed `navigator.clipboard.writeText` with browser permissions off. The existing manual-copy fallback stays.
### 6. Web view runtime check

Before any window-library call, the command checks for the WebView2 runtime the way the reference does (`WebViewRuntime`), because the library would otherwise try to download an installer. When it is missing, the command prints one line naming the runtime and continues as a foreground server that opens the default browser, which is today's behavior.

A start from the Start menu entry (the internal hidden option of decision 2) is different, because it has no console: a foreground server there would be a hidden process that runs until the user logs off. So with the runtime missing, that start shows a message box that names the runtime and the command `worklog dashboard --no-open`, starts no server, opens no browser, and exits. The user chose this over a browser on a hidden server.

### 7. Start menu entry

Created by the app mode after the window's dashboard is ready, only when the process runs from a versioned installation (detected from the installation layout the program already knows). A marker in the installation root records that it was offered, which is what keeps a deleted entry deleted. The `.lnk` is written with the reference's `WindowsShellLink` approach.

The entry's target is the Windows console host, `%SystemRoot%\System32\conhost.exe`, with the arguments `--headless`, the installation's top-level `worklog.exe`, `dashboard` and the internal option of decision 2. The launcher is a console program, and a plain shortcut to it would show a console window for as long as the dashboard runs. Through the headless console host no console shows at all, and the entry still follows updates because it starts the launcher. The trial confirmed this on Windows 11 build 26300 with Windows Terminal as the default terminal.

`--headless` is not documented by Microsoft. Windows uses it itself and its source is public. The owner accepted this on 2026-12-23. If a Windows version drops it, the entry stops working and `worklog dashboard` from a terminal still works; INSTALL says so.

The icon is a new `.ico` drawn from the existing `favicon.svg`, embedded in the executable and written next to the placement file when missing, because both the window library and a shortcut take an icon as a file. The entry names it explicitly, because its target is the console host. The executable also gets it as `ApplicationIcon`.

The window and the entry share one application ID (`ZeusApps.WorkLog`), so that the taskbar groups the window under the entry and pinning it pins the entry. A start from the entry has no launch directory, so that the entry's working folder is not added as a repository.

Known limits: the entry uses the default data directory and port; its icon lives in the data directory of the first launch; when the launcher itself cannot start, no message appears, because the message box lives in the payload.

Tests never touch the real Start menu: an environment variable overrides the Start menu directory, and the packaged checks that open the window set it to a folder inside their fixture.
### 8. Third-party notices

The window library is the first bundled third-party code whose license asks for a notice. `THIRD-PARTY-NOTICES.md` in the repository root holds the notices. It is embedded in the executable and served by the dashboard as `/third-party-notices.txt`, because the package has no place for another file.

### 9. Tests and review scope

- Unit tests (xUnit) cover the launch decision table (decisions 2, 3, 6) with a fake window host and fake runtime check, the failure report with and without a console, placement rules, lock compatibility, Start menu entry rules and the address filter of the open-external call. Dashboard unit tests cover the interface's link handling in the window and in a browser.
- A packaged check in `tools/WorkLog.Smoke` opens the real window against a fixture, waits for the interface to report ready (the first authorized API call after the token exchange), fronts it with a second launch, closes it, and asserts that the listener and lock are gone. It runs locally and in Validate when the runner has the WebView2 runtime; otherwise the run records that it was skipped and why.
- Both Playwright suites are unchanged. No visual comparison matrix is needed, because no dashboard markup or style changes.

## Risks / Trade-offs

- [Photino's native library fails to load from the single-file executable] → checked by the trial in a real package: it loads.
- [Loading the window library slows or disturbs `worklog serve`] → the library is referenced only from the app mode's code path; the trial's smoke run confirms MCP startup and protocol-only stdout are unchanged.
- [The lock file gains a field while an older payload's dashboard is running] → the field is optional when read; an instance without it is treated as windowless, which is what older payloads are.
- [A dashboard started from the Start menu entry fails silently] → the app log in the data directory, and a message box that names the failure and the log.
- [A browser tab on the same dashboard loses its connection when the window closes] → accepted and documented; the tab's existing reconnect and "updates paused" states apply.
- [The Start menu entry relies on an undocumented option of the console host] → accepted, see decision 7.
- [The native code of the library copies the web view folder path into a buffer of 256 characters] → known limitation: a data directory with a very long path is not supported for the window; `--no-open` still works there.
- [A terminal that runs `worklog dashboard` stays busy until the window is closed] → accepted; the Start menu entry is the main way in.
- [Users who relied on the browser tab] → `--no-open` keeps it, and the docs say so.

## Migration Plan

No data migration. The placement file, the marker and the `webview` folder are new and optional. Rolling back to the previous payload restores the browser behavior for `worklog dashboard` in a terminal. The Start menu entry then does nothing and shows no message, because it passes an internal option that older payloads reject; it works again when a version with the window is active. An entry without the option was rejected: on an older payload it would start a hidden server. The installation guide says so.

## Open Questions

- Whether GitHub's Windows runner has the WebView2 runtime, which decides if the window check runs in Validate or only locally. Either answer leaves the specs and tasks unchanged.

## Trial results

Group 1 ran on 2026-12-23 on Windows 11 build 26300, against a real package from `scripts/package.ps1`. The evidence is in the reports [QA 1](reports/qa-001.md), [QA 2](reports/qa-002.md) and [QA 3](reports/qa-003.md) and the `evidence/` folder.

- **Single file:** `Photino.NET` 4.0.16 builds into the single-file `worklog.exe`. The package has the same files as before, and the payload grew by about 0.5 MB. The window showed the dashboard from the package, authorized itself and loaded its data. Closing it freed the port and the lock.
- **Console:** started through the top-level entry point with no console, no console window was left behind.
- **`serve`:** the packaged smoke run passed with protocol-only stdout, and `serve` loads nothing of the window library.
- **`window.open(..., "_blank")`:** opens a second window inside the application. The default browser does not open.
- **Top-level navigation to another origin:** the window leaves the dashboard and shows the outside page.
- **`navigator.clipboard.writeText` with browser permissions off:** works, with a simulated click.
- **Mechanism of decision 5 that is built:** the authenticated `POST /api/open-external` call and the interface's guard, because the library has no event for a new-window request or a navigation.
- **Detached launch:** does not work through the installed launcher (measured with a stand-in program, and read in the launcher's source). Decision 2 was rewritten.
- **Headless shortcut:** a shortcut to `conhost.exe --headless` with the packaged launcher showed no console or terminal window at any moment, and all its processes ended after the close.
- **Not tried:** a click in the real Start menu, pinning to the taskbar, installation paths with spaces, schemes other than `https`, other Windows builds. The owner's trial of task 4.5 covers the first two.
