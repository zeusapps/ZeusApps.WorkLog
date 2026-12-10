# QA-REV-006 checks

- Scoped source identity before and after: `head=93eb3a6 baseline=93eb3a6 files=20 diff=b3f795593f50 untracked=3/4690728ac224`; all three component hashes and tracked diff hash matched.
- `npm test --prefix dashboard` -> 44 files, 554 tests passed in 16.11 seconds.
- Final Release build: parent-reported `dotnet build -c Release --no-restore` -> passed with 0 warnings and 0 errors.
- Final Release fixture: `artifacts/shell-final-001/app/worklog.dll`, SHA-256 `32CF036EE620C96271DAE529B495081D36D552AEAC79080975CA7547DB81B02A`.
- Unchanged browser suites: `WORKLOG_DASHBOARD_EXECUTABLE=<final DLL>`, `WORKLOG_DASHBOARD_TEST_PORT=47964`, `npm run test:e2e --prefix dashboard` -> 61 passed, exit 0, 4.5 minutes. This ran against an isolated synthetic fixture and a framework-dependent Release DLL; it was not a standalone packaged build.
- The standalone realtime repeat and additional runtime probes remain pending triage of ANALYSIS-041/042 per orchestrator direction. The full browser run already included the realtime suite.
- Source checks: `App` composes only `RouterOutlet` and `DashboardShell`; shell template keeps reader and detail siblings outside readiness/search/view conditions; the shell has one document keyboard listener and detail-first dispatch. Baseline global max-width-850 `.sidebar-label` hide now applies only to shell labels under component encapsulation, leaving reader task-reference label visible at that width (ANALYSIS-041).
- Source search confirms `trackChange` and `loadOngoing` have no caller; the `loadHistory` wrapper is only called by `focusHistoryDay` (ANALYSIS-042).
