# Analysis report: open-dashboard-in-app-window / Analysis 1

## Review target

- Reviewer / role: crew:code-analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent / claude-opus-5-6
- Date: 2026-12-24T09:05Z
- Change root / assignment: `openspec/changes/open-dashboard-in-app-window` / Analysis 1 (final review)
- Task and requirement references: [tasks](../tasks.md) 2.1 to 2.7, 3.1 to 3.4, 4.1, 4.2; [spec delta](../specs/work-dashboard/spec.md); [design](../design.md)
- Scope and relevant neighboring paths: all 52 changed and untracked paths outside `openspec/` (see the manifest). Neighbors read: `src/WorkLog.Launcher/WindowsChildProcess.cs`, `src/WorkLog/Installation/InstallationLayout.cs`, and in `src/WorkLog/Dashboard/`: `DashboardAuthorization.cs`, `DashboardLiveCoordinator.cs`, `DashboardChangeSource.cs`, `LocalCommand.cs`, `EditorLauncher.cs`; `dashboard/src/state/live-sync.ts`, `with-time-refresh.ts`
- Baseline commit: `582dbbf`
- Implementation identity: `head=0cf804e baseline=582dbbf files=52 diff=3d777bdaa7d4 untracked=30/17ae4693f859`. Tracked diff SHA-256 `3d777bdaa7d4595ac1d4ca9b74116424dc4e786386941832e43b5875f4a207c7`. The manifest is the 22 tracked and 30 untracked paths that `git status --porcelain -uall` lists outside `openspec/`.
- Before/after identity: the same summary line before and after. No unexpected change in the target.
- Prior reports / rechecked findings: none. [QA 1](qa-001.md) measured the job of the launcher, which ANALYSIS-001 builds on.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Boundaries and lifetimes | Inspection of `DashboardApp`, `DashboardCommand`, `DashboardHost`, `PhotinoWindowHost` | Only `PhotinoWindowHost.cs` names the library. The host owns server, lease and lock. The window owns its STA thread. | Sound. See ANALYSIS-006 for one leftover. |
| Native code | Inspection of interop declarations, interface IDs, member order, ownership, error paths | `IShellLinkW`, `IPropertyStore` and the property key match the Windows definitions. Memory and COM objects are released in `finally`. | No defect found. |
| Programs that the shell opens | Probe with the packaged launcher and stand-in programs, no window | [probe log](../evidence/analysis-001-shell-job-probe.log) | ANALYSIS-001 |
| Open-external call | Inspection of `ExternalAddress`, the endpoint and the middleware before it | Only the canonical, escaped `http` or `https` form reaches the shell. Cookie, Host, Origin and fetch metadata are checked first. | No bypass found. |
| Interface | Inspection of the guard, `openAddress` and its four callers | One detection function, one way to open. The five document listeners return at once in a browser. No component stops the propagation of link events. | No finding. |
| Window check | Inspection | The refusals work. The job ends every process of the check. | ANALYSIS-003, ANALYSIS-004 |
| Tests | Inspection; 25 runs of the two host tests of `OpenExternalTests` on a copy of the build; 12 more runs, and 14 runs of `OpenExternalTests` with `DashboardAppTests`, with a `git` stand-in that sleeps 10 seconds | 51 of 51 runs passed | ANALYSIS-005 |
| Steady state | Inspection of timers, watchers, native source of the library, Microsoft documentation | See the section below | ANALYSIS-002 |

## Findings

### ANALYSIS-001: Closing the window can end the user's browser

- Severity: critical
- Related task / requirement: 3.1; "Navigation out of the application window"; design decisions 2 and 5
- Locations: `src/WorkLog/Dashboard/DashboardEnvironment.cs:34-44` (`OpenWithShell`), used by `OpenAddress` (line 17) and `OpenDefaultBrowser` (line 22); cause in `src/WorkLog.Launcher/WindowsChildProcess.cs:18` (kill on job close, no breakaway)
- Observation: the launcher keeps every process that the payload starts in a job. Windows ends the job when the launcher exits. `OpenWithShell` starts the browser from the payload, so a browser that was not running yet becomes part of that job.
  - Scenario: the user starts WorkLog from the Start menu with no browser open, clicks a ticket, and keeps working in that browser. Later the user closes the WorkLog window. The whole browser ends, with all its tabs and any unsaved form.
  - A browser that already runs is not affected, because the new process only passes the address on.
  - The repeat launch on a windowless dashboard is worse: it opens the browser and exits at once, so a browser that was not running ends right after it opens. This path and `POST /api/open` (`EditorLauncher.cs`, the same shell call) had the problem before the change. The change makes it an everyday case, because links now go through the payload and closing the window is the normal end.
