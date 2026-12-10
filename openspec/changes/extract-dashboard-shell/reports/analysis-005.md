# Analysis report: extract-dashboard-shell / final source 005

## Review target

- Reviewer / role: ANALYSIS-REV-005 / code-analyzer.
- Client / version / mode / model: Codex / runtime client version unavailable / delegated independent final source review / role-selected `gpt-6.1-sol`, high reasoning; runtime-resolved model ID is not independently exposed.
- Date: 2026-12-10T09:10:24Z.
- Change root / assignment: `openspec/changes/extract-dashboard-shell` / ANALYSIS-REV-005.
- Task and requirement references: [tasks 3.7, 3.8, 3.9, 4.4 and 4.5](../tasks.md); [design decisions 1–6](../design.md); unchanged dashboard, reader, feedback and Daily behavior requirements.
- Scope and relevant neighboring paths: `dashboard/src`, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`; zero-diff checks also cover browser suites and dependency manifests.
- Reading limits and paths read outside scope: read role/facts/template, proposal/design/tasks, ANALYSIS-003/004 and their checks; no orchestrator workflow, capture harness implementation or new QA report was read. Parent-supplied QA-008 execution results are attributed below. Product/source, implementation docs, earlier evidence, planning and ledger were not written.
- Baseline commit: `93eb3a6d6e44a493a8fd29f29f77debb5ce0dd5d`.
- Implementation identity: `head=93eb3a6 baseline=93eb3a6 files=21 diff=0dfddab203aa untracked=3/9015a4612c88`; full manifest, tracked diff SHA-256 and three untracked component hashes are in [checks](../evidence/analysis-005/checks.md).
- Before/after identity: identical scoped manifests and hashes; also identical to ANALYSIS-004's corrected target. No unexpected product mutation.
- Prior reports / rechecked findings: [ANALYSIS-003](analysis-003.md) and [ANALYSIS-004](analysis-004.md); existing ANALYSIS-041/042 corrections remain present. Their ledger disposition belongs to the orchestrator.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Minimal root and persistent presentation | Inspect root/shell/template; compare baseline template after removing its outlet | Root composes RouterOutlet and one shell; moved template is an exact normalized text match; reader/detail siblings remain outside readiness/search/view conditions | Passed for source ownership. Existing actual-root persistence/registration regression is unchanged; no new runtime claim. |
| Coordination, lifetime and event ownership | Inspect shell lifecycle/browser adapters; confirm coordinator/store/reader/detail/routes have no content delta from the accepted checkpoint | One shell attachment/start path, existing session disposal, detail-first keyboard dispatcher and host-scoped Retry target lookup; no second store/live host | Passed. Earlier sequencing/disposal/live analysis maps to the unchanged owners. |
| Boundary complexity and member cleanup | Inspect remaining shell methods and corrected focus action; caller/member search | No key/Ongoing remnants or History load wrapper; focused day calls store focus then one store load; UI-facing intent adapters stay next to presentation | Passed. No generic event bus, second state tree or new abstraction is introduced. |
| Style ownership and responsive consumers | Inspect shell SCSS/global diff and reader task-label consumer; compare target hashes to ANALYSIS-004 | Shell HTML/SCSS and corrected global shared-label rule match the previously verified target | Passed at source level. Full computed-style and pixel equivalence remains required and was not performed here. |
| Test ownership and substantive coverage | Inspect root persistence and History additions, retargeted helper signatures and prior current-target mapping | Actual owners are used; root instance and subscription/registration assertions remain; History focus/load order regression remains | Passed for inspected mapping. Current target matches ANALYSIS-004's 92-test executed regression. Parent attributes full units and browser execution to QA-008; no duplicate test run was needed. |
| Documentation and architecture | Compare changed ownership text to source; validate local link targets | Zero broken local targets; coordinator/shell/root and global shared style boundaries are accurate; docs explicitly retain pending visual acceptance | Passed for present source/status. A future completion-wording edit needs its own stable-target review; this report cannot approve text not yet written. |
| Patch integrity and stable target | Scoped diff check; before/after review identity | [Checks](../evidence/analysis-005/checks.md) | Passed. Git's informational line-ending warning introduces no content difference in the identity. |
| Full visual/runtime acceptance | Parent assignment and current pending-acceptance wording | Harness correction and paired matrix remain separate work | Not performed by this source review. No completed feature, packaged/live-client execution or full visual approval is claimed. |

Carry-forward mapping:

| Prior coverage | Current target mapping | Current assessment |
| --- | --- | --- |
| ANALYSIS-003 minimal root/template, persistent overlays, keyboard and lifetime boundary | Shell HTML/SCSS hashes match; corrections only removed unused TypeScript wrappers and restored the shared label rule; current source identity equals ANALYSIS-004 | Unaffected source coverage carries forward. |
| ANALYSIS-003 accepted coordinator/store/domain owners and unchanged scheduling | Zero content diff from the accepted checkpoint for those owners, router anchors and browser suites | Existing structural analysis carries forward; no renewed runtime measurement is implied. |
| ANALYSIS-004 ANALYSIS-041/042 corrections and focused regression | Complete source identity matches exactly; correction source is still present | Current correction evidence carries forward. QA-008's parent-reported actual label/copy and browser checks remain separate evidence. |
| ANALYSIS-003/004 test migration and pending-status documentation | Same current corrected target; fresh source comparison and local-link check passed | Coverage carries forward without a new completion claim. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Shell adapters and unchanged time/live services | Source observation; no runtime measurement | Passed for change-local ownership: the shell adds no polling/timer/request/process/file/hash/journal-read loop. Existing time refresh wakes each minute or earlier boundary; a boundary-free visible idle hour gives about 60 local date/array reevaluations with no HTTP/process/file/journal work from that timer. A day boundary may trigger the existing active-view load. Transport keepalive cost is unmeasured. |
| Cache lifetime versus interval and refresh duration | Existing preference persistence, startup single-flight and live coalescing | Source observation | Passed for unchanged policy: no new cache/TTL/interval. Explicit preference saves remain debounced at 350ms; composition does not add another save/cache owner. Refresh durations and hit rates were not measured. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Shell transient signals; existing preference and reader stores | Source observation | Passed for extraction scope: no new growing collection/file. Existing preferences retain 100 positions, 200 remembered documents and 60KiB fitting. The existing session reader draft map is unchanged; this review claims no new bound or remediation for it. |
| Repeated full reads where a change check would do | Existing coordinator/store domain loads | Source observation | Passed for unchanged request behavior: the shell preserves existing explicit intents; no duplicate catalog/document/journal read path. Server read cost is outside this frontend source change. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Shell browser adapters and coordinator editor intent | Source observation | Not applicable to new source: the shell performs no executable/data-directory discovery or process launch. Existing server editor lookup is unchanged and outside target. |

## Findings

**No findings.** No IDs from the reserved ANALYSIS-081 through ANALYSIS-100 range were used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-041 | `0dfddab203aa / 3 / 9015a4612c88`, unchanged from ANALYSIS-004 | Source still retains global `.sidebar-label` narrow-width rule and unchanged reader consumer; complete source identity matches the verified correction | Verified for continued source presence. No new computed-style probe by this role; prior runtime evidence remains separately attributed. |
| ANALYSIS-042 | Same identity | Unused key/Ongoing/History wrapper search; focused day still invokes store focus before one direct load; exact target mapping to ANALYSIS-004 regression | Verified for continued source presence; no new wrapper introduced. |

## Assessment and limitations

The current source is coherent with the agreed shell/coordinator/minimal-root architecture and introduces no new finding. The complete review identity matches the accepted corrected source before and after analysis. Earlier source and correction evidence maps forward explicitly; parent-reported QA-008 execution covers the unchanged functional target. Repeating all tests without a source change or new concern would add no missing acceptance evidence, so this review used source checks and exact identity mapping instead.

Full paired visual/computed-style acceptance remains pending. Documentation correctly states that status, and final completion wording has not yet been reviewed. This report approves neither missing visual evidence nor overall feature completion. No runtime performance measurement, standalone packaged execution, live installation access or integration/MCP client behavior was performed or claimed; this dashboard change is client-neutral. Only this new report and its assigned evidence were written. The orchestrator owns final triage and completion decisions.
