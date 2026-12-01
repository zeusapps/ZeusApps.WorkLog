# Analysis report: extract-dashboard-reader / 006

## Review target

- Reviewer / role: independent correction reviewer / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0, observed in analysis-004; Default specialist review; configured native role model `gpt-6.1-sol`, high reasoning. Runtime-resolved model ID unavailable.
- Date: 2026-12-01 20:50:24 UTC.
- Change root / assignment: `openspec/changes/extract-dashboard-reader`; ANALYSIS-REV-006.
- Task and requirement references: tasks 4.2 / 4.6; [ANALYSIS081](analysis-005.md); [DEV-016](../evidence/dev-016.md).
- Scope and relevant neighboring paths: ANALYSIS081 first-fix recheck plus affected regression only. Current `dashboard/src/state/with-reader.ts` attachment-generation/capture/baseline/load/lifecycle paths and two new `app.reliability.spec.ts` cases. No new suggestions or whole-change review.
- Reading limits and paths read outside scope: read assigned prior finding and DEV-016; inspected current guard/tests and [QA-014](qa-014.md) for carry-forward mapping. Existing role/project facts/template remain as already read. No orchestration workflow or new documentation lookup.
- Baseline commit / HEAD: `8b2dee20990da1da568a376958c0aab2b166a8c9`.
- Implementation identity: independently recorded before the recheck with `./scripts/review-identity.ps1 -Baseline 8b2dee2 -Paths dashboard/src`:

```text
HEAD: 8b2dee20990da1da568a376958c0aab2b166a8c9
Baseline: 8b2dee20990da1da568a376958c0aab2b166a8c9
Paths: dashboard/src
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
Tracked diff SHA-256: ae30c449aa2bdfaf7f15e44aac8a909867c6a226776f78cc6956b452caaa9356
99264ce045e8e7bc1c1bea0bb254ad5062582e208b316b4e1b5a944dfc73b9d4 dashboard/src/state/with-reader.spec.ts
f026609ec69cd5df8f3a4ed903be05f4ebdcd8cb7eafaa605853b2f749c51c88 dashboard/src/state/with-reader.ts
Summary: head=8b2dee2 baseline=8b2dee2 files=13 diff=ae30c449aa2b untracked=2/017419e9e3c0
```

