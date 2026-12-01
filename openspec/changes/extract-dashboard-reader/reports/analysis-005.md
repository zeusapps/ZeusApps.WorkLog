# Analysis report: extract-dashboard-reader / 005

## Review target

- Reviewer / role: independent correction reviewer / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 (observed in analysis-004); Default specialist review; configured native role model `gpt-6.1-sol`, high reasoning. Runtime-resolved model ID unavailable.
- Date: 2026-12-01 20:38:37 UTC.
- Change root / assignment: `openspec/changes/extract-dashboard-reader`; ANALYSIS-REV-005.
- Task and requirement references: tasks 4.2, 4.3, 4.6; [ANALYSIS061 and ANALYSIS062](analysis-004.md); [DEV-014](../evidence/dev-014.md).
- Scope and relevant neighboring paths: narrow recheck of the two literal existing IDs and affected regression; `dashboard/src/state/with-reader.ts`, `dashboard/src/app.ts`, changed bridge mock and App reliability tests. No new improvement suggestions. Groups 5/6 remain future work.
- Reading limits and paths read outside scope: read prior analysis-004 findings, DEV-014, current correction source/test diff and [QA-012](qa-012.md) for carry-forward mapping; `dashboard/src/api.ts` to confirm that HTTP errors throw and do not silently publish. Role/project facts/template remain as already read. No orchestration workflow, browser/.NET check or new documentation request.
- Baseline commit / HEAD: `8b2dee20990da1da568a376958c0aab2b166a8c9`.
- Implementation identity: independently recorded before the recheck with `./scripts/review-identity.ps1 -Baseline 8b2dee2 -Paths dashboard/src`:

```text
HEAD: 8b2dee20990da1da568a376958c0aab2b166a8c9
Baseline: 8b2dee20990da1da568a376958c0aab2b166a8c9
? dashboard/src/state/with-reader.spec.ts
? dashboard/src/state/with-reader.ts
M dashboard/src/app.archive.spec.ts
M dashboard/src/app.html
M dashboard/src/app.live-status.spec.ts
M dashboard/src/app.reader-position.spec.ts
M dashboard/src/app.reliability.spec.ts
M dashboard/src/app.reviews.spec.ts
M dashboard/src/app.spec.ts
M dashboard/src/app.ts
M dashboard/src/state/app-store.testing.ts
M dashboard/src/state/app-store.ts
M dashboard/src/state/with-catalog.ts
Tracked diff SHA-256: 3cec83498eef2240e628409574dff3a5cd5fd54c4a0425849cac62bf95dd40e7
99264ce045e8e7bc1c1bea0bb254ad5062582e208b316b4e1b5a944dfc73b9d4 dashboard/src/state/with-reader.spec.ts
ec82d701b564f1e94b24522afdb9354c8585f33f68b43853fce4b527c6351bc4 dashboard/src/state/with-reader.ts
Summary: head=8b2dee2 baseline=8b2dee2 files=13 diff=3cec83498eef untracked=2/e395eef3d830
```

- Before/after identity: same command after source inspection and focused checks returned identical HEAD, baseline, manifest, diff and untracked hashes. After summary: `head=8b2dee2 baseline=8b2dee2 files=13 diff=3cec83498eef untracked=2/e395eef3d830`. No unexpected product mutation observed.
- Prior reports / rechecked findings: [analysis-004](analysis-004.md) and [QA-012](qa-012.md), target `head=8b2dee2 baseline=8b2dee2 files=13 diff=ed67f0aa2658 untracked=2/15d7d8087c0c`; rechecked ANALYSIS061 / ANALYSIS062. New blocker range ANALYSIS081–ANALYSIS100; using ANALYSIS081 only.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS061 cleanup | Traced capture ownership, unscheduled finally paths, scheduled completion and detach/invalidate/dispose | `with-reader.ts:180`, `:278`, `:319`, `:339`, `:351`, `:418`, `:462`, `:497`, `:632`; `app.ts:293`, `:326` | Original retention defect corrected. Token-specific release is idempotent and removes its own registry entry; old request cleanup cannot delete a newer token. Scheduled stale callbacks complete through App's finally. Remaining detached-adapter scheduling regression is ANALYSIS081. |
| ANALYSIS062 baseline invalidation | Traced origin epoch before state reset, after get, before/after mark, before publication | `with-reader.ts:223`, `:302` | Verified original stale baseline defect corrected. Close/new load/authorization invalidation change documentEpoch; obsolete baseline cannot publish or start a subsequent automatic mark. Storage failures remain best-effort and outer loader can render readable content. |
| Affected functional regression | `npm test --prefix dashboard -- --include=src/state/with-reader.spec.ts --include=src/app.reader-position.spec.ts --include=src/app.reviews.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts` | Independently observed 5 files / 131 tests passing; [evidence](../evidence/analysis-005/checks.md) | Added tests verify failed document/baseline capture cleanup, queued stale restore cleanup, A-after-close, A-after-B, and authorization-loss suppression of baseline/auto-mark. Existing position, focus, foreground wait, review and live assertions continue passing. Detached pending-request/reattachment is not tested. |
| Architecture / duplication / complexity / simplification | Narrow correction comparison against source reviewed in analysis-004 | Bridge gains explicit release methods and owner-local idempotent release registry; initial baseline becomes private epoch-guarded work | No new owner/store/refresh job or speculative abstraction. Review limited to correction correctness and affected regression; no new simplification suggestions. Saved adapter lifetime introduces the one blocker below. |
| Unaffected group 4 coverage carry-forward | Mapped prior exact target to current correction target and reran affected suites | Prior `ed67f0aa2658` to current `3cec83498eef`; changes since that review are lifecycle capture/baseline corrections and regression tests/mock adaptation per DEV-014 and inspected code | 4.1 selection/navigation/copy identity, 4.4 mutation payload/draft/conflict semantics, and 4.5 catalog key/job declaration/scope/order remain covered by analysis-004/QA-012 and unchanged source observations. 4.2/4.3/4.6 receive current inspection plus current 131-test run. This mapping and current checks, not the old reports alone, support carry-forward. No whole-change or final overlay/browser approval claimed. |
| Authorization/storage/first-open regression | Inspected unchanged error routing and initial baseline branches; ran existing focused suites | `with-reader.ts:223`, `:329`; existing first-open/read failure/mutation authorization tests | Initial no-baseline and same-revision updated-fingerprint mark rules retained. Document-loader superseded 401 path remains through NewestLoads; baseline storage failure remains best-effort as before. No new live service or global reporting behavior added. |
| Performance | Source inspection only, confined to correction | New registry holds active capture releases | No request, heap, idle or refresh-duration measurement performed; no new polling/cache or backend work introduced. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Reader bridge and baseline correction | Source observation | No new interval or polling. Zero new idle requests/processes/file reads/hashes/journal decodes. Only active loads/restores use release callbacks. Broader idle source observation carries from analysis-004; not remeasured. |
| Cache lifetime versus interval and refresh duration | Existing diff/review memos | Source observation | Unchanged single-pair memoization and knownRevision path; correction adds no TTL or cache. No duration measurement. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Capture release set and DOM token map | Source observation plus deterministic unit result | Original abandoned capture entries now release on terminal/invalidated work; 131-test run includes failure and stale cleanup checks. Registry bound follows outstanding captures, with idempotent removal. Inherited draft retention remains unchanged and is outside this narrow recheck. Detached future scheduling remains ANALYSIS081. |
| Repeated full reads where a change check would do | Initial baseline get/mark | Source observation | Existing get/mark sequence retained; guard can suppress obsolete follow-up marks. No new endpoint/full read or algorithm introduced. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product correction | Source observation | No product subprocess/discovery change; reader still uses HTTP only. Review used authorized existing npm unit command. No external-install or timeout assessment needed for this correction. |

