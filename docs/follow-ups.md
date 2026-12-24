# Follow-ups

Work that a closed change left for later. Each section belongs to one change and links to its ledger.

## open-dashboard-in-app-window (closed 2026-12-24)

Ledger: [reports/ledger.md](../openspec/changes/archive/2026-12-24-open-dashboard-in-app-window/reports/ledger.md)

- **Installation fixtures in tests (ANALYSIS-009, part).** Three older copies of the installation fixture still exist in the tests. Move them to `FakeInstallation`.
- **Tests that fail now and then.** None was caused by this change:
  - `DashboardLiveCoordinatorTests.InjectedClockPromotesExactlyTheOneHundredTwentyNinthHintToOverflow` (a race in the test itself);
  - `DashboardLiveCoordinatorTests.SlowOpenSpecSourceDoesNotBlockIndependentJournalRevision`;
  - `DevInstallTests.RetireRefusesAPayloadWhoseExecutableIsRunningAndNeverStopsIt`;
  - `c06-realtime.spec.ts:138` in the Playwright suite.
- **Failed-start message from the Start menu entry.** The message suggests `--port`, which the entry cannot take. Give the entry its own advice.
- **Known limits of the window.**
  - A repeat launch in the moment the window closes may not open a new window.
  - The window's placement is not saved when the user logs off with the window open.
  - After a rollback to a version without the window, the Start menu entry does nothing until a version with the window is selected again.
  - A registered program that cannot start, or a `.md` file with no program for the "system" editor preset, is not reported to the user.
- **Not verified.** Windows 10, a machine without the WebView2 runtime (covered only by tests and a simulated check), and a link opened with no browser running were not tried by QA; the user tried the last one on their machine.
