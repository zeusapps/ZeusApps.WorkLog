# ANALYSIS-REV-001 checks

Target: dashboard/src at head/baseline a304897, tracked diff f2c8c4e38fa8, untracked manifest dd8dd38357cd. Full identity: [identity.txt](identity.txt).

- `npm test --prefix dashboard`: passed, exit 0. Captured completion: Test Files 43 passed (43); Tests 546 passed (546); Duration 11.89s. No browser server used.
- `npm run build --prefix dashboard`: passed, exit 0. Application bundle generation complete, 4.046 seconds; output `dashboard/dist/dashboard`.
- `git diff --check a304897 -- dashboard/src`: passed, exit 0, no output.
- `node openspec/changes/extract-dashboard-shell/evidence/analysis-001/lifetime-probe.cjs`: passed reproduction assertions, exit 0; actual source-derived state transitions confirm ANALYSIS-001. This pass confirms the defect, not satisfaction of the lifetime requirement.
- Identity script before/after: exact equality including actual untracked coordinator source.
- `codex --version`: codex-cli 0.174.0. Runtime-resolved model ID unavailable; assigned role model gpt-6.1-sol.
- Browser, Context7 and .NET/package acceptance: not run here. Existing browser and Context7 escalation was user-aborted; no retry or fallback performed.

Probe environment: repository-local TypeScript transpilation in an isolated Node VM; actual coordinator and withHistory method source, with synthetic framework dependency injection/state hooks and deferred API calls. Date helpers are deterministic stubs. It isolates the lifetime publication boundary and does not claim full Angular or browser coverage. No listener/server or process remains running.