- Proposed improvement and benefit: start the address outside the job, through the user's running Explorer process. Two candidates: `explorer.exe <address>`, or the `ShellExecute` of the desktop's shell object. Put it in one helper and use it for `ShellEditorLauncher` too, which today is a second copy of the same shell call. The launcher cannot be the fix, because it does not update itself. If no candidate works, the user must decide: accept and document it, or choose another way.
- Behavior-preservation risks: a start through Explorer may not report a failure. The interface's error message and the "browser cannot be opened" scenario depend on that report. The browser may also open behind the window.
- Evidence type: measured result for a program opened with `UseShellExecute` through the packaged launcher: it runs before the exit and is gone after it; without the launcher it survives. Not measured with a real browser, because that opens a window.
- Verification / measurement plan: repeat the probe with the chosen route. Then one visible check: no browser running, click a ticket link in the installed build, close WorkLog, and see that the browser stays.
- Relationship: same cause as QA-001, on a different path

### ANALYSIS-002: A minimized window probably keeps working like a visible one

- Severity: suggestion
- Related task / requirement: 2.1; add-on `steady-state`
- Locations: `src/WorkLog/Dashboard/PhotinoWindowHost.cs:75-86`; `dashboard/src/state/live-sync.ts:434`, `dashboard/src/state/with-time-refresh.ts:75`
- Observation: the interface postpones its refresh work while `document.hidden` is true. In a browser that is the state of a tab in the background. In WebView2 the host must set `IsVisible` to false when its window is minimized: Microsoft's documentation says that the web view gets no message about it. The library's native source handles the minimize message and does not set it. So a window that stays minimized all day probably reloads the visible view on every journal, document and digest change, and never gets the saving that a background tab has.
- Proposed improvement and benefit: measure first. If confirmed, prefer a line under known limitations unless the cost shows in practice. The library does not expose the web view's controller, so a fix needs a message from the host to the page and code in the interface.
- Behavior-preservation risks: none for the measurement
- Evidence type: performance hypothesis, from source and documentation
- Verification / measurement plan: in the next visible check, minimize the window, write one observation to the fixture journal, and see whether the page sends requests before the restore
- Relationship: none

### ANALYSIS-003: The window check has options that exist only to be refused

- Severity: suggestion
- Related task / requirement: 4.2
- Locations: `tools/WorkLog.Smoke/WindowCheckRules.cs:12-60`, `tools/WorkLog.Smoke/WindowCheck.cs:33-36,56-60,301-305`, `tests/WorkLog.Tests/Dashboard/WindowCheckRulesTests.cs`, `tests/WorkLog.Tests/WorkLog.Tests.csproj:10`
- Observation: `--data-dir`, `--start-menu-dir` and `--port` are used by no documented command, script or workflow. Without them the folders are always under a new `artifacts/window-check/<id>` and the port is always a free one that is not 47831. The refusals, their parser and their tests protect only against these options.
- Proposed improvement and benefit: remove the three options, `Refusal`, `UserDataDirectories`, the rules file and its tests. Keep `--dry-run` and the comparison of the real Start menu before and after. This removes about 120 lines, and an unsafe place can no longer be named at all.
- Behavior-preservation risks: a run with a chosen folder or port is no longer possible. Correct the sentence about refusals in `docs/dashboard-validation.md`.
- Evidence type: source observation
- Verification / measurement plan: `--dry-run` prints fixture folders and a free port; the packaged check passes
- Relationship: none

### ANALYSIS-004: The window check repeats the job that the launcher already gives

