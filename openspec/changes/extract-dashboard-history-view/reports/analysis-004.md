# Analysis report: extract-dashboard-history-view / 004

## Review target

- Reviewer / role: final_analysis / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.169.0 / delegated subagent, Default mode / gpt-6.1-sol (role-configured ID; separate runtime model introspection unavailable). Client version observed with `codex --version`.
- Date: 2026-11-21T17:27:54Z.
- Change root / assignment: `openspec/changes/extract-dashboard-history-view` / ANALYSIS-REV-004, group 4 milestone and final implementation analysis.
- Task and requirement references: [proposal](../proposal.md), [design](../design.md), [tasks](../tasks.md), tasks 4.1-4.4 and 5.1-5.4; unchanged work-dashboard behavior and openspec-browser search/reading contracts identified by the proposal.
- Scope and relevant neighboring paths: `dashboard/`, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`, and `evidence/dev-006/compare-history-captures.mjs`. Inspected History view/state, shell/template, shared stylesheet, retargeted tests, and unchanged Search, display/catalog, root-store, refresh declarations, load arbitration, Daily view, browser configuration and fixture launcher.
- Reading limits and paths read outside scope: no exclusions. Outside the implementation scope, read `.agents/roles/code-analyzer.md`, `.agents/roles/project-facts.md`, `.agents/templates/analysis-report.md`; executed `scripts/review-identity.ps1`; read change-local proposal/design/tasks, `reports/findings.md`, `reports/analysis-001.md`, `reports/analysis-002.md`, `reports/analysis-003.md`, `reports/qa-004.md`, and `evidence/baseline-browser/capture-history.mjs`. Enumerated change-local report/evidence filenames. No orchestrator workflow was read.
- Baseline commit: `f80a3b998d6a151fe7e2543d1c8f97265c865f9b`.
- Prior reports / rechecked findings: [analysis-003.md](analysis-003.md), [qa-004.md](qa-004.md), and [current ledger](findings.md). ANALYSIS-021 / duplicate QA-041 and ORCH-001 / QA-021 are regression constraints; ORCH-002's restored source rules were inspected, with independent rendered verification assigned to QA.

Implementation identity before analysis and after the source/static analysis was identical:

```text
./scripts/review-identity.ps1 -Baseline f80a3b998d6a151fe7e2543d1c8f97265c865f9b -Paths dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs

HEAD: f80a3b998d6a151fe7e2543d1c8f97265c865f9b
Baseline: f80a3b998d6a151fe7e2543d1c8f97265c865f9b
Paths: dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs
Manifest (A added, M modified, D deleted, ? untracked):
  ? dashboard/src/views/history-view.html
  ? dashboard/src/views/history-view.scss
  ? dashboard/src/views/history-view.ts
  ? openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs
  M dashboard/src/app.history.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.links.spec.ts
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/with-history.spec.ts
  M dashboard/src/state/with-history.ts
  M dashboard/src/styles.scss
  M docs/roadmaps/dashboard-modernization.md
Tracked diff SHA-256: a5c7ec531974d85e9642d75542bdea081d8c46b92e09f4ebd5372c36bbf8fbc6
Untracked file SHA-256:
  bab2cafbfcd46108f3087a7b19e0032e3dfc213835500b7888dd3cc2b7179b32  dashboard/src/views/history-view.html
  9408ca5bbb581f5608c090c060c3b35a1354fe4aa6d17dce0c37c697f3ddb1bb  dashboard/src/views/history-view.scss
  bb3c0742f69b1b1a4fafb8f6a9cbcb6738bb37cda7282e367b1eeafb30e965ee  dashboard/src/views/history-view.ts
  b61fdf135d9ab42c5a7b393cc8a3520cfed44439d07384264e455b1fc998026d  openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs
