# ANALYSIS-REV-004 evidence

Product identity before and after independent review:

```text
head=8b2dee2 baseline=8b2dee2 files=13 diff=ed67f0aa2658 untracked=2/15d7d8087c0c
```

Command (repository root):

```text
npm test --prefix dashboard -- --include=src/state/with-reader.spec.ts --include=src/app.reader-position.spec.ts --include=src/app.reviews.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts
```

Observed terminal result, exit 0:

```text
Test Files  5 passed (5)
Tests       126 passed (126)
Duration    10.23s
```

This verifies the existing selected assertions, not the two new source-observed finding scenarios. No heap/idle benchmark was run.

Documentation commands, both successful outside sandbox:

```text
npx ctx7@latest library "@ngrx/signals" "SignalStore protected state custom feature withHooks onDestroy root providedIn lifecycle"
npx ctx7@latest docs /ngrx/platform/21.1.1 "SignalStore protected state custom feature withHooks onDestroy root providedIn lifecycle"
```

Selection: official NgRx repository, High reputation, matching pinned 21.1.1 version. Retrieved lifecycle documentation describes withHooks factory and onDestroy signatures used by the target. No new API assumption required.

Client version probe returned `codex-cli 0.172.0`. It also emitted local temporary alias cleanup/permission warnings; personal paths are omitted. No operation depended on alias creation.

Source trace for ANALYSIS061: focus capture inserts map entry -> request errors or is superseded -> no restore scheduled, or queued restore returns before token deletion -> entry survives until application detach/disposal clears map. Close only invalidates document epochs.

Source trace for ANALYSIS062: A document response starts initial baseline read -> close clears baseline or B finishes opening -> A baseline response passes application-disposal-only guard and patches baseline -> A outer load notices stale document epoch too late. This is a source-derived ordering trace, not an executed reproduction.
