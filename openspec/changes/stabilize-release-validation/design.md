# Design

## Context

- Validate runs on `windows-latest`, which runs the dashboard unit suite, then .NET tests, then the packaged no-Node browser suite (`npm run test:e2e`, `WORKLOG_DASHBOARD_NO_NODE=true`), then the mixed-version fixtures. Release runs only after Validate.
- `dashboard/playwright.config.ts` runs serially (`workers: 1`) with no `retries`, using the `list` and `html` reporters, with traces kept on failure. One `webServer` owns a shared fixture. Daily real-write scenarios create their own disposable fixture/server contexts (archived change `improve-dashboard-reading-and-reliability`).
- CI history: `diff.timeout.spec.ts` (module mocking, fixed in `b01902c`); `dashboard.spec.ts:1029` stale ticket rows, which failed twice (fixed in `6dacce7` by adding per-test `toHaveCount`); and the packaged Daily teardown `EPERM` on `e_sqlite3.dll` (fixed in `8025ff7` by retrying cleanup). Recorded but unattributed: ORCH-018 (live reader paused state) and ORCH-019a (Next change disabled), whose likely causes ANALYSIS-701 and ANALYSIS-702 were fixed and verified.
- The local soak run from 2026-11-13 (5 packaged and 3 fixture runs) is the current baseline. Its results are recorded in `tasks.md` 1.1.

## Goals / Non-Goals

**Goals:**
- A single, rare test-side race no longer blocks a release, but it stays visible by name.
- Stale-view races are fixed with one reusable wait instead of per-test patches.
- Validation failures surface before release day.

- History keeps the rows a reader loaded across refreshes, and "Load more" is not lost to an overlapping refresh (ORCH-001).

**Non-Goals:**
- No server or timeline API changes. The only product change is History loading in the dashboard. No change to Playwright timeouts, workers or serial mode.
- No root-cause work on the Windows DLL lock. The `8025ff7` cleanup retry stays.
- No new CI matrix or runner type, and no scheduled soak workflow.

## Decisions

1. **CI-only fresh rerun of the packaged browser step (revised 2026-11-13, user decision after ORCH-002).** Playwright `retries` stays at 0 everywhere. The serial tests build on shared fixture state, so a per-test or per-group retry cannot pass (DEV-001 measured 24 cards where 3 were expected). On CI only, if the packaged browser run fails, the workflow runs it once more from a fresh fixture, with a new server and fresh fixture data, keeping the first run's JSON report. This costs about 2.5 minutes, and only when something failed. Local runs never rerun, so new races are still found locally. The earlier per-test retry and the `retries: 0` opt-out on the serial group are removed.
2. **Flaky tests are reported, not hidden.** Add a JSON reporter on CI (`test-results/report.json`). A small `pwsh` step after the browser step (`if: always()`) compares the first-run and rerun reports. Tests that failed first and passed on the rerun are listed as flaky, and tests that failed in the final run are listed as failed, in `$GITHUB_STEP_SUMMARY`. The existing artifact upload includes the JSON. Keep the `list` and `html` reporters. Rejected alternative: a third-party summary action, which adds a supply-chain dependency for a few lines of script.
3. **Rerun safety.** The rerun must start from a fresh fixture: a new server process and a regenerated fixture data directory, with the first run's artifacts preserved under a separate path. It must not reuse the first run's server or its leftover journal. Splitting the serial group into independent fixtures was considered and rejected as a large harness rework (ORCH-002).
4. **One fresh-result helper.** Add `e2e/helpers` (or the existing helper module, if there is one) with `expectFreshRows(locator, expectedCount)` or an equivalent. It waits for the new result's observable state, such as row count or a value the stale view cannot match, before the caller makes strict-mode assertions or clicks. Replace the existing ad-hoc `toHaveCount` guards from `6dacce7` with it, and apply it to every site that acts on a list right after a filter, refresh or live update. Candidate sites: the History ticket filter, copy-as-Markdown, Daily refresh, and the live reader and navigation cases in `c06-realtime.spec.ts` for ORCH-018 and ORCH-019a. Sites the soak run found are added to the list in 1.1.
5. **Release procedure.** In `docs/releases.md`, step 2 explicitly requires a passing local packaged no-Node browser run before tagging. It also recommends pushing the feature branch or opening a pull request (Validate already triggers on `pull_request`), so CI runs during feature work. `docs/dashboard-validation.md` describes the retry and flaky-reporting policy.
6. **History pagination survives refresh (ORCH-001).** Today `loadHistoryNow` (`dashboard/src/app.ts`) shares one `historyEpoch` between "Load more" and refreshes, and a refresh always requests only the first page. A refresh in an unchanged scope instead remembers how many rows were shown. It fetches the first page with a new snapshot, then follows `nextOffset` under that snapshot until it covers that count or the journal has no more rows, and applies all of it as one result. This is a bounded number of pages and is all client-side, because the API has no page-size option. A "Load more" that is superseded by a refresh is not dropped: it is re-issued once from the refreshed snapshot after that refresh is applied. Changing scope (repository, ticket, range, focused day) resets to the first page, as it does today. The `:670` e2e test keeps its plain assertions and is not wrapped in the fresh-result helper. Add a unit regression that fails on the current code for each new scenario. Rejected alternative: a server-side `limit`, which changes the API contract for a dashboard-only concern.

## Risks / Trade-offs

- A retry hides a real intermittent product bug → the flaky name appears in every job summary, and a flaky entry is triaged like a failure in the next change. The spec forbids hiding it.
- A non-idempotent test passes or fails for a different reason on retry → decision 3 audits these tests and opts them out.
- A refresh of a deeply paged History issues several page requests → this only happens when the reader has already loaded that many pages, and it replaces the current silent collapse.
- The helper can be applied too broadly and mask a real stale-render defect → the helper waits for the new result's data, not for time, so a view that never updates still fails.
