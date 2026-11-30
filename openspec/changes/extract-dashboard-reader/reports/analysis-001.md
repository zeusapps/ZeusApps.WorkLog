# Analysis report: extract-dashboard-reader / 001

## Review target

- Reviewer / role: Codex subagent / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / subagent / role-configured `gpt-6.1-sol`, high reasoning; the runtime does not expose a separate resolved model identifier.
- Date: 2026-11-30T18:11:58Z.
- Change root / assignment: `openspec/changes/extract-dashboard-reader` / ANALYSIS-REV-001.
- Task and requirement references: [tasks 2.1-2.5](../tasks.md); [design decisions 1-3](../design.md); existing `work-dashboard` Live connection health and recovery and Bounded dashboard preferences requirements.
- Scope: the stable `dashboard/src` milestone produced by [DEV-002](../evidence/dev-002.md), including the four untracked session/preferences files. Relevant neighbors include the unchanged live connection controller, newest-loader host, feature lifecycle hooks and retargeted tests.
- Reading limits: no special exclusions. Outside implementation scope, read the change's proposal/design/tasks and DEV-002 evidence, `docs/architecture.md`, `openspec/specs/work-dashboard/spec.md`, role/project-facts/template instructions, and dashboard test/build configuration. No other assignment's reports were used to derive findings.
- Baseline and HEAD: `d7d11a351d9dff9cc622c8c75bb58744d24b8fcc`.
- Prior reports / rechecked findings: none.

### Implementation identity before and after

Executed `./scripts/review-identity.ps1 -Baseline d7d11a3 -Paths dashboard/src` before and after analysis. The outputs match exactly; no implementation mutation was observed.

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
Tracked diff SHA-256: 66b243ec6e4169fdba120aecb6e1ca189f3e18efb0e17c7dbe64638f952a12a2
Untracked file SHA-256:
  5875dbe0cb0966045a32d33089c094bf9d120a18f966268dab2005e59c20f2fd  dashboard/src/state/with-preferences.spec.ts
  ef376f507e540be5d60bf24a42bb2728488a29adf594a96f1bafa1e8970507ae  dashboard/src/state/with-preferences.ts
  af0bf832eeab32ba299c6919c8e1ba8f4d3a80218273a4011b6a0a9387e85ca3  dashboard/src/state/with-session.spec.ts
  b7867bb79bb2516d4b64d5227927a3d3e79989caa02e402d93b7c6abb520d4bd  dashboard/src/state/with-session.ts
