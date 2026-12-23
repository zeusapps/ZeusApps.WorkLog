# Tasks

Follow [design.md](design.md), the spec delta and the delegated repository workflow. This checklist does not authorize implementation by itself; required checks are included in a later apply authorization.

Review plan: the profile's `review` setting applies. The groups get no review of their own, and the completed change gets one final review by QA and the code analyzer. Group 1 is a trial: after the developer's build, QA runs its real-window checks and records the results, and the work stops for a decision if the trial fails. A fix is rechecked by the role that reported the finding. The Angular dashboard's markup and styles are not expected to change, so no visual comparison matrix is planned.

Real-window checks: a check that opens the real window is a visible check. Only QA runs it, after the user agrees, once for the trial and once for the final review. The developer verifies with tests and fakes that open no window. Tests never write to the real Start menu or the default data directory.

## 1. Trial and roadmap

- [x] 1.1 Add `Photino.NET` pinned to `[4.0.16]` and a minimal internal app mode that shows the running dashboard in a window, and build a real package with `scripts/package.ps1`; verify the packaged smoke run for `serve` still passes with protocol-only stdout. QA then verifies in that package that the window shows the dashboard from the single-file executable and that starting it through the top-level entry point with no console leaves no console window. Record the results under a "Trial results" heading in design.md. If the native library does not load from the single file, stop and report instead of working around it.
- [x] 1.2 In the same trial, QA records how the window treats `window.open(..., "_blank")`, top-level navigation to another origin and `navigator.clipboard.writeText` with browser permissions off; state in design.md which mechanism of decision 5 is built, and verify each observation is backed by a captured log or screenshot in the change's evidence folder.
- [x] 1.3 (PM) Rewrite step 7 of `docs/roadmaps/dashboard-modernization.md` (table row, target-state "app" block and the step 7 outline) to the application-window plan with a link to this change, and verify every relative link in the file resolves.

## 2. Window and launch flow

- [ ] 2.1 Add the window host abstraction and its Photino implementation (title, icon file, `webview` folder under the data directory, library log off, certificate tolerance and browser permissions off) and the web view runtime check; verify with unit tests of the runtime check. The real window start is verified by QA in the final review.
- [ ] 2.2 Add window placement persistence in the data directory with the rules for missing screens; verify with unit tests for restore, maximized state, a saved screen that is gone and an unreadable placement file.
- [ ] 2.3 Implement the app mode: server and window in one process, the window on its own STA thread, closing the window stops the server and removes the lease and lock, failures go to an app log in the data directory. The trial's hidden `--app-window` option goes away, because the app mode becomes the default launch. Keep the library's notifications off, its own log off and the web view folder set (design decision 4); verify with tests using a fake window host that the listener and lock are released after close and after a startup failure.
- [ ] 2.4 Implement the default launch that holds the window (design decision 2): the command runs until the window is closed and exits 0; a failed start is printed and logged, and with the internal option of the Start menu entry it is shown in a message box that names the failure and the app log; and the runtime-missing fallback to a foreground server with the default browser. Verify with tests of the decision table (runtime present or missing, start succeeds, start fails with and without the internal option, using a fake for the message box) and that `--no-open` behavior is unchanged.
- [ ] 2.5 Record in the lock file whether the instance has a window and implement repeat launches (design decision 3): front the window, open the browser for a windowless instance, print only with `--no-open`, and exit at once in each case; verify with tests for all three cases, for a lock written without the new field, and that no connect token is issued when fronting.
- [ ] 2.6 Update the `worklog dashboard` help text, README and INSTALL for the window, `--no-open`, closing and repeat launches, and add the window host to `docs/architecture.md`; verify the documented commands that open no window behave as written against a Release build.

## 3. Links, clipboard and Start menu

- [ ] 3.1 Make outside links open in the default browser and block other schemes and navigation away from the dashboard (design decision 5): the authenticated `POST /api/open-external` call with its address filter, the interface using it for `openExternal` and the reader's links when it runs in the window, and the guard for other links in dashboard content. Verify with unit tests of the address filter and of the call's authorization, and with dashboard unit tests for `openExternal`, the reader link and the guard, in the window and in a browser. QA verifies in the real window, in the final review, that a ticket link opens the default browser and that no second window opens.
- [ ] 3.2 Make copy actions work in the window per the 1.2 result, keeping the existing manual fallback; verify with unit tests where the interface or the host changes. QA verifies in the real window, in the final review, that copying a ticket ID, a work item and a document link puts the text on the clipboard, with the evidence recorded.
- [ ] 3.3 Add the WorkLog `.ico` (from `favicon.svg`), set it as the executable's icon and write it to the data directory for the window; verify the package's `worklog.exe` carries the icon. QA verifies in the final review that the window and the taskbar show it.
- [ ] 3.4 Create the Start menu entry once per versioned installation (design decision 7) with the marker, the headless console-host target that starts the stable entry point with the internal option, the explicit icon, and the directory override for tests; verify with tests in a temporary directory for first launch, deleted entry, existing entry of the same name, `--no-open` and a non-installation build, and for the fields of the written entry. Document the entry in INSTALL, with the note that `worklog dashboard` from a terminal still works if the entry does not.

## 4. Package and acceptance

- [ ] 4.1 Refresh the lock files and third-party notices for the new dependency and verify `dotnet restore --locked-mode` passes and the package's file list equals the current allowlist.
- [ ] 4.2 Add the packaged window check to `tools/WorkLog.Smoke` (open, ready, front by second launch, close, listener and lock gone, Start menu override set) with a bounded timeout and captured logs, describe it in `docs/dashboard-validation.md`, and list it under a "Visible checks" heading in `.agents/profile.md`; verify it either runs in Validate or records why the runner cannot run it. QA runs it locally in the final review.
- [ ] 4.3 Run the full validation on the final tree: locked restore, Release build with no warnings, `dotnet test`, dashboard unit tests, both Playwright suites unchanged against the packaged executable, the update fixtures from PowerShell, and a mixed-version check that a dashboard from the previous payload is still reused correctly; verify every result is recorded with its log path.
- [ ] 4.4 Final review of the completed change by QA and the code analyzer, with the real-window checks of 2.1, 3.1, 3.2, 3.3 and 4.2: both reports on the final target, all findings triaged, no unresolved blocker.
- [ ] 4.5 Hand a development build to the user for a trial of the real window (a click on the real Start menu entry with no console showing, pinning to the taskbar, placement, outside links, copy, close and relaunch) and record the outcome; verify the user's acceptance is noted before the change is called complete.

## Workflow follow-up

- Mark roadmap step 7 done with the completion date.
- Archive the change after the user's acceptance and the workflow's archive preconditions.
