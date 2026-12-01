# ANALYSIS-REV-006 evidence

Product identity before/after, independently observed using `./scripts/review-identity.ps1 -Baseline 8b2dee2 -Paths dashboard/src`:

```text
head=8b2dee2 baseline=8b2dee2 files=13 diff=ae30c449aa2b untracked=2/017419e9e3c0
```

Focused command:

```text
npm test --prefix dashboard -- --include=src/state/with-reader.spec.ts --include=src/app.reader-position.spec.ts --include=src/app.reviews.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts
```

Observed test result:

```text
Test Files  5 passed (5)
Tests       133 passed (133)
Duration    8.62s
```

Independent source observations: saved adapter accesses and callback predicates now require object identity and attachment generation. Attach/detach/dispose advance generation. The original owner remains available only for releasing its exact capture. Stale host document work completes the render count without scheduling restoration; valid data publication is independent of host lifetime.

Current regression assertions: held document response across A-to-B replacement does not schedule A and leaves B's one active baseline capture intact; flushing B's callback releases it. Held baseline response across detach/reattach of the same A object does not call old-generation currentScrollTop or scheduleBaselineRestore. Both check settled pending render state. Existing no-host, root disposal, failed/stale capture cleanup and initial baseline invalidation tests also run in these suites.

No performance measurement, production build, browser or .NET check performed. Fail-before and full 512-unit results are attributed to DEV-016.
