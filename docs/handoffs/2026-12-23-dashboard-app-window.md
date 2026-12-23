# Handoff: dashboard app window (roadmap step 7)

Captured on 2026-12-23. It records where the dashboard modernization stands, what was decided for step 7, and what to do next. It contains no implementation.

## State

- Roadmap steps 1 to 5b are done and archived; see the [roadmap](../roadmaps/dashboard-modernization.md). `App` is a 10-line root, state is one `AppStore`, and each view has its own component and styles.
- Step 6 (routed views) is skipped unless asked for: it is optional and nothing needs it.
- Step 7 is planned as the change [`open-dashboard-in-app-window`](../../openspec/changes/open-dashboard-in-app-window/proposal.md). Its four planning documents are written and validate. Nothing is implemented, and the plan has not been reviewed by the owner yet.
- A maintenance fix was committed and pushed on `main` (`11e287e`): the lock files follow SDK 10.0.116, `global.json` names that SDK, the README says how to refresh after the next SDK patch, and the roadmap has the 5b row and working links.

## Validation

On the tree of `11e287e`, locally: locked restore, Release build without warnings, 500 .NET tests, 555 dashboard unit tests, the dashboard production build, 61 packaged browser acceptance tests without a rerun, the update smoke check, and the update fixtures from PowerShell all passed. This was the first full run on the split code.

Not confirmed when this was written:

- **The Validate workflow on GitHub** for `11e287e` was still running. The run before it failed at the locked restore, before any test, so no CI run has yet covered the split code. Check it first: `gh run list --limit 3`.
- **A clean `npm ci`**, which only CI does.

Known and left alone: `scripts/package-update-fixtures.ps1` fails when started from Git Bash (the hidden-console check exits without writing its report) and passes from PowerShell, which is what CI uses. `docs/mcp-validation.md` already notes this from 2026-10-29.

## Decisions for step 7

The earlier plan, an installable web app with a service worker, is dropped. It could not start the server, could serve a stale interface, and was bound to one port. The approach of the owner's ZeusApps.Git project replaces it: the program starts its local server and shows the interface in its own desktop window (Photino on WebView2).

Decided by the owner:

1. `worklog dashboard` opens the app window, not a browser tab.
2. Nothing is shared with ZeusApps.Git as a project or package; the few window-host files are copied and adapted.
3. Windows only.
4. The project has no pull requests. Small fixes are committed on `main` and pushed there.

Proposed in the plan and still to be confirmed in review:

- The default launch returns once the window's dashboard is running, so the terminal is free. Closing the window stops the dashboard.
- `--no-open` keeps today's foreground server without a window or browser. Both browser test suites use it and stay unchanged.
- A second launch brings the window to the front, through the existing lock file and signed launch call.
- Outside links open in the default browser.
- A "WorkLog" Start menu entry is added once per installation.
- Without the WebView2 runtime the command falls back to today's browser behavior.

Two points in the plan differ from ZeusApps.Git and deserve attention in review:

- **The window lives inside the existing `worklog.exe`**, not in a separate desktop program. A second self-contained program would add about 100 MB and a new package file, and `application-distribution` keeps the package file list unchanged. ZeusApps.Git does not publish its window program as a single file, so this combination is untested. Task group 1 is a small trial in a real package; if the window library does not load that way, work stops for a decision.
- **The Start menu entry starts a console program** (the launcher), so a minimized console appears for a moment before the window opens. Removing that needs a GUI launcher, and the launcher does not update itself, so it was left out.

## Next steps

1. Confirm the Validate run for `11e287e` passed. If it failed, read the failed step's log before anything else.
2. Review the plan, in particular the two points above. Revise it if the owner wants the window in a separate program or wants the terminal to stay attached.
3. When the owner asks to apply the change, start with task group 1 (the trial) and stop for a decision if it fails.
4. Keep review cost down: the plan sets two review milestones and no visual comparison matrix, because the dashboard's markup and styles do not change. The four changes before it needed 15 to 26 review reports each, against 3 to 5 for the first steps.

## Smaller follow-ups, not planned

- About 5,500 lines of `app.*.spec.ts` still test through the root `App`; `app.reliability.spec.ts` alone has 2,174 lines. Retarget them when a view's tests get in the way, not before.
- `state/with-reader.ts` (693 lines) is the largest store slice.
- `openspec validate --strict` fails on the new change with one warning: the rewritten "Local dashboard lifecycle" requirement is longer than 500 characters, as the current one already is. Splitting it would be its own change.
- The work journal accepts an entry only with a change or a ticket, so the maintenance fix has no journal entry.
