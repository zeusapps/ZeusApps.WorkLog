# Analysis report: extract-dashboard-shell / coordinator recheck 002

## Review target

- Reviewer / role: ANALYSIS-REV-002 / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.174.0, delegated native code-analyzer role, high reasoning; role-configured model gpt-6.1-sol. Runtime-resolved model ID unavailable.
- Date: 2026-12-06T18:12:38Z.
- Change root / assignment: `openspec/changes/extract-dashboard-shell` / bounded ANALYSIS-REV-002 recheck.
- Task and requirement references: [tasks 2.3, 2.6 and 2.7](../tasks.md), [design decision 2](../design.md), [ANALYSIS-001](analysis-001.md).
- Scope and relevant neighboring paths: correction in `dashboard/src/state/with-history.ts` and its actual-store tests; coordinator startup spec, migrated reliability startup tests and removal of App's private start wrapper. Read neighboring `app-store.ts` self-injection helper and current unchanged coordinator startup/disposal logic to assess the guard chain.
- Reading limits and paths read outside scope: only assigned correction/regression; no broad new investigation or workflow/history review. Outside frontend source, read [DEV-005](../evidence/dev-005.md) and the original finding/report; read `dashboard/angular.json` for existing test configuration. Previously read role, project-facts and report template remain applicable.
- Baseline commit: `a3048975208dea3fe4fde1f500796c2bebc03a52`.
- Implementation identity: HEAD and baseline both equal the full baseline above. Tracked diff SHA-256 `7e3fa53dd1476f13996b0fa085210ef36e2fc189d99c5be6ae2dc1d0d8247761`. Untracked coordinator spec SHA-256 `79a7a6eb4ba861a0346f136cca243e687127f83bcf74eabefc230333b74d967a`; coordinator SHA-256 `b31191959456fd6ecd148219ced6104a69886dfd306774a8ffa2b4f9e6661ebf`. Full manifest: [identity evidence](../evidence/analysis-002/identity.txt).
- Before/after identity: exact output equality. Both summaries: `head=a304897 baseline=a304897 files=16 diff=7e3fa53dd147 untracked=2/afea60c4084f`.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md), ANALYSIS-001. QA-021 startup-test migration was considered only for correction-related regression; QA owns its independent verification. Prior report and evidence remain immutable.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Correct lifetime boundary | Inspect current History correction against original finding and DEV-005 | `with-history.ts:154` captures restoreEpoch; `:160` checks restore epoch and current session disposal before `:161` timezone write and subsequent History patch/evaluation; `:233` invalidates restoration | The guard protects the actual publication boundary. Ordinary History request epoch remains separate, preserving normal request semantics. |
| Actual-store regression | `npm test --prefix dashboard -- --include src/state/with-history.spec.ts --include src/dashboard-coordinator.spec.ts --include src/app.reliability.spec.ts` | [Current check output](../evidence/analysis-002/checks.md); actual AppStore held-response test in `with-history.spec.ts` | 90 tests / 3 files pass, exit 0. Actual store retains timezone and all asserted saved History/range/date fields after disposal. The original source-derived synthetic probe was not rerun or modified. |
| Saved-zone acceptance / rejection / error fallback | Inspect and execute included actual-store and reliability tests | Saved-zone success; no chosen zone; valid browser-known/server-rejected zone; network/503 and unrelated-400 fallback; repository scope before probe | Normal restoration remains intact. The new invalid-zone fallback test alone does not exercise server rejection; the existing reliability test using a valid browser-known timezone supplies that branch coverage. |
| Coordinator continuation / teardown regression | Current unchanged coordinator source plus included reliability regressions | Activity guard immediately after restoreHistory; bootstrap/parallel-load post-disposal tests; router unsubscribe and visibility-resume disposal tests | No continuation to ready/navigation/live/time work after the restoration guard returns into a disposed coordinator. Existing delayed bootstrap/catalog/visibility and sole-subscription assertions pass. The saved-zone disposal test directly measures store publication; the downstream guarantee additionally follows from the unchanged immediate coordinator activity guard. |
| Startup owner migration regression | Inspect actual untracked `dashboard-coordinator.spec.ts`, reliability callsites and App diff | Four direct coordinator tests use typed DashboardBrowserAdapter without App import/fixture; reliability startup calls injected coordinator; App private start removed; rendered lifecycle test stubs start | Startup/token/version/order assertions remain substantive. Lifecycle test verifies the one presentation trigger without starting a real transport. No correction-related regression identified. |
| Identity / whitespace | Identity script before/after; `git diff --check a304897 -- dashboard/src` | [Identity](../evidence/analysis-002/identity.txt) | Exact match and whitespace check pass. |
| Broader acceptance | Read DEV-005 | Developer reports 553 tests / 44 files and passing production build | Developer-reported only; not repeated independently because focused checks answer this correction. No browser, Context7, .NET or package check performed. |

