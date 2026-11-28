# Analysis report: extract-dashboard-history-view / 005

## Review target

- Reviewer / role: capture_analysis / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.169.0 / delegated subagent, Default mode / gpt-6.1-sol (assignment-resolved ID; separate runtime model introspection unavailable). Client version observed with `codex --version`.
- Date: 2026-11-21T18:15:24Z.
- Change root / assignment: `openspec/changes/extract-dashboard-history-view` / ANALYSIS-REV-005, narrow stable capture-only delta and QA-101 recheck.
- Task and requirement references: [tasks](../tasks.md) 1.2, 4.3 and 5.4; unchanged product and visual equivalence requirements carried from [analysis-004](analysis-004.md) and [QA-006](qa-006.md).
- Scope and relevant neighboring paths: `evidence/baseline-browser/capture-history.mjs`, `evidence/dev-006/compare-history-captures.mjs`, [DEV-007](../evidence/dev-007.md), and the named baseline/current DEV-007 matrix. Product source and architecture coverage are carried forward, not reopened.
- Reading limits and paths read outside scope: no product changes, broad suites, new captures, speculative redesign, or new suggestions. Read the two assigned helpers, DEV-007, analysis-004, QA-006, tasks, and architecture reference; enumerated report/evidence/matrix filenames. Outside this change, read `.agents/roles/code-analyzer.md`, `.agents/roles/project-facts.md`, `.agents/templates/analysis-report.md`, the find-docs skill, and `docs/architecture.md`; executed `scripts/review-identity.ps1`, Git read-only checks and client version lookup. Read ignored `artifacts/history-capture-dev-007/{baseline-capture,current-capture,comparison}.log`. Retrieved pinned Playwright clock docs through Context7. No orchestration workflow was read.
- Baseline commit: `f80a3b998d6a151fe7e2543d1c8f97265c865f9b`. DEV-007 separately identifies its detached screenshot baseline as `0376563f50a1a43a9811e76b9a5e11bbce740373`; that visual baseline is not the review-diff baseline.
- Implementation identity: complete before and after outputs are retained in [identity-before.txt](../evidence/analysis-005/identity-before.txt) and [identity-after.txt](../evidence/analysis-005/identity-after.txt). Command and full manifest/hashes are recorded below.
- Before/after identity: byte-for-byte identical and equal to the reserved target; no unexpected implementation mutation observed.
- Prior reports / rechecked findings: [analysis-004](analysis-004.md), [QA-006](qa-006.md), canonical QA-101; preserve ORCH-001 / QA-021, ORCH-002 and ANALYSIS-021 / QA-041 regression coverage.

```text
HEAD: f80a3b998d6a151fe7e2543d1c8f97265c865f9b
Baseline: f80a3b998d6a151fe7e2543d1c8f97265c865f9b
Paths: dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-history-view/evidence/baseline-browser/capture-history.mjs openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs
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
  M openspec/changes/extract-dashboard-history-view/evidence/baseline-browser/capture-history.mjs
Tracked diff SHA-256: f2fe0afe36f33dd4e3dadf23814b74bdffdbfd869b743f2327572a4df54d15c8
Untracked file SHA-256:
  bab2cafbfcd46108f3087a7b19e0032e3dfc213835500b7888dd3cc2b7179b32  dashboard/src/views/history-view.html
  9408ca5bbb581f5608c090c060c3b35a1354fe4aa6d17dce0c37c697f3ddb1bb  dashboard/src/views/history-view.scss
  bb3c0742f69b1b1a4fafb8f6a9cbcb6738bb37cda7282e367b1eeafb30e965ee  dashboard/src/views/history-view.ts
  8e494463184b35d0676a0909c31a13c60ab9d1b5f60a19557e445f13d2fff38e  openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs
Summary: head=f80a3b9 baseline=f80a3b9 files=14 diff=f2fe0afe36f3 untracked=4/fc2b2b328262
```

Command, before and after:

```powershell
./scripts/review-identity.ps1 -Baseline f80a3b998d6a151fe7e2543d1c8f97265c865f9b -Paths dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-history-view/evidence/baseline-browser/capture-history.mjs openspec/changes/extract-dashboard-history-view/evidence/dev-006/compare-history-captures.mjs
```

