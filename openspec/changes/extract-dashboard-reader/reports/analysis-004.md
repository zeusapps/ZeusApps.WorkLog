# Analysis report: extract-dashboard-reader / 004

## Review target

- Reviewer / role: independent reader milestone reviewer / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0; Default specialist review; configured native role model `gpt-6.1-sol`, high reasoning (`.codex/agents/code-analyzer.toml`). Runtime-resolved model ID is unavailable to this reviewer; configuration is not proof of runtime resolution.
- Date: 2026-12-01 20:22:33 UTC.
- Change root / assignment: `openspec/changes/extract-dashboard-reader`; ANALYSIS-REV-004.
- Task and requirement references: [proposal](../proposal.md), [design](../design.md) decisions 1, 2 and 4; [tasks](../tasks.md) 4.1–4.6; [developer evidence](../evidence/dev-010.md). Behavior-preserving reader extraction; existing openspec-browser, document-feedback and work-dashboard contracts remain applicable.
- Scope and relevant neighboring paths: the 13-file product manifest below; reader state, navigation, loading/rendering, drafts, review/read mutations, catalog newest-loading, live registration and temporary App presentation bridge. Groups 5/6 (overlay/detail extraction) remain future work.
- Reading limits and paths read outside scope: read assigned role/project facts/template, change proposal/design/tasks/dev-010, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`; neighboring `state/newest-loads.ts`, `state/with-session.ts`, `state/with-live-refresh.ts`, `state/refresh-jobs.ts`, `dashboard/package.json`, `dashboard/angular.json`, `dashboard/tsconfig.spec.json`, `.codex/agents/code-analyzer.toml`, and the find-docs skill. Did not read the orchestration workflow. Baseline App was read through Git to distinguish inherited behavior.
- Baseline commit / HEAD: `8b2dee20990da1da568a376958c0aab2b166a8c9`.
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 8b2dee2 -Paths dashboard/src`, independently observed before review:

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
Tracked diff SHA-256: ed67f0aa26589afae18ea105d955f440de3aa998dea0d8d8343379d5a66186c3
0180f714428b3b9f280c7be1f03137bf41e012fc3a000f683caadc73e7631319 dashboard/src/state/with-reader.spec.ts
46d7f4f14a4a767c35cee25f7037412d8f8af5200886b5b8fde3afe1b7323bee dashboard/src/state/with-reader.ts
Summary: head=8b2dee2 baseline=8b2dee2 files=13 diff=ed67f0aa2658 untracked=2/15d7d8087c0c
```

- Before/after identity: repeated the same command after source analysis and focused units; HEAD, manifest, tracked diff and both untracked hashes match exactly. After summary: `head=8b2dee2 baseline=8b2dee2 files=13 diff=ed67f0aa2658 untracked=2/15d7d8087c0c`. No product mutation observed.
- Prior reports / rechecked findings: none assigned; new findings reserve ANALYSIS061–ANALYSIS080, using ANALYSIS061 and ANALYSIS062 only.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture and ownership | Compared feature composition and reader/catalog methods with architecture, roadmap and design | `state/app-store.ts:23`, `state/with-reader.ts:93`, `state/with-catalog.ts:38` | One root store, protected writes, no second application state owner. Preferences remains composed once inside reader. Store state/capture values contain data; actual elements remain in App. Temporary bridge and remaining routing/browser adapters fit this milestone. Dashboard is client-neutral; MCP/client parity is not implicated. |
| Duplication | Compared new selectors and remaining App readers | `with-reader.ts:135`; `app.ts:203` | App still duplicates the four reader projections (`readerComments`, `sourceParts`, `missingDocuments`, `documentNavigationGroups`) now available from store. This is bounded transition duplication; group 6.3 already removes remaining adapters. No additional finding or abstraction requested. |
| Complexity and simplification | Traced document/load-render/scroll/navigation epochs, waiter release, bridge scheduling and disposal | `with-reader.ts:162`, `:291`, `:385`, `:594`; `app.ts:273` | Separate load/render epochs preserve queued restoration after unchanged replies. Completion counts and root/shell disposal are explicit. Two lifecycle gaps require triage below. Keep distinct epochs rather than merging their responsibilities. |
| Navigation and mutation behavior | Inspected route/filter/copy-key intents, original mutation payloads and draft map; inspected test diffs | `app.ts:724`, `:788`; `with-reader.ts:374`, `:519` | Source/variant/path payloads, remembered/default document precedence, repository reveal, draft conflict handling, original marker/revision checks, partial mark outcomes and archive permissions remain represented. Test changes preserve assertion substance, chiefly replacing signal writes with the sanctioned seed seam and retargeting private owner access. |
| Live ordering, authorization and supersession | Compared moved registration and loader against baseline and unchanged declarations | `with-reader.ts:605`, `:634`; `with-catalog.ts:46`; `newest-loads.ts:43`; `refresh-jobs.ts:23` | Catalog key and catalog epoch move together; document key remains `document`. Historical shell slots, reader scopes and declared job/part order remain. Catalog-before-foreground-idle-before-document sequencing and joining newest results remain. Superseded document/catalog 401 reporting still uses NewestLoads. Initial baseline publication has a separate invalidation gap (ANALYSIS062). |
| Functional regression | `npm test --prefix dashboard -- --include=src/state/with-reader.spec.ts --include=src/app.reader-position.spec.ts --include=src/app.reviews.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts` | Observed 5 files / 126 tests passing; [evidence](../evidence/analysis-004/checks.md) | Includes no-host completion/root cleanup, queued position/unchanged/close races, focus/scroll changes, archive metadata, draft/conflict and foreground live deferral assertions. Does not cover the two source-observed gaps below. |
| Library lifecycle | find-docs; ctx7 library resolution followed by `/ngrx/platform/21.1.1` lifecycle query | [NgRx 21.1.1 lifecycle documentation](https://github.com/ngrx/platform/blob/21.1.1/projects/www/src/app/pages/guide/signals/signal-store/lifecycle-hooks.md) | Version matches pinned dependency; withHooks factory/onDestroy usage matches documented lifecycle. Both CLI documentation calls succeeded outside sandbox. |
| Performance | Source inspection of requests, scheduling, memos and accumulating maps | Table below | No idle benchmark, heap measurement or dropped performance-target evaluation performed. No new polling loop introduced. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Reader/catalog live parts and App bridge | Source observation | No periodic timer in moved owners. A visible connected idle page schedules zero catalog/document polls through these parts, consistent with architecture. A relevant revision performs catalog first and, if a document is open/current and foreground idle, document validation; reads-domain refresh performs one baseline read, retrying once if document revision advances. Zero subprocesses/file hashes/journal decodes in client code. Server checkpoint costs are outside assignment. No request-count idle measurement performed. |
| Cache lifetime versus interval and refresh duration | Diff/removed-review memos and knownRevision validation | Source observation | Single revision-pair diff memo and single document/revision-pair removed-review memo; no TTL to compare with a poll interval. Stable metadata permits knownRevision conditional document replies; archive/catalog changes force metadata refresh. No duration measurement performed. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Draft map, foreground waiter list, bridge timer/element maps, preferences | Source observation | Existing drafts retain an entry per visited document and have no eviction or byte limit; preferences remain bounded separately to 100 positions / 200 documents with existing whole-document budget. Waiters are drained on foreground completion/invalidation/disposal; bridge timers delete on execution/cancel. Newly introduced element map can retain captures on abandoned work (ANALYSIS061). Practical limit is page heap; no measured exhaustion threshold. Inherited draft retention is not promoted into new performance scope. |
| Repeated full reads where a change check would do | Catalog/document/baseline requests and Markdown rendering | Source observation | Catalog uses existing whole-catalog endpoint, baseline uses existing whole-baseline endpoint. Document unchanged path avoids Markdown rendering and preserves render token. Read-baseline change intentionally rerenders the visible document using existing bounded diff path. No new server full-read algorithm or request introduced; backend optimization outside scope. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product reader/catalog code; review tooling | Source observation | Product code invokes HTTP APIs only and performs no executable discovery. Review used existing npm/codex through PATH and npx ctx7 for docs; no product install-method assumption or new subprocess timeout concern. |

## Findings

### ANALYSIS061: Abandoned presentation captures retain DOM elements for the page lifetime

- Severity: warning.
- Related task / requirement: 4.2, 4.6; design decision 4 presentation cancellation/lifetime.
- Locations: `dashboard/src/app.ts:199`, `:282`, `:293`, `:315`, `:326`, `:346`; `dashboard/src/state/with-reader.ts:255`, `:269`, `:429` at the reviewed identity above.
- Observation: captureLoad/captureBaseline insert actual focus elements into readerBridgeElements. A successful scheduled restore deletes its token only at the end of the callback. Both callbacks return before deletion when isCurrent is false. Load failures, superseded or unchanged responses and baseline failures/stale responses can return without scheduling any corresponding restore at all. Close/invalidate do not call bridge.cancel; only detach/dispose clears the complete map. Thus repeated failed keyboard navigation or focused baseline refreshes superseded by navigation accumulate strong references to elements, including detached rendered subtrees. This map is new in the extraction; baseline used request-local references that expired with their work.
- Proposed improvement and benefit: give each captured context an explicit idempotent release/cancel operation and invoke it on every terminal load/baseline path; use finally around scheduled restoration so stale callbacks also release captures. Preserve per-request ownership so cancelling an older capture cannot clear newer work. This bounds DOM retention by actual outstanding work.
- Behavior-preservation risks: current keyboard focus return and connected-control protection must survive; cleanup must not remove a token still needed by a pending valid restore.
- Evidence type: source observation; no heap-growth measurement claimed.
- Verification / measurement plan: deterministic adapter tests should capture a focus element, fail or supersede the corresponding request, flush queued work and assert capture storage returns to its starting size. Repeat for stale scheduled callbacks, close and baseline failure; keep successful focus-return assertions. No benchmark framework needed.
- Relationship: new finding; no previous ID assigned.

### ANALYSIS062: Initial baseline loading publishes before checking document invalidation

- Severity: warning.
- Related task / requirement: 4.3, 4.6; design decision 4 requires delayed responses after close/new navigation/authorization loss not to publish stale state.
- Locations: `dashboard/src/state/with-reader.ts:210`, `:223`, `:275`, `:385`, `:391`; `dashboard/src/app.ts:540` at the reviewed identity above.
- Observation: loadDocumentNow passes a loaded document to loadBaseline, then checks documentEpoch only after loadBaseline returns. loadBaseline itself checks application disposal only before publishing baseline. Closing increments documentEpoch and clears baseline, but does not make unavailable true. A delayed initial reads/get for A can therefore repopulate baseline after close, or overwrite B's baseline after B fully opens; A's outer epoch check occurs after that publication and cannot undo it. Authorization invalidation increments the same document epoch and has the same gap. The guarded same-document refreshOpenBaseline path does not fix initial-load publication. This gap is inherited from the baseline implementation but contradicts the lifecycle acceptance explicitly included in this milestone.
- Proposed improvement and benefit: carry the originating document-load identity/epoch into initial baseline loading, or return baseline data to the guarded outer loader and publish only after verifying that identity. Guard both publication and follow-up automatic mark behavior after asynchronous boundaries. This prevents a different/closed document's baseline from entering the current root state.
- Behavior-preservation risks: preserve first-open baseline creation, matching-fingerprint re-marking, draft retention and best-effort readable documents when baseline storage fails. Keep global authorization reporting policy independent from stale-content publication.
- Evidence type: source observation with deterministic ordering trace; no independent runtime reproduction claimed.
- Verification / measurement plan: hold A's initial reads/get, close A, then release and assert baseline remains null. Repeat by fully opening B before releasing A and assert B's document/baseline/read marks remain paired. Repeat with authorization invalidation during the held baseline. Existing tests for same-document baseline retries and root disposal must continue to pass.
- Relationship: new finding for this review; inherited implementation behavior, newly required lifecycle acceptance gap.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| None assigned | Not applicable | No open product IDs were assigned for recheck | Not performed; this is an independent milestone review. |

## Assessment and limitations

The extraction follows the planned root-store boundary and preserves the principal asynchronous load/render distinction, live slot order and current unit assertion substance. Triage ANALYSIS061 and ANALYSIS062 before accepting tasks 4.2/4.6 as complete. The orchestrator owns finding disposition and task/ledger status.

Observed: focused 126-test pass, exact product identity unchanged, successful pinned documentation lookup. Developer-reported only: full 505-unit pass and production dashboard build from DEV-010; those were not rerun here. Browser capture/acceptance and .NET checks were not run under this assignment because the immutable baseline fixture is in use. No real data, live installation, user process, default dashboard port or authenticated agent was accessed. Writes are limited to this report and its evidence. No product/config/plan/ledger changes were made.
