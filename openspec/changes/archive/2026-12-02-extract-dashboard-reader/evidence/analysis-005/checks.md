# ANALYSIS-REV-005 evidence

Before/after product identity, independently observed with `./scripts/review-identity.ps1 -Baseline 8b2dee2 -Paths dashboard/src`:

```text
head=8b2dee2 baseline=8b2dee2 files=13 diff=3cec83498eef untracked=2/e395eef3d830
```

Focused command:

```text
npm test --prefix dashboard -- --include=src/state/with-reader.spec.ts --include=src/app.reader-position.spec.ts --include=src/app.reviews.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts
```

Observed exit 0:

```text
Test Files  5 passed (5)
Tests       131 passed (131)
Duration    16.38s
```

Added deterministic assertions cover failed-load/baseline focus capture release, invalidated queued restore cleanup, close during initial baseline, initial A completing after B, and authorization invalidation before initial baseline/auto-mark. Existing queued saved-position, unchanged reply, connected focus, foreground deferral and review failures remain in the executed suites.

ANALYSIS081 source ordering trace (not executed): adapter A attached -> load captures A -> HTTP response held -> detach cancels A and clears bridge -> response resolves -> saved presentation A receives a new scheduleLoadRestore despite detach. The analogous refreshOpenBaseline path retains A around its reads/get await. The correction's isCurrent predicates check document/selection/disposal identity, but not adapter attachment identity.

No idle/heap measurement, production build, browser or .NET check performed. DEV-014's fail-before and full-suite results remain attributed to the developer.