- Severity: suggestion
- Related task / requirement: 4.2
- Locations: `tools/WorkLog.Smoke/WindowCheckJob.cs` (95 lines); uses in `tools/WorkLog.Smoke/WindowCheck.cs:87,107,141,173,218`
- Observation: the check starts only launchers. Each launcher already ends its payload, and the web view processes with it, when it exits or is stopped. So `job.Running() == 0` after the launcher's exit is always true, and stopping the launchers would clean up. This is the third copy of the job declarations, after the launcher and `WorkLog.LauncherProbe`.
- Proposed improvement and benefit: stop the started launchers in `finally`, and check that the process in the lock file has ended. This removes about 90 lines of native code.
- Behavior-preservation risks: if the smoke process itself is stopped by force, the window stays open until someone closes it. If that protection is wanted, keep the job and dismiss this finding.
- Evidence type: source observation
- Verification / measurement plan: the packaged check passes, and a forced failure in the middle leaves no `worklog.exe` of the fixture
- Relationship: none

### ANALYSIS-005: Host tests run Git in the folder that they delete

- Severity: suggestion
- Related task / requirement: 3.1, 2.3
- Locations: `tests/WorkLog.Tests/Dashboard/OpenExternalTests.cs:89,99-101`, `tests/WorkLog.Tests/Dashboard/DashboardAppTests.cs:388-389`
- Observation: I found no race in the assertions of `OnlyTheAuthorizedPageOfAWindowInstanceOpensAddresses`: its calls run one after another. The remaining candidate is the cleanup. The server runs `git rev-parse` in `workspace.Repo` when it starts. On stop, `LocalCommand` ends that process and does not wait for its exit, and the test then deletes the folder. The developer saw this failure in the occupied-port tests and passed `repository: ""` there. The other host tests still pass the folder.
- Proposed improvement and benefit: use `repository: ""` in the `Run` helper, in the windowless test and as the default of `Fake.Launch`. No assertion in these tests needs a checkout. This removes the child process from the tests.
- Behavior-preservation risks: none for the product
- Evidence type: hypothesis. The Git call in the folder is observed. The failure did not appear in 51 runs, 26 of them with a slow Git stand-in, and the log of the one failure is lost.
- Verification / measurement plan: keep the log of the next failure. A cleanup failure names `TestWorkspace.Dispose` in its stack.
- Relationship: none

### ANALYSIS-006: Trial diagnostics remain in the server, and a failed first request uses up the "ready" event

- Severity: suggestion
- Related task / requirement: 2.3, 3.4; design decision 7
- Locations: `src/WorkLog/Dashboard/DashboardHost.cs:106-123`
- Observation: `Observe` logs "page requested" and "connect token exchanged". These lines served the trial; nothing reads them now. Only the "page loaded" line has a user, the window check. That event is counted before its status is checked. When the first API request fails, for example with 503 because the journal is busy, `ready` never runs in this session. The Start menu entry is then not added until a later launch.
- Proposed improvement and benefit: keep one event, the first authorized API request with a status below 400, which logs its line and runs `ready`. This removes two counters and two branches, and fixes the lost event.
- Behavior-preservation risks: the app log says less when a window stays blank. The window check needs only the line that stays.
- Evidence type: source observation
- Verification / measurement plan: a test in which the first API request fails and the second succeeds adds the entry
- Relationship: none

### ANALYSIS-007: `/health` always says that there is no window

- Severity: suggestion
- Related task / requirement: 2.5
- Locations: `src/WorkLog/Dashboard/DashboardHost.cs:23,229`
- Observation: `/health` answers with the lock record, which gained `Window` with the default `false`. The endpoint does not set it, so a dashboard with a window reports `"window": false` while its lock file says `true`. Nothing reads the value today. The next reader gets a wrong answer.
- Proposed improvement and benefit: pass `bringToFront is not null` as the fourth argument
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: one assertion in the repeat-launch test
- Relationship: none

### ANALYSIS-008: Small pieces of code with no use

- Severity: suggestion
- Related task / requirement: 2.1, 3.3
- Locations: `src/WorkLog/Dashboard/WindowsNative.cs:20,27,33`; `src/WorkLog/Dashboard/PhotinoWindowHost.cs:87-89` with `src/WorkLog/Dashboard/DashboardApp.cs:29,39`
- Observation: three calls check for Windows, the only supported system; the two other calls of the same class do not. The icon path is worked out twice: `DashboardApp` gets it from `AppIcon.Ensure`, and the window host builds it again and checks the file.
- Proposed improvement and benefit: remove the three checks. Pass the icon path to `CreateWindow`. About 8 lines less, and one owner of the icon path.
- Behavior-preservation risks: the factory in `DashboardEnvironment` gets one more argument, also in the test fake. The platform checks in `PhotinoWindowHost` and `StartMenuEntry` must stay, because the compiler's platform analysis needs them.
- Evidence type: source observation
- Verification / measurement plan: Release build with no warnings
- Relationship: none