- Before/after identity: repeated command after inspection/current focused run returned the same HEAD, manifest and every hash. After summary: `head=8b2dee2 baseline=8b2dee2 files=13 diff=ae30c449aa2b untracked=2/017419e9e3c0`. No unexpected product mutation observed.
- Prior reports / rechecked findings: [analysis-005](analysis-005.md) and [QA-014](qa-014.md), old target `head=8b2dee2 baseline=8b2dee2 files=13 diff=3cec83498eef untracked=2/e395eef3d830`. Assigned recheck ANALYSIS081; original ANALYSIS061/062 protections are affected regression coverage. No new finding IDs used.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS081 attachment ownership | Traced captured owner/generation, post-await reads/scheduling, and callback currentness | `with-reader.ts:161`, `:193`, `:279`, `:328`, `:467`, `:485`, `:494` | Verified. Saved adapter can read scroll state, schedule restoration or pass callback currentness only when both object identity and generation match the attached host. Reattaching the same object cannot revive earlier requests. |
| Detach/dispose/no-host completion | Inspected generation updates and per-capture cleanup | `with-reader.ts:352`, `:357`, `:642`; document completion `:324` | Attach/detach/dispose advance generation. Detach cancels existing work and releases active captures. A later data response may still publish if its document epoch is valid; obsolete presentation completes immediately without scheduling its restore. No-host work remains completing. |
| Independent affected regression | `npm test --prefix dashboard -- --include=src/state/with-reader.spec.ts --include=src/app.reader-position.spec.ts --include=src/app.reviews.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts` | Observed 5 files / 133 tests passing; [evidence](../evidence/analysis-006/checks.md) | Held document A across replacement by B does not schedule A; B's valid baseline capture survives old completion and releases on its own callback. Held baseline across same-object reattachment neither reads old scroll nor schedules old restoration. Pending render work settles. |
| Original ANALYSIS061/062 regression | Inspected unchanged per-token idempotent release and initial baseline document-epoch guards; ran existing failure/stale/close/new-document/auth cases | `with-reader.ts:182`, `:226`, `:283`, `:471`; current focused tests | Original protections remain. Correction separates host lifetime from data lifetime without clearing a newer host's capture or weakening initial baseline invalidation. |
| Architecture / duplication / complexity / simplification | Narrow comparison from analysis-005 target to current correction | Prior `3cec83498eef` / reader `ec82d701b564` to current `ae30c449aa2b` / reader `f026609ec69c` | Only attachment guard/lifecycle generation logic and two regressions were added since prior review. No second store/owner, new refresh job, DOM state or new architectural boundary. No suggestions raised in this assigned recheck. |
| Unaffected group 4 coverage carry-forward | Mapped prior analysis-005 / QA-014 scope to current guard-only correction, then reran affected suites | Prior reports plus current source inspection and 133-test run | 4.1 navigation/copy identity, 4.4 mutation payload/draft/conflict semantics, and 4.5 catalog/newest-load keys/job order/scopes remain unchanged; carry their existing coverage forward. 4.2/4.3/4.6 receive current lifecycle inspection and tests. Old reports alone are not new approval: the current mapping and independent regression run establish the correction's impact. Groups 5/6 and final browser acceptance remain separate. |
| Performance | Source inspection confined to attachment correction | Scalar generation counter and constant-time comparisons | No new requests, polling, cache or backend reads. No idle/heap/duration measurement performed or performance improvement claimed. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Attachment guards | Source observation | No new interval or polling. Zero new idle requests/processes/file reads/hashes/journal decodes; checks run only during reader work. Existing broader idle observations remain unchanged. |
| Cache lifetime versus interval and refresh duration | Existing reader memos | Source observation | No TTL/cache/poll change; existing diff/review pair memos and conditional document validation unchanged. No refresh-duration measurement. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Bridge generation and capture cleanup | Source observation and deterministic unit result | Adds one scalar counter, not a collection. Captures still release by exact token; current tests confirm B's capture survives A completion and then clears. Existing draft retention remains outside this narrow correction; no new accumulation introduced. |
| Repeated full reads where a change check would do | Reader load/baseline requests | Source observation | No endpoint/request/read algorithm change. Guards suppress obsolete presentation access, while valid data publication keeps existing semantics. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product correction | Source observation | No executable lookup or spawning introduced; product code remains HTTP-only. Review used existing authorized npm command; no new tooling assumption. |

## Findings

No findings. No new suggestions.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS081 | `ae30c449aa2b`, reader `f026609ec69c` | Attachment identity/generation source trace plus both new held-response tests passing in the current 133-test run | Verified corrected. Same-object reattachment is distinct; former host receives no restoration/scroll read; newer capture and completion remain valid. Orchestrator owns ledger status. |
| ANALYSIS061 / ANALYSIS062 (affected regression) | Same target | Unchanged release/initial-baseline epoch guards inspected; original failure/close/A-after-B/auth-loss cases rerun in current focused suite | Protections retained; no regression observed within assigned scope. |

## Assessment and limitations

ANALYSIS081 is verified corrected at the exact current product identity. Attachment generation blocks former-host DOM operations while allowing still-current application data work to finish. Original capture-release and initial-baseline protections remain intact. This is a narrow correction recheck, not final overlay/browser approval.

Independently observed: 133 focused tests passed and exact product identity unchanged. DEV-016's two fail-before regressions and full 512-unit pass are developer-reported; not independently rerun. No new docs/build/browser/.NET checks were needed or performed. No real data, installation, user process or default dashboard port was accessed. Writes are limited to this report and its supporting evidence.
