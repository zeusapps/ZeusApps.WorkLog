# Analysis report: open-dashboard-in-app-window / Analysis 2

## Review target

- Reviewer / role: crew:code-analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent / claude-opus-5-6
- Date: 2026-12-24
- Change root / assignment: `openspec/changes/open-dashboard-in-app-window` / Analysis 2 (recheck of fix round 1)
- Task and requirement references: [tasks](../tasks.md) 2.1, 2.3, 2.5, 3.1, 3.3, 3.4, 4.2; [spec delta](../specs/work-dashboard/spec.md)
- Scope and relevant neighboring paths: all 54 changed and untracked paths outside `openspec/`, read for the assigned findings; the main specs `work-dashboard` and `openspec-browser`
- Baseline commit: `582dbbf`
- Implementation identity: `head=0813ef7 baseline=582dbbf files=54 diff=162ee9b7d664 untracked=30/0315a65173ab`
- Before/after identity: the same summary line before and after
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md): ANALYSIS-001, 003, 005 to 009

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| `ShellOpener` | Inspection; own probe with the reviewed source behind the packaged launcher | [probe log](../evidence/analysis-002-shell-opener-probe.log) | Works as intended. New findings 021 and 023. |
| Other fixes | Inspection of code, tests, documentation and leftovers; the developer's logs | `artifacts/build6/`: the last build has no warnings, the last test run passed 566 of 566 | Suites not repeated |

## Findings

### ANALYSIS-021: An editor that is not installed is no longer reported

- Severity: warning. It breaks a scenario of a main spec, so I recommend to treat it as blocking.
- Related task / requirement: `openspec-browser`, open in editor, scenario "the chosen editor is not installed": the dashboard reports that the editor could not be opened and suggests another preset
- Locations: `src/WorkLog/Dashboard/ShellOpener.cs:11,21-33`; `src/WorkLog/Dashboard/EditorLauncher.cs:15,54-59`
- Observation: before the fix, the direct shell call failed for a scheme with no program, and the user read "Could not open Cursor. Choose another editor." Now Explorer accepts the request and gives no result, so the interface reports success. The tests still pass, because their launcher is a fake that fails. This is a part of the known cost of the fix that is not only a cost: it is required behavior.
- Proposed improvement and benefit: a result cannot be had from this route, because `ShellExecute` of the shell object returns none. A check before the call is cheap. When the target is an address whose scheme has no key under `HKEY_CLASSES_ROOT`, skip Explorer and use the direct call, which reports the failure as before. This is about three lines and covers VS Code, Cursor, `http` and `https`.
- Behavior-preservation risks: a program that was removed but left its key is still not reported. A Markdown file with no program is not covered either; Explorer handles that case itself.
- Evidence type: source observation; the lookup is measured at 0.2 ms
- Verification / measurement plan: a unit test in which a scheme that is not registered goes to the direct call and never to Explorer
- Relationship: caused by the fix of ANALYSIS-001

### ANALYSIS-022: The main spec forbids the open-external call

- Severity: warning
- Related task / requirement: 3.1; `work-dashboard`, "Local data access boundary"
- Locations: `openspec/specs/work-dashboard/spec.md:146`; the change's `specs/work-dashboard/spec.md`, which does not modify this requirement
- Observation: the requirement says that the service's only local launch operation is opening a contained document in an editor preset. `POST /api/open-external` is a second one, and its address comes from the page. After the archive, the main spec would hold two rules that contradict each other. Analysis 1 missed this.
- Proposed improvement and benefit: add the requirement to the delta as modified, and name the second operation: an `http` or `https` address, only for an instance with a window, under the same session and origin checks. The security paragraph of `docs/installation.md` needs the same sentence.
- Behavior-preservation risks: none, text only. The planning files are the PM's, and the wording needs the user's confirmation.
- Evidence type: source observation
- Verification / measurement plan: strict validation of the change
- Relationship: none