For explicit product coverage mapping, the prior identity command excluding the newly tracked capture helper still produces tracked diff SHA-256 `a5c7ec531974d85e9642d75542bdea081d8c46b92e09f4ebd5372c36bbf8fbc6`, exactly as analysis-004 and QA-006. All three untracked History view hashes also match those reports. The only changed untracked input is the comparison helper, now `8e494463184b35d0676a0909c31a13c60ab9d1b5f60a19557e445f13d2fff38e`. The added capture helper accounts for the new tracked identity above.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Product architecture, ownership, complexity and styles | Carry analysis-004 and QA-006 against the matching product identity above | Analysis-004 covers root-owned drafts/results/query, unchanged geometry, shell adapters, Search registration, lifetime, assertion preservation, all 69 moved History style blocks, architecture and roadmap. QA-006 covers rendered segmented controls. | Applicable without rerunning or reopening product work. Dashboard is client-neutral; no integration/MCP parity surface changed. |
| Capture readiness and scope | Inspect capture helper at lines 57-72, 178-212, 214-340 | Every History shot waits for settled loading, All repositories selected and nine repository controls, required daily/insight/footer content, expected state, and repeated stable document/section geometry. Final snapshots require 74 default items, 2 focused items or 2 DEP-12 items, with corresponding filter/focus flags. Narrow width temporarily expands only to select the same scope, then restores the viewport. | Corrects QA-101's heading-only readiness. Missing activity day fails rather than silently capturing default. State count and content assertions agree with final baseline/current logs. |
| Bounds across screenshot | Inspect stable-poll and snapshot paths at lines 214-340 | Stable polling compares document and section bounds; immediate History ready/before snapshots use the same ordered rect representation. A shot is retained only when before/after bounds match and requested state remains valid. Shared Search stabilizes panel/document bounds, then checks its rendered count before/after and compares the two screenshot snapshots. At most two capture attempts and one readiness re-entry occur. | No unbounded retry or relaxed state fallback found. Rectangle coordinates round to 0.01 CSS pixels in snapshots; this is a capture stability guard, not a proof of raster identity or a visual acceptance threshold. |
| Date API semantics | find-docs skill; `npx ctx7@latest library Playwright "Clock.setFixedTime keeps timers running compared with Clock.install"`; then `npx ctx7@latest docs /microsoft/playwright/v1.64.1 "Clock.setFixedTime keeps Date.now new Date constant while timers run normally; contrast Clock.install overriding timers"` | Pinned [Playwright clock API](https://github.com/microsoft/playwright/blob/v1.64.1/docs/src/api/class-clock.md) states fixed-time mode leaves scheduling active; installation replaces timer-related APIs. The helper sets fixed time before navigation, once per page. | API usage supports fixed browser date projections while debounce/live/render scheduling advances. Browser time is fixture-relative; these captures do not test midnight or DST. Those contracts retain prior unit coverage. |
| Existing theme/search guards | Inspect lines 60-62, 96-113, 158-175 and 214-236 | Theme is asserted for each shot; Search still requires successful POST response, known activity-timeline/design.md match, exact normalized counter and matching row count. It additionally checks stable bounds and state around capture. Existing theme persistence delay remains. | ORCH-001 / QA-021 guards preserved and strengthened; no assertion narrowing or changed search product behavior. |
| Matrix and comparison coherence | Enumerate `screenshots/dev-007/{baseline,current}`; read comparison helper and DEV-007/logs | Exactly 16 expected names in each directory: four states × dark/light × 1440/600. Capture filenames match comparison input names. Comparison defaults point to these new directories, with explicit BASELINE_DIR/CURRENT_DIR overrides. Per-pair read/decode remains sequential across the finite matrix. | All 32 files present. Saved logs have 16 successful capture records per checkout; DEV-007 tables and saved comparison output agree. No comparison browser or capture was launched by this reviewer. |
| Pixel metrics | Inspect comparison helper lines 24-70 and saved comparison output | Dimensions reported separately on mismatch; differing-pixel count checks any RGBA channel; percentage divides by pixels, mean delta by pixels × four, maximum by individual channel, and bounds are inclusive/null for equality. | Internally coherent raw metrics. Saved results: all dimensions agree; 13 exact pairs; focused dark/1440 has 60 changed pixels/max 3, default light/600 319/max 14, focused light/600 44/max 16. No pass/fail or perceptual equivalence is inferred from these values. QA owns the actual independent visual acceptance. |
| Safety and resource lifetime | Inspect fixture/launcher/cleanup at lines 10-40, 117-155; comparison browser cleanup | Capture uses a random fixture under artifacts, explicit fixture data/repository paths, a selected loopback port and owned child/browser; authorization remains in memory and output images carry fixture UI. It closes its browser, terminates its own host and removes fixture data only after that child exits. Comparison only loads local PNG data URLs and closes its browser. | No real data, client configuration, installation or user dashboard accessed in this review. These one-shot helpers retain caller-owned overall deadlines; fixture generation/fetch are not themselves hard-bounded by all surrounding retry counts. This inherited constraint is recorded, not a new suggestion. |
| Syntax and text checks | `node --check openspec/changes/extract-dashboard-history-view/evidence/baseline-browser/capture-history.mjs`; corresponding comparison helper command; `git diff --check -- dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-history-view/evidence/baseline-browser/capture-history.mjs` | All exit 0; Git emits only line-ending advisories. New helper text and report were inspected for secrets, personal paths and fixture residue in real documents. | Passed. The capture's auth-related code identifiers contain no credential values. Screenshots are independently inspected by the separately assigned QA role; this report makes no screenshot hygiene or visual acceptance claim. |
| Carried unit/build/browser coverage | Map unchanged product to QA-006 and analysis-004 | QA-006 independently passed 471 dashboard units; it attributes warning-free Release build and 500 .NET tests to DEV-006 evidence, and final 61-browser plus 10-realtime runs to the frozen final developer logs. Analysis-004 source/style coverage remains valid. | Carried coverage, not new executions by this reviewer. No broad suite, build, capture or browser launch was repeated. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | One-shot capture/comparison; unchanged product | Source observation; inherited product analysis | Helpers have no steady-state service or post-completion interval. Capture polls bounded readiness windows with DOM reads; comparison has 16 pairs. Existing product runtime analysis in analysis-004 applies unchanged: no new History timer or idle API/process/file/journal work. |
| Cache lifetime versus interval and refresh duration | Capture stability marker; comparison image buffers; unchanged product | Source observation | One page-local previous-bounds/stability record is overwritten each poll; no expiring cache/poll relationship. Comparison retains only current-pair buffers/images, not a growing matrix. Product applied-query/result cache behavior is unchanged. No refresh duration was measured here; DEV-007 reports 45.0s baseline and 40.1s current whole captures. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Output matrix, fixture, snapshots | Source observation | Fixed four pages and four shots per page produce 16 filenames per selected output directory; retries overwrite a filename. Snapshot record is one per page. Fixture cleanup is child-lifetime guarded. Repeated runs into arbitrary new output directories are operator-managed evidence, not product accumulation. Prior product row/tick/preferences bounds from analysis-004 remain applicable. |
| Repeated full reads where a change check would do | PNG comparison and capture polling | Source observation | Exactly 32 PNG reads and full RGBA comparisons are required for this finite visual report. DOM snapshots read a small fixed selector set. No newly added repeated journal/tree/file read in product or idle loop. No profiling was needed for the one-shot evidence delta. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Capture .NET/Playwright and comparison browser | Source observation | Explicit DOTNET_ROOT supplies dotnet.exe; fixed Release DLL paths select fixture/app; Playwright resolves through dashboard/package.json and installed msedge. No product discovery changed. DOM waits have explicit 5-30s limits, capture attempts are finite, child exit wait is 10s. Helpers require caller overall run bounds because synchronous fixture generation, fetch and some browser operations are not bounded by the readiness loops. No external process was launched for capture/compare here. |

## Findings

**No findings.** No new IDs from ANALYSIS-081 through ANALYSIS-100 were consumed. This recheck adds no new suggestions.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| QA-101 | Full capture-inclusive identity above | Inspected both helpers, exact state/scope/content gates, fixed-date semantics, stable geometry and before/after snapshot checks; syntax passed. Matrix names and final saved logs/DEV-007 metrics agree. | Source correction verified. Fresh independent rendered/capture acceptance is assigned separately to QA; this role does not close the finding. |
| ORCH-001 / QA-021 | Same target | Theme assertion and successful/known/settled Search response and row-count guards remain; three matches are recorded for final matrices. | Regression source check verified; prior acceptance carried. |
| ORCH-002 | Unchanged product identity matched to analysis-004 / QA-006 | Prior 69-rule source comparison and independent rendered segmented-control checks retain identical product inputs. DEV-007 supplies the repaired full matrix for separate QA acceptance. | Prior product correction coverage carried; this report does not replace QA visual acceptance. |
| ANALYSIS-021 / duplicate QA-041 | Unchanged product identity matched to prior reports | Product tracked diff and all three untracked view hashes match; prior independent 471-unit and reported browser results apply. | Regression coverage carried; no rerun or assertion change claimed. |

## Assessment and limitations

The capture-only correction is coherent with QA-101 and the intended 16-state acceptance matrix. It preserves scope/theme/search guards, avoids fake-timer interference, and fails when the expected ready state or screenshot bounds are unstable. Comparison inputs, names and raw metrics agree with DEV-007. No concrete new complexity, architecture or cost defect was found within this narrow recheck.

The unchanged product is explicitly covered by analysis-004 and QA-006, including 471 dashboard units, 500 .NET tests, warning-free Release, 61 browser tests and the 10-test realtime repeat at their stated evidence levels. Those checks were not rerun. Saved developer logs and metrics were read, not reproduced; all 32 screenshots were enumerated, not independently rendered or visually accepted here. Date projection stability does not constitute time-boundary testing. No performance hypothesis is represented as a measurement.

Only this report and its assigned identity evidence were written. No product, tests, helper, images, planning, tasks, ledger, prior report, branch or commit was changed. No live installation or real journal was accessed and no probe was left running. Before/after full target identity matches exactly; no unexpected target mutation occurred. The orchestrator owns triage and ledger status, and separate QA owns the repaired matrix's independent acceptance.

