# ANALYSIS-REV-002 current checks

```text
Command: npm test --prefix dashboard -- --include src/state/with-history.spec.ts --include src/dashboard-coordinator.spec.ts --include src/app.reliability.spec.ts
Exit: 0

Application bundle generation complete. [9.551 seconds] - 2026-12-06T18:12:37.441Z
Test Files  3 passed (3)
Tests       90 passed (90)
Duration    14.28s
```

Actual-store evidence is primary: the held saved-timezone response resolves after disposeSession and the test compares timezone, remembered timezone, timezone input, ticket, group, scale, range, from/to and evaluated date against the pre-disposal snapshot. Included reliability tests cover the valid-browser/server-rejected saved timezone and non-rejection failure policy; four standalone coordinator tests cover typed-browser startup/token/order behavior.

`git diff --check a304897 -- dashboard/src`: passed, exit 0, no output.

Before/after identity output is exactly equal: [identity.txt](identity.txt). The untracked coordinator and its new standalone spec are included.

No synthetic probe was adapted or rerun; historical probe/evidence remain unchanged. No real transport, server, default dashboard port or user process was used. Full unit suite and production build are developer-reported in DEV-005, not independently repeated in this bounded recheck. Browser, Context7, .NET/package acceptance were not run.