### ANALYSIS-023: A slow Explorer holds the request and the end of the program

- Severity: warning
- Related task / requirement: 3.1; "Dashboard launch modes"; add-on `steady-state`
- Locations: `src/WorkLog/Dashboard/ShellOpener.cs:42-55`
- Observation: `thread.Join()` has no limit, and the thread is a foreground thread. While Explorer does not answer, for example because it hangs or shows its own error box, the request waits. When the user then closes the window, the server's stop waits for that request, by default up to 30 seconds, and the lease is held for that time. After that the foreground thread still keeps the process alive, with no window, until Explorer answers.
- Proposed improvement and benefit: set `IsBackground = true` and give `Join` a limit of about 10 seconds. After the limit, return as after a normal request. Do not use the direct call then, because the address could open twice.
- Behavior-preservation risks: none in the normal case, which took 0.5 seconds in the probe
- Evidence type: source observation for the wait; that Explorer's error box holds the call is a hypothesis
- Verification / measurement plan: a unit test of the wait with a fake that never returns
- Relationship: caused by the fix of ANALYSIS-001

## Re-verification

Corrected target of every row: `files=54 diff=162ee9b7d664 untracked=30/0315a65173ab`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-001 | Own probe: the program that the helper opens has Explorer as its parent and stays after the launcher ends. All three callers use the helper. Details below. A real browser is not tried. | verified for the mechanism; the window run still owes a real browser |
| ANALYSIS-003 | The options, the refusals, the rules file, its tests and the linked file in the test project are gone. The port 47831 is still excluded, and the real Start menu is still compared before and after. The documentation matches. | verified |
| ANALYSIS-005 | The host tests of both classes start with no checkout. The developer's three runs show no failure in them. | verified |
| ANALYSIS-006 | One event is left. It needs a status below 400, and a new test covers a refused first request. | verified |
| ANALYSIS-007 | `/health` gets the window flag from the host, and a test asserts it. | verified |
| ANALYSIS-008 | The three platform checks are gone. The icon path comes only from `AppIcon.Ensure`. | verified |
| ANALYSIS-009 (fake window) | `FakeWindow` is gone. `BrowsingWindow` has the counter and the failure. | verified |

`ShellOpener` in detail:

- **Route:** the class ID of the shell windows object and the arguments for the desktop window are right. The calls are late bound, so no interface ID and no member order can be wrong.
- **Threads:** each call runs on its own single-threaded-apartment thread. It touches neither the window's thread nor the state of the request thread.
- **Release:** no object is released by hand. After 60 uses the handle count was the same as after the first ones once the garbage collector had run, so nothing leaks.
- **What reaches Explorer:** one string, with no arguments and no verb. For an address it is the canonical form from `ExternalAddress`; for the editor it is the contained file or the address that the server builds; for the default browser it is the server's own address. A path with a space, a comma, `&` and `%20` arrived unchanged, with no arguments.
- **Fallback:** any failure before Explorer takes the request leads to the direct call, which reports its own failure. With no Explorer running, the old problem of ANALYSIS-001 remains; this is a known limitation.

## Steady-state cost and bounds

| Question | Component | Evidence type | Answer |
| --- | --- | --- | --- |
| State with no bound | `ShellOpener` | measured | None: handles and threads stay level after garbage collection. |
| External tools | Explorer, through the desktop's shell object | source observation | The call has no time limit: ANALYSIS-023. |

The other questions are not affected by the fixes.

## Assessment and limitations

The fix of ANALYSIS-001 is the right route. Findings 021 and 023 are small corrections in the same file. Finding 022 is a planning text.

Not performed: a real browser or editor, the foreground of the browser, a session with no Explorer, and Explorer's behavior for a scheme with no program, because each could open a window. ANALYSIS-002 stays open for the window run.

Writes: this report and `evidence/analysis-002-shell-opener-probe.log`. The probe files are in a temporary folder outside the repository. No process of this analysis is left.