### ANALYSIS-009: Two fake windows and a fourth copy of the installation fixture

- Severity: suggestion
- Related task / requirement: 2.3, 3.1, 3.4
- Locations: `tests/WorkLog.Tests/Dashboard/BrowsingWindow.cs:7-21`, `tests/WorkLog.Tests/Dashboard/DashboardAppTests.cs:392-410`; `tests/WorkLog.Tests/Testing/FakeInstallation.cs`
- Observation: `FakeWindow` and `BrowsingWindow` are the same fake; one adds a counter and a failure. `FakeInstallation` writes the versioned layout that `VersionedUpdateTests`, `DevInstallTests` and `DevBuildVersionTests` also write, each on its own.
- Proposed improvement and benefit: give `BrowsingWindow` the counter and the failure, and delete `FakeWindow` (about 18 lines). Move the three older copies to `FakeInstallation` in a later change, because those files are outside this one.
- Behavior-preservation risks: none for the product
- Evidence type: source observation
- Verification / measurement plan: the two test classes pass
- Relationship: none

## Steady-state cost and bounds

| Question | Component | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval | Window host | source observation | None. The thread waits for window messages. There is no timer or poll. |
| Idle work per interval | Server | source observation | Unchanged by this change: a check every 5 seconds, with Git and OpenSpec results kept for 60 seconds. It now runs for as long as the window is open. |
| Idle work per interval | Page in the window | hypothesis | One timer of at most 60 seconds, and a refresh for each change. A minimized window probably does not pause them: ANALYSIS-002. |
| Cache and interval | All new code | source observation | Not applicable: the change adds no cache with a lifetime. |
| State with no bound | `app-window.log` | source observation | Bounded: it starts over above 1 MiB. A launch writes about 8 lines. |
| State with no bound | `webview/` in the data directory | measured / hypothesis | 5.5 to 7.2 MB in the three trial folders. WorkLog sets no limit; the web view limits its own cache. The server sends `no-store`, so little is cached. The watcher of the data directory is not recursive, so writes in this folder cause no refresh. |
| State with no bound | Placement file, icon, marker, connect tokens | source observation | Fixed size. A front request issues no token. |
| Repeated full reads | `StartMenuEntry.Offer` | source observation | The marker is checked first, so the hash of the payload (about 107 MB) runs once per installation. It repeats at each launch only when the marker cannot be written. |
| External tools | WebView2 runtime | source observation | Found by Microsoft's loader, which covers installs for the machine and for the user. |
| External tools | `conhost.exe`, browser | source observation | `conhost.exe` comes from the system folder, the browser from the shell's association. The shell call has no time limit; a slow one holds only its own request. |

## Re-verification

Not applicable: this is the first analysis.

## Assessment and limitations

The structure is good: one owner for the window library, one for server, lease and lock, and one place where the launch decision is made. No code of the dropped detached launch or of the `--app-window` option is left. ANALYSIS-001 needs a decision before the change is accepted. The other findings are optional.

Known limitations, no code proposed:

- A repeat launch in the short time in which the window closes (about 0.1 seconds in the QA 3 log) reports that it fronted the window, and no window stays.
- When the user logs off with the window open, the placement of that session is probably not saved, because the library handles only the close message.
- `docs/dashboard-validation.md` says that the window check checks the entry's target. It checks only the launcher path in the arguments. The unit test covers the target.

Observation outside the target: `InjectedClockPromotesExactlyTheOneHundredTwentyNinthHintToOverflow` has a race in the test. The debounce loop reads the clock and then creates its timer. When the test advances the clock between the two, the timer is due 50 milliseconds after the new time, and the test never advances again. This fits the logged timeout at line 180. Advancing the clock in steps until the batch is processed would fix it. This change did not cause it.

Not looked at: the real window, the message box, the taskbar and a real browser (no visible checks in this assignment); the full test suites (QA runs them); the license texts in `THIRD-PARTY-NOTICES.md`; the drawing in `worklog.ico`.

Writes: this report and `evidence/analysis-001-shell-job-probe.log`. The probe and the test copies are in a temporary folder outside the repository. No process of this analysis is left.
