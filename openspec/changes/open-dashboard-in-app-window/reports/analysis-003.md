# Analysis report: open-dashboard-in-app-window / Analysis 3

## Review target

- Reviewer / role: crew:code-analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent / claude-opus-5-6
- Date: 2026-12-24T09:55Z
- Change root / assignment: `openspec/changes/open-dashboard-in-app-window` / Analysis 3 (recheck of ANALYSIS-021 and 023, and the documentation part of 022)
- Task and requirement references: [tasks](../tasks.md) 3.1; `openspec-browser`, scenario "the chosen editor is not installed"
- Scope and relevant neighboring paths: `src/WorkLog/Dashboard/ShellOpener.cs`, `tests/WorkLog.Tests/Dashboard/ShellOpenerTests.cs`, `tests/WorkLog.Tests/Dashboard/OpenExternalTests.cs`, `docs/installation.md`, `docs/architecture.md`; the callers in `DashboardEnvironment.cs` and `EditorLauncher.cs`
- Baseline commit: `582dbbf`
- Implementation identity: `head=098f0a7 baseline=582dbbf files=54 diff=2becd8c1239e untracked=30/4d211c8834c4`
- Before/after identity: the same summary line before and after
- Prior reports / rechecked findings: [Analysis 2](analysis-002.md): ANALYSIS-021, 022, 023

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Choice of the route | Inspection of the code, the callers and the tests | `ShellOpener.cs:16-61`, `EditorLauncher.cs:53-60` | ANALYSIS-021 verified |
| Wait and abandoned thread | Probe with the reviewed source and a COM call that does not answer | [probe log](../evidence/analysis-003-blocked-call-probe.log) | ANALYSIS-023 verified |
| Test runs | The developer's logs in `artifacts/build7/` | No build warnings; 572 of 572 passed in both runs | Suites not repeated |

## Findings

### ANALYSIS-041: The test for a missing program cannot fail when Explorer is called

- Severity: suggestion
- Related task / requirement: 3.1; ANALYSIS-021
- Locations: `tests/WorkLog.Tests/Dashboard/ShellOpenerTests.cs:26-32`
- Observation: the fake Explorer route reports a wrong call with `Assert.Fail`. `ShellOpener.Open` catches every failure of that route and goes on to the direct call, which throws the expected failure. So this test also passes when the check for a program is removed. The separate test of `HasProgram` does not cover the choice.
- Proposed improvement and benefit: record the calls of the Explorer route in a list and assert that it is empty. The test then protects the fix.
- Behavior-preservation risks: none for the product
- Evidence type: source observation
- Verification / measurement plan: the test fails when `hasProgram` is ignored
- Relationship: concerns the test of the fix of ANALYSIS-021

## Re-verification

Corrected target of every row: `files=54 diff=2becd8c1239e untracked=30/4d211c8834c4`.

| Finding ID | Independent evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-021 | An address whose scheme has no key under `HKEY_CLASSES_ROOT` skips Explorer and takes the direct call. Its failure leaves `ShellOpener`, and `EditorOpener` turns it into "Could not open Cursor. Choose another editor." A drive letter and a network path are not taken for a scheme. The scenario holds again for an editor that is not installed. Not tried with a real shell call, because it could open a window. | verified |
| ANALYSIS-023 | With a call that never answers, the caller got the failure at the limit, no direct call ran, and the process ended 0.5 seconds later in the probe. A host test covers the request and the server stop. | verified |
| ANALYSIS-022 (documentation) | The new sentence in `docs/installation.md` matches the endpoint: `http` or `https` only, only with a window, behind the same session and origin checks. | verified for the documentation; the spec text is still open |

The abandoned thread: it is a background thread, so it does not hold the end of the process. When Explorer answers late, the thread ends, and its objects are released as in the normal case. When Explorer ends, the call fails and the thread ends too. While Explorer hangs, each further click leaves one more waiting thread, which is bounded by the user's clicks.

## Steady-state cost and bounds

| Question | Component | Evidence type | Answer |
| --- | --- | --- | --- |
| External tools | The call to Explorer | measured | It now has a limit of 10 seconds. The direct call has none, as before the change. |
| State with no bound | Waiting threads | source observation | One for each click while Explorer hangs; they end with Explorer's answer or with the process. |

The other questions are not affected by the fixes.

## Assessment and limitations

Both fixes are correct and small. The known rest stays as recorded: a registered program that cannot start, and a file with no program for the "system" preset, are not reported.

Not performed: a real browser or editor, and a real hung Explorer.

Writes: this report and `evidence/analysis-003-blocked-call-probe.log`. No process of this analysis is left.
