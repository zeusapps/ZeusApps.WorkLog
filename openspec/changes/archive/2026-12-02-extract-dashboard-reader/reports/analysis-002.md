# Analysis report: extract-dashboard-reader / 002

## Review target

- Reviewer / role: Codex subagent / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / subagent / role-configured `gpt-6.1-sol`, high reasoning; a separate resolved runtime model identifier is unavailable.
- Date: 2026-11-30T20:01:31Z.
- Change root / assignment: `openspec/changes/extract-dashboard-reader` / ANALYSIS-REV-002, DEV-004 correction recheck.
- Task and requirement references: tasks 2.1-2.2, design decision 1, and canonical ANALYSIS-001/002 from [analysis-001](analysis-001.md). QA-061/062 in [qa-004](qa-004.md) are the corresponding duplicates.
- Scope: only the two assigned corrections and affected structural regression in frozen `dashboard/src`; preserve unaffected group 2 coverage explicitly below. No new suggestions or unrelated finding search.
- Reading limits and paths outside scope: read the two prior reports, [DEV-004 evidence](../evidence/dev-004.md), the ignored failing-before/focused-after/full-unit/build logs named there, role/project-facts/template instructions, and the affected session/live controller/testing-seam code. No user data, installation, browser or native-agent evaluation was accessed.
- Baseline and HEAD: `d7d11a351d9dff9cc622c8c75bb58744d24b8fcc`.
- Prior reports / findings: initial target was `66b243ec6e41 / 4/1424c3092603`; this report rechecks ANALYSIS-001/002 on corrected target `fd8e8c2c866f / 4/390ccf901a28`.

### Before/after implementation identity

Executed `./scripts/review-identity.ps1 -Baseline d7d11a3 -Paths dashboard/src` before and after the recheck. Both outputs matched exactly:

```text
HEAD: d7d11a351d9dff9cc622c8c75bb58744d24b8fcc
Baseline: d7d11a351d9dff9cc622c8c75bb58744d24b8fcc
Paths: dashboard/src
Manifest (A added, M modified, D deleted, ? untracked):
  ? dashboard/src/state/with-preferences.spec.ts
  ? dashboard/src/state/with-preferences.ts
  ? dashboard/src/state/with-session.spec.ts
  ? dashboard/src/state/with-session.ts
  M dashboard/src/app-live-test-helpers.ts
  M dashboard/src/app.archive.spec.ts
  M dashboard/src/app.board.spec.ts
  M dashboard/src/app.daily.spec.ts
  M dashboard/src/app.history.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.links.spec.ts
  M dashboard/src/app.reader-position.spec.ts
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.testing.ts
  M dashboard/src/state/app-store.ts
  M dashboard/src/state/live-sync.ts
  M dashboard/src/state/with-activity.spec.ts
  M dashboard/src/state/with-daily.spec.ts
  M dashboard/src/state/with-history.spec.ts
  M dashboard/src/state/with-ongoing-data.spec.ts
  M dashboard/src/state/with-search.spec.ts
Tracked diff SHA-256: fd8e8c2c866f55262e32541a95b158aed74b4751d40ed9f35293048d34a4babc
Untracked file SHA-256:
  5875dbe0cb0966045a32d33089c094bf9d120a18f966268dab2005e59c20f2fd  dashboard/src/state/with-preferences.spec.ts
  ef376f507e540be5d60bf24a42bb2728488a29adf594a96f1bafa1e8970507ae  dashboard/src/state/with-preferences.ts
  3647886e409edf246b9aa026a2ecc68d146eb8389e289338257efec0fcd8ff4a  dashboard/src/state/with-session.spec.ts
  0f90925e2ebaac3ef0d52e9029419d30b3ed4b9b023201ef5317bd840b1912b1  dashboard/src/state/with-session.ts
Summary: head=d7d11a3 baseline=d7d11a3 files=23 diff=fd8e8c2c866f untracked=4/390ccf901a28
```

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-001: confirmed REST authorization loss | Trace `withSession.reportError`, `LiveSyncService.invalidateAuthorization`, controller callback and explicit retry | The service now invalidates its work, invokes controller authorization loss, and uses an idempotent host notification. Controller-originated loss takes the non-recursive service state/notification path. Successful proof clears the notification guard | Passed source recheck; real-controller unit regression independently executed below |
| ANALYSIS-002: root/shell disposal equivalence | Trace feature root hook and explicit intent, compare test to original missed path | Root `onDestroy` now calls the same feature-store `disposeSession()` method. Its per-instance closure sets the signal and invokes the temporary shell adapter once before live teardown; repeat calls are no-ops | Passed source recheck; root-injector regression independently executed below |
| Regression relevance | Read failing-before and passing-after logs and test bodies | Before correction, transport stops were 0 instead of 1 and root disposal callbacks 0 instead of 1. The final tests exercise a real controller with fake hub, failed/successful proof, no automatic resumed work, root injector destruction, waiter release and repeat disposal | Passed: tests exercise the missing behavior rather than replacing it with a stubbed success |
| Independent focused execution | `npm test --prefix dashboard -- --include=src/state/with-session.spec.ts` | One file, four tests passed; process exited 0 | Passed unit execution on this exact target |
| Broader regression record | Read DEV-004 captured logs | Full dashboard run: 39 files, 494 tests passed; production dashboard build passed | Passed as developer-executed evidence, not independently rerun by this analysis |
| Whitespace / source integrity | `git diff --check -- dashboard/src`; before/after identity | No whitespace diagnostics; source manifests and hashes match | Passed |
| Report hygiene | Search authored report for personal paths, credentials, authorization fragments, IP-address patterns and test residue | Repository-relative references and opaque/public revision identifiers only | Passed; this is not a full-change QA hygiene claim |