Current-target carry-forward mapping from the earlier milestone review:

| Earlier reviewed area | Mapping to this corrected target | Current assessment |
| --- | --- | --- |
| Coordinator startup, router, scope/search, editor/review, focus/visibility sequencing and teardown | Actual untracked coordinator SHA-256 is identical to analysis-001; correction adds protection inside its awaited History operation | Earlier source analysis remains applicable to the unchanged coordinator; current focused tests exercise the affected startup/teardown paths. ANALYSIS-001 is independently rechecked here. |
| Session readiness/retry/version boundary | Current baseline diff still contains the same three state fields and narrow update intents | No correction changes this boundary. |
| Existing preferences, live host/jobs and time scheduling | Current baseline diff for withPreferences, LiveSyncService and withTimeRefresh is empty, as in the earlier target | No new owner, registration, timer or persistence policy introduced by this correction. |
| App transition adapters | App private start is removed; lifecycle still forwards presentationReady, with an executed one-call regression | Stage-two adapter acceptance remains scoped; stage-three minimal root and shell extraction are not approved by this recheck. |
| Original broad test/build evidence | Original report describes its own earlier identity | Historical evidence is not represented as a new full approval. Current approval here is bounded to ANALYSIS-001 and correction-related regression, supported by current 90-test execution and exact identity. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | History restore guard / unchanged coordinator and time scheduler | Source observation; no runtime cost measurement | Correction adds no timer, poll, request, process or file/journal read. Restore compares two scalar lifetime values once per completion. Unchanged time scheduler retains local at-most-minute boundary checks, hidden-tab pause and date-triggered requests described in analysis-001. |
| Cache lifetime versus interval and refresh duration | restoreEpoch / unchanged startup single-flight and preference deduplication | Source observation | No cache lifetime or interval change. The new restore epoch is an invalidation counter, not a cache; startup promise coalescing and 350 ms preference debounce remain unchanged. No refresh-duration measurement made. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | History closure / existing store | Source observation | One scalar counter is added; no accumulating collection or file. Existing bounded preference maps and unchanged session-lifetime reader draft Map retain the prior report's characteristics; not re-audited broadly. |
| Repeated full reads where a change check would do | Saved-zone validation and existing startup reads | Source observation | Same optional saved-zone timeline probe; same startup/catalog/state/info reads and scope refresh sequence. No extra full read is introduced. Server read cost is outside this bounded frontend recheck. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Correction and coordinator | Source observation | No executable discovery, process launch, package-manager lookup or new timeout-bearing operation. Editor/server and transport behaviors are unchanged from the mapped milestone target; not re-audited. |

## Findings

**No findings** from this bounded recheck. No IDs in reserved range ANALYSIS-021–040 were needed.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=a304897 baseline=a304897 files=16 diff=7e3fa53dd147 untracked=2/afea60c4084f` | Guard before every restoration write, invalidation of restore epoch, current actual-AppStore delayed-response test and normal/fallback startup regressions; 90 tests pass | **Verified**. The previously observed post-disposal timezone/History publication is prevented. Orchestrator owns finding closure. |

## Assessment and limitations

ANALYSIS-001 is independently verified on the corrected frozen identity. Expected behavior is no timezone/History publication when saved-zone validation completes after disposal; the actual-store regression now retains all asserted fields. The guard precedes writes on both saved-zone success and fallback paths, and the unchanged coordinator activity guard stops subsequent startup steps.

This is a bounded correction recheck with regression coverage, not another full milestone/final-shell audit. No performance measurements or broader browser/visual acceptance claims are made. Prior outside-sandbox browser/Context7 requests were user-aborted; neither was retried or bypassed, and no provider restriction is inferred. UI remains client-neutral; MCP/integration code is unchanged.

Only this new report and its assigned evidence directory were written. No source, old report/evidence, planning/task/ledger, branch or commit changes were made. Current-target identities match exactly; no decision or further correction is requested by this analysis.
