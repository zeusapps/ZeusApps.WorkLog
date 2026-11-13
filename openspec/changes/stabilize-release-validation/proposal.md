# Proposal

## Why

Every recent release was held up by its own Validate run. There were four failures across v0.4.0, v0.4.1 and v0.5.0, in three different tests. Each was a test-side timing race or a Windows teardown file lock, never a product defect. They first showed up on the slower `windows-latest` runner, because Validate effectively runs only at the release push and Playwright has no retries. Each failure got a one-off patch, so the next race surfaced at the next release.

## What Changes

- **CI-only Playwright retries.** On CI, browser suites retry a failed test once. Local runs keep `retries: 0`. A test that passes only on retry is reported as flaky in the Validate job summary and in the uploaded results, never hidden. A test that fails on every attempt still fails validation.
- **Shared fresh-result wait for list assertions.** One e2e helper waits until a filtered or refreshed list shows the new query's result, not the previous rows, before the test asserts or clicks. It replaces the per-test row-count waits and is applied to the known stale-view sites: the History ticket filter, copy-as-Markdown, Daily refresh, and the live-update reader/navigation cases (recorded flakes ORCH-018 and ORCH-019a), plus any site the local soak run finds.
- **Pre-tag local release check.** `docs/releases.md` requires running the packaged no-Node browser suite locally before tagging. It recommends pushing feature branches or opening pull requests, so Validate runs while the feature is in progress rather than only at release.
- **History keeps loaded pages across refreshes (product fix, user decision 2026-11-13).** The local soak caught `dashboard.spec.ts:670` failing because a History refresh discarded the page that "Load more" was loading. Any refresh, including a live update after an agent logs work, reloads only the first 50 rows, so pages the reader loaded collapse. A refresh now reloads at least as many rows as were shown, from one consistent snapshot. A "Load more" that overlaps a refresh is honoured once the refresh finishes, not dropped.
- The teardown retry from `8025ff7` stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-distribution`: the "GitHub validation and release pipelines" requirement gains bounded CI-only retries with visible flaky reporting, and a documented local packaged browser check before tagging.
- `work-dashboard`: the "Cross-process live dashboard updates" requirement states that a refresh keeps the History rows already loaded with "Load more", and that a "Load more" overlapping a refresh is not lost.

## Impact

- `dashboard/playwright.config.ts`: retries and reporters selected by the CI environment.
- `.github/workflows/validate.yml`: flaky-test summary and result upload for the browser steps.
- `dashboard/e2e/*.spec.ts`: new shared wait helper and its call sites.
- `docs/releases.md` and `docs/dashboard-validation.md`: release check and the flaky-reporting policy.
- `dashboard/src/app.ts` (History loading) and its unit specs: the pagination fix. The server and the timeline API are unchanged.
- Risk: retries can hide a real intermittent product bug. Reporting flaky tests, and failing on any test that fails every attempt, keeps that visible.