### Coverage carried from the first milestone analysis

The unaffected preference ownership, explicit persistence, retention/budget, field preservation and feature-composition source coverage from analysis-001 carries to this corrected target. The two preference file hashes are exactly unchanged from that report. The correction concerns session/live authorization, session disposal and the corresponding test seam/regressions; it adds no preference timer, persistence trigger, schema field or change to the live job declaration table. The remaining shell adapter boundaries stay within the originally reviewed intermediate milestone; reader and detail extraction have not been accepted by this report.

Earlier source observations remain source observations. The first report's unmeasured allocation/performance notes do not become measurements through this carry-forward. Final browser/.NET and later reader milestones still require their own acceptance.

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Authorization/disposal correction; existing preference debounce | Source observation plus focused unit execution | The correction adds no periodic work, process spawning or data-read loop. A confirmed authorization loss now stops the controller's automatic protected work; the regression proves resume/close do not add a start or Snapshot. Preference saves retain the existing explicit 350/1000 ms debounce behavior reviewed in analysis-001. No browser idle-traffic measurement was performed. |
| Cache lifetime versus interval and refresh duration | Notification guard; existing `lastSaved` | Source observation, carried coverage | The authorization notification guard is scoped to the current outage and resets on successful explicit reauthorization. It is not a TTL/poll cache. Preference `lastSaved` and save scheduling are unchanged; no new cache-versus-interval interaction was introduced. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Session lifecycle and preferences | Source observation plus root teardown test | Session correction retains fixed-size flags/adapters and now keeps its disposed readings consistent. No new collection grows with requests or reconnections. Unchanged preference bounds remain 100 positions, 200 remembered documents, existing board limits and the 61,440-byte client budget. |
| Repeated full reads where a change check would do | Corrected authorization path | Source observation, carried coverage | The correction introduces no full reads. The focused real-controller test confirms no extra protected Snapshot on automatic resume/close after a REST 401. Existing whole-preference serialization/cloning behavior remains as reviewed; no performance measurement or new suggestion is made. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Session/live state features | Not applicable to correction; source observation | No executable lookup or process launch was added. Existing server/editor/tool-discovery behavior is unchanged and outside this narrow recheck; no installation/PATH matrix was executed. |

## Findings

No new findings in the assigned corrections or affected structural regression. Both canonical findings have independent passing evidence below; the orchestrator owns their ledger status.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `fd8e8c2c866f / 4/390ccf901a28` | Source call-chain review and independently passing real-controller regression: REST 401 stops the fake-backed controller, automatic resume/close do no protected work, failed explicit proof remains paused, successful proof restores Live, one shell notice | Verified |
| ANALYSIS-002 | Same target | Source root-hook review and independently passing injector-destruction regression: common disposal calls the shell adapter once, releases the retained waiter, sets both disposed readings and remains a no-op on repeat | Verified |

## Assessment and limitations

The two acceptance-breaking session findings are corrected on the exact frozen target, and the focused regressions pass independently. Unaffected group 2 source coverage is carried as specified above. No new structural blocker was observed within this recheck's scope.

This report does not claim complete reader extraction, browser acceptance, .NET/package validation, native-client evaluation or measured performance. Only the focused session tests and read-only identity/whitespace checks were executed by this analysis. No source, tests, configuration, task tracking or other report was edited.
