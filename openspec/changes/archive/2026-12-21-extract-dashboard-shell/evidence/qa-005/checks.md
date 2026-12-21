# QA-REV-005 checks

## Baseline subject

- Pinned executable: `artifacts/shell-baseline/app/worklog.dll`.
- SHA-256 verified before execution: `76F6C89D8213A66BC6EEE19E7D77B5D3A40174EE58EFF65FD6F710D3A419612F`.
- Browser suites: `WORKLOG_DASHBOARD_EXECUTABLE=<pinned DLL>`, `WORKLOG_DASHBOARD_TEST_PORT=47962`, `npm run test:e2e --prefix dashboard` -> 61 passed, exit 0, 4.3 minutes. Captured raw logs are ignored under `artifacts/shell-resume/qa-005/`.
- Dashboard units at unchanged coordinator checkpoint: 44 files / 553 tests passed (DEV-010 handoff; developer-reported, not independently rerun in this review).

## Harness checks

- `node --check` on `capture-shell.mjs`, `capture-shell-cleanup.mjs`, and `capture-shell-paths.mjs` -> passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-cleanup.test.mjs` -> passed, including the controlled hard-deadline path, ordered cleanup, failure evidence, and fixture removal.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-paths.test.mjs` -> passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell.mjs baseline-001` -> failed during the first requested state (`ongoing/dark/1440`): role locator timeout after 12 seconds. The failure record is [capture-failure.txt](../baseline-001/capture-failure.txt). The integrated deadline path was not reached by this short run.
- No baseline screenshot or manifest was produced. The owned capture fixture was removed by `finally` cleanup.

The exact browser-suite stdout/stderr and capture supervisor logs remain in ignored validation output; no raw path or session value is copied here.