## Findings

### ANALYSIS081: In-flight requests can schedule through an already detached presentation adapter

- Severity: warning (blocks affected lifecycle acceptance).
- Related task / requirement: 4.2 / 4.6; affected detach/cancellation regression of ANALYSIS061 correction.
- Locations: `dashboard/src/state/with-reader.ts:276`, `:323`, `:351`, `:460`, `:485` at the reviewed identity above.
- Observation: correction stores `const presentation = bridge` before asynchronous document/baseline reads. detachReaderPresentation cancels existing adapter timers and releases captures, then clears bridge. When a pending request later completes, both load and baseline paths still schedule restoration on that saved presentation object. Neither scheduling nor the supplied isCurrent predicate checks whether that adapter remains attached. Detach alone does not dispose the store or invalidate document epochs. Thus detached adapter work can be created after its cancellation, and can operate on global DOM belonging to a later attached host. Before the correction, scheduling consulted current bridge rather than retaining the detached adapter. Existing tests detach only without a pending read, so the 131-test pass does not exercise this ordering.
- Proposed improvement and benefit: preserve the captured owner only for releasing its capture, and check attachment identity before reading presentation state or scheduling/restoring work. If the owner detached or changed, complete/release without scheduling through it. This keeps pending completion bounded and prevents the former host from touching a new host's DOM.
- Behavior-preservation risks: do not invalidate application data merely because a DOM host detaches; no-host loads must still finish, and a valid newer host/capture must retain its own focus restoration. Preserve render pending-count completion exactly once.
- Evidence type: source observation; not an independently executed reproducer.
- Verification / measurement plan: start a load with adapter A, hold the document response, detach A, optionally attach B, then release the response. Assert A schedules no new restoration, no pending restore remains, and B's valid capture is untouched. Repeat with held reads/get in refreshOpenBaseline. Keep existing no-host, root destruction and queued-stale completion tests.
- Relationship: affected lifecycle regression discovered while rechecking ANALYSIS061, distinct from its corrected retention symptom. Orchestrator owns triage and status.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS061 | `3cec83498eef`, reader `ec82d701b564` | Token-specific cleanup source trace plus failed request/stale restore regressions passing in current 131-test run | Verified original retention defect corrected; affected detached-owner regression ANALYSIS081 remains. Reviewer does not close ledger IDs. |
| ANALYSIS062 | Same target | Epoch guards before initial baseline publication/auto-mark and after async responses; close/A-after-B/auth-loss cases pass in current run | Verified corrected for assigned stale initial baseline scenarios. |

## Assessment and limitations

Original ANALYSIS061 and ANALYSIS062 symptoms are corrected at this target. ANALYSIS081 must be triaged before accepting the affected detach/lifecycle contract. This is a narrow correction recheck, with no new improvement suggestions or whole-change approval.

Observed current checks: 131 focused tests passed; exact product identity unchanged. DEV-014's fail-before results and full 510-unit pass are developer-reported, not independently rerun. No product mutations or real data/user process/default port access. Browser/.NET checks and new documentation lookup were not requested for this recheck; previous documentation remains applicable. Report and supporting evidence are the only writes.