Summary: head=d7d11a3 baseline=d7d11a3 files=23 diff=66b243ec6e41 untracked=4/1424c3092603
```

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Reporting and authorization ownership | Compare baseline `App.report` with `withSession.reportError`, trace service and controller authorization paths | Baseline called the controller's authorization-loss transition; the moved reporter no longer does | Failed: ANALYSIS-001 |
| Lifecycle and duplicate state | Trace explicit shell disposal and root destruction independently | Explicit `disposeSession()` updates both disposal representations and invokes the shell adapter; root `onDestroy` only updates the signal | Failed: ANALYSIS-002 |
| Feature composition and host setup | Inspect `app-store.ts`, typed feature inputs, `injectStoreSelf` use, host/configuration guards and tests | Session follows feedback, preferences follows the data/session inputs; deferred callbacks resolve the injected instance; a second host/configuration still fails loudly | Passed source inspection, subject to the two lifecycle findings; no extra store or component refresh registration introduced |
| Preferences and persistence | Compare moved code and current callers against baseline serialization, debounce, fitting, notices and recency behavior | Explicit save trigger remains; normal and scroll delays remain 350/1000 ms; retention and budget constants preserved; fitting updates board state | Passed source comparison; no browser or performance execution in this analysis |
| Test retargeting | Compare the changed assertions and new owner tests to baseline | Most changes replace former fields/setup with store intents/seam and spies, retaining substantive assertions. New session tests cover explicit disposal, not root destruction, and 401 state without a real controller | Coverage gaps associated with ANALYSIS-001/002; developer-reported 492 passing units do not establish these missing cases |
| Whitespace and target integrity | `git diff --check -- dashboard/src`; before/after review identity | No whitespace diagnostics; matching manifests/hashes | Passed |
| Runtime checks | Review DEV-002's executed-check record | Developer reports 492 units and production build passing | Not independently executed here: QA has the functional milestone assignment; browser/.NET execution was explicitly excluded while baseline diagnostics continue |
| Report hygiene | Scan this authored report for personal paths, credentials, authorization fragments and residue | Repository-relative references and public/opaque revision identities only | Passed; no full-change hygiene claim is made by this analysis |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Preference debounce; session/live host initialization | Source observation | There is no new periodic interval. An explicit remember action replaces one pending timeout; at expiry it can issue one state PUT, skipped when the serialized body equals the last successful save. Normal and scroll delays remain 350 and 1000 ms. No new file/journal reads, hashing or process spawning is introduced in the client. Existing transport timers remain in their established owners. No idle traffic measurement was performed. |
| Cache lifetime versus interval and refresh duration | `lastSaved`; preference state | Source observation | `lastSaved` persists for the feature instance and only advances after a successful save. There is no TTL competing with a poll interval and no new polling cache. Existing overlapping-save behavior is retained rather than replaced with a new queue. Runtime durations were not measured. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Preferences and session state | Source observation | Recent positions/documents retain the existing 100/200 entry limits; existing board bounds and 61,440-byte client fitting remain. The session adds no growing collection, but it has inconsistent duplicate disposal flags (ANALYSIS-002). Full preference objects are cloned during position/document-recency updates; their cost is bounded by the current preference object and was not measured. No new unbounded collection was identified in this milestone. |
| Repeated full reads where a change check would do | Preference writes and moved session entry points | Source observation | No new journal, catalog or document read loop. Each explicit save serializes the whole existing preference document as before. Recency updates now clone the full preference object, including unaffected fields; possible allocation cost is an unmeasured performance hypothesis, not a measured regression or additional blocking finding. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Client state features | Source observation / not applicable to new behavior | These features introduce no executable discovery or local process launch. Existing editor requests remain API calls to the server's established fixed-preset operation. Server/PATH/install-method behavior is unchanged and was not tested here. |

## Findings

### ANALYSIS-001: A protected request's 401 no longer stops the live connection controller

- Severity: warning; breaks agreed authorization/recovery acceptance.
- Related task / requirement: tasks 2.1 and 2.2; `work-dashboard` Live connection health and recovery, especially the Authorization is lost scenario.
- Locations at reviewed identity: `dashboard/src/state/with-session.ts:47`, `dashboard/src/state/live-sync.ts:317`, `dashboard/src/live-connection.ts:60`, `dashboard/src/live-connection.ts:77`, `dashboard/src/live-connection.ts:121`; baseline `dashboard/src/app.ts:611`.
- Observation: the baseline reporter invalidated service authorization work **and called `liveConnection.authorizationLost()`** for a confirmed REST 401. The moved `reportError()` calls only service invalidation and the shell callback. Service invalidation clears its pending work and sets its signal, but does not update the controller's separate authorization flag, cancel its recovery lifecycle, pause/stop its transport, or enable its explicit reauthorization path. The controller therefore remains eligible to invoke Snapshot on visibility/focus resume or reconnect after a transport close. Explicit retry also skips authorization proof because its own flag still says authorized. This is a missing call-chain transition, not a question about how the UI labels the signal.
- Proposed improvement and benefit: retain a single service-owned intent that performs both service invalidation and controller authorization-loss transition for protected-request 401s, with an idempotent callback path when the controller itself reports lost authorization. Route the session reporter through it. This preserves the existing stop/recovery contract without exposing connection internals to the feature.
- Behavior-preservation risks: avoid recursive duplicate callbacks/notices, and retain session-wide handling of superseded 401s. Do not replace explicit retry's authorization proof with an automatic reconnect.
- Evidence type: source observation and baseline comparison; no real transport run was performed.
- Verification / measurement plan: add a regression with a started fake-backed real `LiveConnectionController` attached to the service; report a protected-request 401 through the session, then trigger resume/close and assert no new protected Snapshot/start attempt, one authorization transition and retained draft/readable state. An explicit retry with failed then successful proof should follow the established authorization behavior. Existing `app.reliability.spec.ts:1534` mocks `authorizationLost` as a no-op and only checks service state/paused/pending work, so it cannot detect the missing controller notification. The new `with-session.spec.ts` 401 test likewise has no connection attached.
- Relationship: new finding; no prior ID.

### ANALYSIS-002: Root destruction bypasses the shared disposal path and leaves conflicting lifecycle state

- Severity: warning; breaks the explicit root/shell disposal acceptance.
- Related task / requirement: task 2.1; design decision 1's shared idempotent disposal intent called from shell teardown and root destruction.
- Locations at reviewed identity: `dashboard/src/state/with-session.ts:40`, `dashboard/src/state/with-session.ts:65`, `dashboard/src/state/with-session.ts:68`, `dashboard/src/state/with-session.ts:91`; remaining shell invalidation at `dashboard/src/app.ts:315`.
- Observation: explicit `disposeSession()` sets the closure flag and signal, invokes the shell's remaining epoch/waiter invalidation adapter, and destroys live sync. The feature's root `onDestroy()` instead patches only `sessionIsDisposed` and destroys live sync. As a result, after standalone root destruction a retained store reports `sessionIsDisposed() === true` but `sessionDisposed() === false`, and a registered shell adapter has not been invoked. Remaining App-owned catalog/document/review/detail epochs and foreground-waiter invalidation are therefore not reached through this path. A later explicit `disposeSession()` can still execute the skipped callback because its separate closure flag was never set. The ordinary `App.ngOnDestroy()` path does call the intent and is not the failing case.
- Proposed improvement and benefit: make one idempotent disposal implementation and one authoritative disposed value serve both the explicit intent and root hook. The hook can use its already-built feature store to invoke the cleanup without resolving the root self token during construction/destruction. Preserve the temporary shell adapter until reader work moves.
- Behavior-preservation risks: avoid double callback/transport teardown when both component and root are destroyed, and avoid reintroducing eager self-resolution cycles. Existing TimeRefresh and preferences features have their own root cleanup hooks; this finding does **not** claim their timers necessarily leak.
- Evidence type: source observation of the two diverging paths; root teardown behavior was not executed in this analysis.
- Verification / measurement plan: register a disposal spy with an injected root store, destroy its owning injector without manually calling `disposeSession()`, and assert the callback runs once, both disposed readings agree, and repeated explicit disposal is a no-op. Separately retain the existing App/fixture teardown test and a delayed foreground-load/waiter case to ensure root teardown invalidates publication. Current `with-session.spec.ts` only invokes `disposeSession()` explicitly and cannot establish root-hook equivalence.
- Relationship: new finding; no prior ID.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| None | No correction assigned in this round | Initial milestone analysis | Not applicable |

## Assessment and limitations

The extraction establishes useful single-owner preference/reporting boundaries and preserves the visible preference serialization/debounce rules in source. The two session lifecycle regressions above prevent acceptance of this milestone as behavior preserving. Both have bounded corrections within the agreed scope and need regression tests that fail on this target before independent re-verification.

This is structural analysis with baseline/source comparison, not executed browser acceptance, native-client evaluation or performance measurement. The unchanged target identity was verified twice. No implementation, configuration, tracking, task or other review artifact was modified. The orchestrator owns finding triage and completion status.
