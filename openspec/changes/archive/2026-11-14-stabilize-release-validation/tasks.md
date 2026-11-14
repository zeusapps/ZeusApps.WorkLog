# Tasks

## 1. Baseline

- [x] 1.1 Record the 2026-11-13 local soak results (5 packaged no-Node and 3 fixture runs on `afbef7e`): pass/fail per run, the title and line of each failing test, and the log path. Add every failing site to the candidate list in design decision 4.
  - Packaged: 4 of 5 passed (60/60, 139–160 s). Run 4 failed at `dashboard.spec.ts:670` (History "Load more", 50 of 74 rows, with 42 tests not run). That is a product race, ORCH-001 (task group 3A), so it is not a helper site.
  - Fixture: 2 of 3 passed (60/60, 203–212 s). Run 2 failed at `dashboard.spec.ts:1546` (reader rail: `scrollTop` stayed 0, not above 400, after returning to `design.md`, with 24 tests not run). A live catalog/review refresh and a document re-read about 1.2 s after the return point to a product race, ORCH-003 (task group 3B), so this is not a helper site either.
  - Logs: the session scratchpad `soak-20261113-081954/` (summary.txt, per-run logs, results with traces).
  - Neither failure is a stale-rows test race. The helper candidates stay those in design decision 4.

## 2. CI retries with visible flaky reporting

- [x] 2.1 In `dashboard/playwright.config.ts`, set `retries` to 1 when `CI` is set and 0 otherwise. Add a JSON reporter writing `test-results/report.json`, keeping `list` and `html`.
- [x] 2.2 Audit retry safety under the `dashboard.spec.ts` serial group (design decision 3, ORCH-002). Make each rerun safe, or narrow the serial group, or opt it out with `retries: 0` and a stated reason. Record the measured duration of a CI-mode rerun. (Done: a group rerun cannot pass, with 24 cards where 3 were expected; superseded by 2.5.)
- [x] 2.3 In `.github/workflows/validate.yml`, after the packaged browser step (`if: always()`), write the flaky and failed test names from the JSON report to `$GITHUB_STEP_SUMMARY`. Make sure the JSON is part of the uploaded artifact.
- [x] 2.4 Verify locally: with `CI` unset, a deliberately failing probe test fails without a retry. With `CI=true`, a probe that fails once and then passes is reported as flaky and the run passes, and a probe that always fails fails the run. The summary script lists the flaky probe. Remove the probe afterwards. (Superseded by the 2.5 probes, verified in qa-001.)

- [x] 2.5 (revised design decisions 1–3) Replace the per-test retry with a CI-only fresh rerun of the packaged browser step. Set Playwright `retries` to 0 everywhere and remove the serial-group opt-out. The workflow reruns the packaged run once from a fresh fixture, keeping both JSON reports. The summary script reports first-run failures that passed on the rerun as flaky, and final-run failures as failed. Verify with probes: with `CI` unset, no rerun; with `CI=true`, a probe that fails once leads to a passing rerun and is reported as flaky; a probe that always fails leads to a failed rerun and fails the step. Remove the probes afterwards.

## 3. Shared fresh-result wait

- [x] 3.1 Add the fresh-result helper (design decision 4) and replace the `6dacce7` ad-hoc row-count guards with it.
- [x] 3.2 Apply the helper to every candidate site from design decision 4 and task 1.1 where a strict assertion or click follows a filter, refresh or live update.
- [x] 3.3 After 3A and 3B, run the fixture e2e suite three times and the packaged no-Node suite three times locally with `CI` unset. All runs must pass, with no test failing.

## 3A. History pagination across refreshes (ORCH-001)

- [x] 3A.1 Implement design decision 6 in the dashboard History loading: a refresh in the same scope reloads at least the shown row count from one snapshot; a "Load more" superseded by a refresh is re-issued from the refreshed snapshot; a scope change resets to the first page.
- [x] 3A.2 Add unit regressions that fail on the current code: a refresh after "Load more" keeps 74 or more rows; "Load more" overlapping a refresh ends with page 1, then page 2 of the new snapshot, with no duplicates or gaps; a scope change resets to the first page; a refresh never mixes snapshots.
- [x] 3A.3 Add a browser case: after "Load more", another process records work and History still shows at least the loaded rows, including the new item. Keep the `:670` assertions unwrapped.

## 3B. Reader position across live refreshes (ORCH-003)

- [x] 3B.1 Confirm the cause of the `:1546` failure with a deterministic reproduction: return to a document whose position was saved, and have a live document or catalog refresh land before or just after the position is restored. Read the dashboard reader position save/restore and document refresh paths first. If the cause is not product-side, stop and report the evidence instead of fixing.
- [x] 3B.2 If confirmed, fix it under the existing openspec-browser requirement ("Refresh SHALL preserve the selected document and reading position"). Make sure a position of 0, saved before the restore, cannot overwrite the saved position. Add a regression that fails on the current code. Keep the `:1546` assertions unwrapped.

- [x] 3B.3 (ORCH-003, round 2 of 2, user decision 2026-11-13) Keep the baseline-race fix. Add temporary timing instrumentation around reader position save, restore and document refresh, and run the full fixture suite at most 5 times. If the failure is caught, fix its cause with a regression that fails before the fix. If not, remove the instrumentation and report it as a known intermittent issue with the evidence.

## 4. Release procedure docs

- [x] 4.1 Update `docs/releases.md`: a passing local packaged no-Node browser run is required before tagging, and pushing feature branches or opening pull requests is recommended so Validate runs before release.
- [x] 4.2 Document the CI retry and flaky-reporting policy in `docs/dashboard-validation.md`.

## 5. Completion

- [ ] 5.1 Push a branch or open a pull request with the user's authorization, and confirm the Validate run passes and shows its flaky summary (an empty one counts).
  - 3.3 result (2026-11-13): on the new code, packaged 3/4 and fixture 4/4 full runs passed. The one failure is ORCH-005 (the announcer clears "Live"), which predates this change and is outside the changed code. The user accepted it as a known issue, deferred to a follow-up.
