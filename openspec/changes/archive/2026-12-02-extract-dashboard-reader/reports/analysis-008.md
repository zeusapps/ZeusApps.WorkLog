# Analysis report: extract-dashboard-reader / 008

## Review target

- Reviewer / role: independent overlay milestone review / code-analyzer.
- Client / version / mode / model: Codex; assignment identifies CLI 0.172.0; Default specialist mode; native role model `gpt-6.1-sol`, high reasoning. Runtime-resolved model ID was not independently exposed.
- Date: 2026-12-02 19:48 UTC.
- Change root / assignment: `openspec/changes/extract-dashboard-reader`; ANALYSIS-REV-008, bounded handoff after interruption of ANALYSIS-REV-007. The old report number and allocation are retired; no analysis-007 report was written.
- Task and requirement references: tasks 5.1–5.5 in [tasks.md](../tasks.md), reader presentation and keyboard/style boundaries in [design.md](../design.md), existing `openspec-browser` reading-context and keyboard requirements.
- Scope and neighboring paths: current `dashboard/src/components/reader-overlay.{ts,html,scss}`, `app.ts`, `app.html`, `styles.scss`, `state/with-reader.ts`, `state/app-store.testing.ts` and retargeted reader, review, live-status, reliability, board and archive tests. Detail extraction and shell extraction are not reviewed as completed work.
- Reading limits and paths outside source scope read: assigned role, project facts, analysis template, change design/tasks, current ownership paragraph in `docs/architecture.md`, `dashboard/tsconfig.spec.json`, `dashboard/angular.json`, prior analysis-006 assessment, and the find-docs skill. No orchestrator workflow was read.
- Baseline / HEAD: `77b03f8c6654bf8721924ff00be8b63bd941c241`.
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 77b03f8 -Paths dashboard/src` independently matched the assigned target before inspection and again at handoff:

```text
HEAD: 77b03f8c6654bf8721924ff00be8b63bd941c241
Baseline: 77b03f8c6654bf8721924ff00be8b63bd941c241
Paths: dashboard/src
? dashboard/src/components/reader-overlay.html
? dashboard/src/components/reader-overlay.scss
? dashboard/src/components/reader-overlay.ts
M dashboard/src/app.archive.spec.ts
M dashboard/src/app.board.spec.ts
M dashboard/src/app.html
M dashboard/src/app.live-status.spec.ts
M dashboard/src/app.reader-position.spec.ts
M dashboard/src/app.reliability.spec.ts
M dashboard/src/app.reviews.spec.ts
M dashboard/src/app.spec.ts
M dashboard/src/app.ts
M dashboard/src/state/app-store.testing.ts
M dashboard/src/state/with-reader.ts
M dashboard/src/styles.scss
Tracked diff SHA-256: 3861d41185593c7bc53a9bde35cf94c75734009da2513239317d426b0af4aef5
Untracked SHA-256:
1fec6ea3aeaa89c703e62486a17fbb9e76edcc80e416f00fb1eb71a92f67f42e reader-overlay.html
198a1438f3a1ab701cd83c2d79e9f5170b9f79d3fd9dae717d5f95eba27a6e89 reader-overlay.scss
99eec25c78dacdb5ceada9669586666be220600bcf7dbe84d93ba3fc7af7e2ff reader-overlay.ts
Summary: head=77b03f8 baseline=77b03f8 files=15 diff=3861d4118559 untracked=3/2fd3fd862ea4
```

- Before/after identity: identical HEAD, baseline, manifest and hashes; no unexpected product edit observed. Documentation and other roles' reports are outside this source identity.
- Prior reports / rechecks: analysis-006 and QA-015 establish the already accepted reader-state milestone; this review checks the subsequent presentation move and retains affected lifecycle regression coverage. Neither old report is presented as current overlay acceptance.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and architecture | Compared current overlay and removed App code with baseline; inspected root-store composition and documented boundary | Overlay owns element queries, presentation captures and markup; store retains reader data and protected setters | Passed source assessment. Persistent `<reader-overlay />` is outside chooser/dialog conditionals. No second application store or new refresh registration is introduced. Remaining App aliases/detail state belong to later task 6.3. |
| Bridge lifetime and exact captures | Compared moved bridge implementation and store attachment generations, cancellation, capture release and completion callbacks | `reader-overlay.ts:423` onward; unchanged store attachment/disposal machinery | Passed source assessment. Timer map cancellation completes pending bridge work and clears temporary elements. Generation checks remain in the store; capture tokens release independently. No retained DOM element is added to store state. |
| Focus, scroll, retry and asynchronous regressions | `npm test --prefix dashboard -- --include=src/app.reader-position.spec.ts --include=src/app.reliability.spec.ts --include=src/app.live-status.spec.ts --include=src/app.reviews.spec.ts` | Independent execution: four files, 129 tests passed, process exit 0; [check record](../evidence/analysis-008/checks.md) | Passed unit/App-fixture checks, including saved-position/baseline races, held-response attachment regressions, draft preservation and Retry focus. This is not browser or packaged evidence. |
| Keyboard ownership | Inspected App dispatcher and overlay adapter versus baseline | One App `document:keydown` listener; detail adapter is selected first, overlay handles reader Escape/field/composition, mobile selector, bracket exclusions and Tab wrap | Passed source assessment; actual browser keyboard execution remains QA-owned and unperformed in this review. |
| Links, copy and editor | Compared request payloads, source/variant route values, line calculation, clipboard success/fallback and template bindings | Moved code uses same API/request and sanitizer paths; fallback moved to reader store state and stays separate from shared feedback | Passed source assessment with affected existing fixture tests; no new API/trust decision. External editor launch was not executed. |
| Style ownership and cascade | Compared removed global blocks with adjacent overlay SCSS and inspected shared/generated rules retained globally | `.markdown`, `.source-text`, generated review descendants, changed-passage markers, shared review entries and TicketList internals remain global; reader/template and responsive blocks move locally | Ownership assessment passed by source comparison. No measured compiled-cascade equivalence or actual-application visual parity is claimed; those required checks remain outstanding. |
| Duplication / complexity / simplification | Compared moved methods and source aliases | Routing/editor helper overlap remains between shell consumers and overlay; broad alias removal is assigned to group 6. Repeated heading ID lookup is newly more expensive in source structure | No gated architectural regression established. ANALYSIS141 records the bounded lookup follow-up; no implementation requested in this review. |
| Current Angular documentation | Context7 library resolution succeeded; subsequent version-specific docs request returned no tool result before interruption | Exact command and tool state in [check record](../evidence/analysis-008/checks.md) | Documentation fetch not performed successfully. No claim of fetched style-guide text; the style assessment above is confined to inspected source ownership. No further network or approval wait was started after interruption. |
| Source whitespace | `git diff --check -- dashboard/src` | Exit 0; only Git line-ending notices | Passed. No formatting mutation. |

Dashboard presentation is client-neutral; this target does not change Claude Code/Codex integration, MCP contracts, launchers or client policies.

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval | Overlay and moved presentation adapters | Source observation | No new poll or recurring interval. Zero new idle requests, spawned processes, file reads/hashes or journal reads. Existing live service remains the request owner; bridge work runs on explicit loads/renders and user actions. No idle-duration measurement performed. |
| Cache lifetime versus interval and refresh duration | Existing reader memos and bridge captures | Source observation plus affected unit results | No cache lifetime or polling change. Store revision-pair memos remain unchanged. DOM captures last until exact completion, detach or cancellation; affected tests verify release. No refresh-duration measurement. |
| Unbounded state | `bridgeTimers`, `bridgeElements`, reader preferences | Source observation plus existing lifecycle tests | Bridge collections contain outstanding transient work/captures, not a document history; release/cancel paths remove entries. Existing preference retention remains store-owned. The ID-lookup allocation cost is described below; no new persistent collection or new retention limit is introduced. |
| Repeated full reads where a change check would do | `captureLoad` heading lookup | Source observation / performance hypothesis | For same-document capture, the current code rebuilds all host `[id]` elements for every heading, replacing baseline indexed lookup. This is O(H×I) enumeration and repeated allocations in source; latency impact is unmeasured. ANALYSIS141 proposes a bounded follow-up. No new backend full-read path is added. |
| External tool discovery | Product overlay | Source observation | Product adds no executable lookup/spawn. Editor work retains the same server endpoint. Review used existing npm tooling and an interrupted documentation request; no discovery or install-method claim is made. |

## Findings

No gated finding was established. One nonblocking suggestion:

### ANALYSIS141: Enumerate reader IDs once per capture rather than once per heading

- Severity: suggestion.
- Related task: 5.2 presentation bridge; preserve existing reading-context lookup.
- Location: `dashboard/src/components/reader-overlay.ts:431`, at the identity above.
- Observation: `headings().filter(...)` calls `Array.from(host.querySelectorAll("[id]")).find(...)` separately for every heading. Baseline used `document.getElementById` per heading. With H headings and I ID-bearing elements, current source enumerates approximately H×I elements and allocates H arrays per same-document capture.
- Proposed improvement and benefit: in a later bounded follow-up, enumerate scoped ID-bearing nodes once and build a first-match lookup for the heading traversal. Preserve host scoping and exact string matching, including punctuation in IDs, without restoring dependence on `CSS.escape`.
- Behavior-preservation risks: duplicate IDs and DOM order must retain current first-match behavior; use the same heading order and visibility threshold, and keep lookup transient per capture.
- Evidence type: source observation. The complexity change is observed; browser latency or user-visible impact has not been measured. No dropped performance target is reopened and no acceptance failure is asserted.
- Verification / measurement plan: use a disposable reader containing a bounded large heading set and duplicate/punctuated IDs, compare chosen heading before/after, count ID-list enumeration calls and measure capture duration in a controlled browser. Existing focus/scroll regressions must remain passing. No such benchmark was executed here.
- Relationship: new suggestion; no existing lifecycle finding reopened.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS061 / ANALYSIS062 / ANALYSIS081 | Current unchanged reader-store lifecycle plus moved overlay bridge | Current affected 129-test run and source mapping of attachment generations, release callbacks and separate render/data epochs | Affected regression checks passed; this review does not reassign the historical findings or substitute for actual-app overlay acceptance. |

## Assessment and limitations

The inspected extraction preserves the intended store-versus-DOM boundary and the affected unit regressions pass on the frozen target. No gated source defect was established. ANALYSIS141 is a follow-up suggestion, not an instruction to start a fix.

Actual application visual/keyboard checks, compiled-selector/cascade comparisons, hover/focus/disabled measurements and complete screenshot comparison were not performed by this role; QA owns those outstanding checks. This report does not establish completion of task 5.5 or waive those requirements. The Context7 docs request yielded no result before interruption, so the current documentation check is incomplete. Source identity remained unchanged throughout the observed review. No implementation, task or ledger edit was made.