Summary: head=f80a3b9 baseline=f80a3b9 files=13 diff=a5c7ec531974 untracked=4/99e28e8555e0
```

Before/after identity: all lines above match both observations and the supplied frozen identity. No unexpected implementation mutation was observed. Reports, logs, screenshots and tracking documents are excluded; the actual comparison helper is included. Source references below mean this reviewed working-tree identity over the baseline, including the untracked files identified above.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and component lifetime | Inspect `views/history-view.ts:17`, its template, `state/app-store.ts`, and `state/with-history.ts:16` | Drafts, range, focus, results and query remain in the root store. The view injects it as protected readonly and calls it directly for pure projections/lookups. Outputs type row/insight selection plus optional day, day selection, remember and accepted timezone events. No view refresh registration or teardown invalidation exists. | Matches the design. Recreation test in `app.reliability.spec.ts:148` retains a draft across a switch and exercises drawer-to-reader navigation. No runtime execution claimed. |
| Geometry and simplification | Compare removed `App` geometry methods against `state/with-history.ts:108-139` and added geometry assertions | Range-day arithmetic, width minimum and scale multipliers, tick cadence/UTC labels, noon placement, clipping and minimum span width are retained. Local reuse of the day count avoids the prior repeated calls within the tick loop. | No changed geometry semantics found. No timing improvement was measured. |
| Shell boundary and applied snapshot | Inspect `app.ts:180`, `:692`, `:943`, `:1093`, `:1895`, `:2011`, `:2093` and the History loader | Detail reads the applied `historyQuery` signal through its remaining shell getter, preserving the loaded snapshot rather than rebuilding from current drafts. User preference events use the existing save pipeline; accepted timezone events rearm, remember and refresh once. Focus remains temporary. | Required shell adapters have real remaining consumers. Removed build-query/detail-query aliases and broad test-only bounds/range/ticket setters have no production replacement exports. The shared journal dispatcher and clock/preferences/reader policy remain intentional transitional owners. |
| Refresh/search regressions | Inspect current Search, shell registration, teardown and `refresh-jobs.ts`; compare working diff with the checkpoint | Search runtime and registrations are unchanged by this delta. History and History-more retain separate NewestLoads keys; no competing History registration was added. Search still owns its single search/shell slot; the test seam excludes that slot. | No added polling, fetch/save effects or refresh owner found. Existing LiveSync status-announcement effect is unchanged. |
| Assertion preservation | Review diffs in `app.history.spec.ts`, `app.links.spec.ts`, `app.reliability.spec.ts`, `with-history.spec.ts`; inspect restored Search cases | History setup now uses normal draft/validation intents; existing outcomes remain. Search overlap/clear success assertions remain at `with-search.spec.ts:70`; both real App unauthorized-state cases remain at `app.reliability.spec.ts:661` and `:681`. | No assertion weakening found in this delta. Added ownership/geometry coverage is proportional. Execution is assigned to QA. |
| Style scope and declarations | Compare removed global blocks and responsive overrides with `history-view.scss`; inspect retained shared selectors; bounded inline Node normalization against `git show f80a3b9:dashboard/src/styles.scss` | All 69 History rule blocks, excluding the new block host, match original selector-subset declarations after whitespace normalization. Includes the two restored segmented button rules and responsive declarations. Shared daily-panel, stat cards, tokens and TicketList internals remain global. | Source check passed: 69/69 matches, zero unmatched. This checks declaration preservation, not compiled specificity or rendered equivalence. Responsive ordering and shared descendant scope were also inspected; independent final visual/cascade evidence remains pending. |
| Acceptance helper safety and metrics | Inspect `evidence/dev-006/compare-history-captures.mjs:1-78`; `node --check openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs` | Fixed 16 pairs from change-local baseline-v3 and current-v2 screenshot directories, processed sequentially. Browser evaluates image data URLs without dashboard navigation or authorization access. Dimension changes are reported explicitly. Pixel count means any RGBA channel differs; percentage divides by image pixels; mean absolute channel delta includes four channels; bounds are inclusive changed-pixel coordinates, null for equality. | Syntax passed; formulas are internally consistent and truthful raw metrics. This is a reporting helper with human acceptance, not a thresholded visual assertion. No helper execution or pixel result is claimed. Browser is closed in finally after successful page creation. Its bounded input set does not replace the caller's overall run deadline. |
| Baseline harness regression | Read the already accepted baseline capture helper and QA-004 outcome | Theme is asserted before captures; shared search waits for a successful API response, known fixture match and settled rendered count/rows. Fixture uses a disposable data directory and selected free port; cleanup owns its child/browser. | Existing ORCH-001 / QA-021 corrections remain in source. No baseline replay, changed harness or broad re-review was performed. |
| Architecture and roadmap | Read architecture and roadmap ownership/cascade rules | Root store, explicit async intents and shell boundaries follow the roadmap. The roadmap records implementation complete/final acceptance pending and names step 4/5 destinations for retained responsibilities. Architecture's API/snapshot/live behavior remains accurate. | No documentation contradiction found. Final status and tasks remain the orchestrator's acceptance work. Shell extraction question stays outside this change. Dashboard changes are client-neutral; no integration/MCP parity surface changed. |
| Proportional static check and hygiene | `git diff --check -- dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md`; inspect new source/helper and changed lines | Exit 0; only Git line-ending advisories. Reviewed additions use synthetic fixture content; helper carries no authorization material. Report uses repository-relative paths. | Passed for reviewed text. Historical evidence/screenshots were not rescanned or represented as independently accepted here. |
| Functional/build evidence | Assignment and current ledger, not independent execution | Frozen target is reported by the developer as 471 dashboard tests, 500 .NET tests, warning-free Release build and 689.46 kB initial bundle. Final browser/realtime/visual evidence was still being produced during this review. | Tests/build/browser launches explicitly not run by this role to avoid concurrent harness interference. Reported counts are attribution, not this reviewer's test results. Final runtime/visual acceptance remains pending. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | History view/store; retained shell clock; unchanged Search | Source observation, unmeasured | History adds no timer. The visible ready shell wakes at the next boundary or within 60 seconds: normally at most one wake/minute (60/hour), checks the local day, ticks projections and scans existing board/activity arrays to rearm. An unchanged local day causes zero History/Search HTTP requests, processes, filesystem hashes or journal reads from this path. A changed relative day refreshes selected History once; selected Daily follows its existing path. Hidden pages disarm it. Search has one 300ms edit debounce, not an idle interval. Existing event-driven live reconciliation is unchanged. |
| Cache lifetime versus interval and refresh duration | Applied History query/timeline and Search result | Source observation | One current timeline/query and one search result are retained without a TTL. Reloads come from existing controls/live/startup/day changes, not expiry. Same-scope History refresh may make sequential continuation calls to restore the already loaded row count; its snapshot stays fixed. No new cache/poll mismatch or refresh interval exists; durations were not measured. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | History rows/ticks/drafts; Search; NewestLoads; retained preferences | Source observation | Continuation can retain all rows in the selected result; no fixed client row cap is added, so memory/DOM remain proportional to selected work items and activity dates. This is preserved behavior, not a newly introduced regression. Ticks are recomputed for the range: day scale limits them to about 45; week/month counts grow with custom-range length. One current query/result/draft set and a fixed set of loader keys do not accumulate per interaction. Reader document/position recency bounds and the 64 KiB preference-fitting pipeline stay in the shell. No new map/file accumulation is introduced. |
| Repeated full reads where a change check would do | History geometry/loading; shared Search | Source observation | Presentation reads in-memory signals; tick construction repeats during view checks as the former App method did, without disk/API reads. Explicit reloads retain the established same-scope page traversal, and empty Search causes no API request. Server-side journal/search scan implementations are unchanged and were not profiled; no newly added repeated full read was found. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Runtime extraction; offline comparison/capture infrastructure | Source observation / not applicable to runtime | Runtime History/Search code discovers no executable. Comparison resolves Playwright relative to dashboard/package.json and requests installed msedge; it reads 16 known local PNG pairs and closes its browser, with no overall deadline in that helper. The accepted capture harness resolves the SDK from explicit DOTNET_ROOT, uses fixed Release artifact locations and a free fixture port. Alternate install discovery is not a product requirement of these acceptance-only helpers. No browser/tool launch or timeout experiment was performed here; caller-owned run bounds remain necessary. |

## Findings

**No findings.** No new finding IDs from ANALYSIS-061 through ANALYSIS-080 were consumed. No speculative performance recommendation or new deferred work is proposed.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ORCH-002 | Full frozen identity above; `history-view.scss:60` and `:70` | Restored segmented button and selected declarations match the baseline mixed rules. The 69-block source comparison includes both. | Source correction verified; rendered correction not performed by this role and remains pending QA. Ledger status is unchanged. |
| ANALYSIS-021 / duplicate QA-041 | Same target | Successful-overlap and cleared-pending Search outcomes plus both App authorization assertions are still present as described above. | Regression source check passed; prior independent acceptance remains the runtime evidence. |
| ORCH-001 / QA-021 | Unchanged accepted baseline helper | Theme and settled-search guards remain; QA-004 records the prior full 16-image replay. | Regression source check passed; no new capture/replay claimed. |

## Assessment and limitations

The frozen implementation is consistent with the approved History extraction and the existing architecture. State, drafts, geometry and API arbitration have a single root owner; view events preserve the shell boundaries; removed adapters and test-only setters are replaced by normal ownership rather than another bridge layer. No concrete maintainability, architecture or newly introduced steady-state cost defect was found.

The source comparison proves declaration preservation, not visual equivalence after encapsulation. This report does not accept pending screenshots, browser suites or realtime results, and does not close ORCH-002. Independent final QA must assess the actual corrected rendering and required runtime evidence before completion. The helper's raw pixel metrics also need interpretation for fixture-dependent text/time differences; no perceptual or pass/fail meaning is inferred from them.

No source, tests, configuration, plans, tasks, ledger, branches or commits were changed by this role. Only this assigned report was written. No browser, server, live installation, real journal or user dashboard was accessed. The before/after implementation identity matches exactly. The orchestrator owns triage, ledger status, final task reconciliation and acceptance after all required evidence arrives.
