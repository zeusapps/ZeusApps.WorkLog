# Analysis report: extract-dashboard-reader / 009

## Review target

- Reviewer / role: independent combined reader/detail review / code-analyzer.
- Client / version / mode / model: Codex; assignment identifies CLI 0.172.0; Default specialist mode; native role model `gpt-6.1-sol`, high reasoning. Runtime-resolved model ID is not independently exposed.
- Date: 2026-12-02 20:40 UTC.
- Change root / assignment: `openspec/changes/extract-dashboard-reader`; ANALYSIS-REV-009, final combined target review.
- Task and requirement references: tasks 5.1–5.5, 6.1–6.3 and 7.4–7.5; [design.md](../design.md) requires preserved detail/copy behavior and session-wide reporting of superseded authorization failures. Browser and final validation tasks remain separate acceptance inputs.
- Scope and neighboring paths: all changed `dashboard/src` implementation and tests plus `docs/architecture.md` and `docs/roadmaps/dashboard-modernization.md`. In particular `withDetail`, `DetailDrawer`, the ordered `withReaderAndDetail` composition, shared feedback guard, History/Ongoing direct intents and App cleanup. No implementation or documentation edits were made.
- Reading limits and other paths read: assigned role/facts/template, design/tasks, DEV-026/027, [orchestrator-024](../evidence/orchestrator-024.md), prior analysis-008, existing `api.ts` and `with-live-refresh.ts`, and supplied final unit/build log summaries. No orchestrator workflow, external documentation request, network command or approval wait was used.
- Baseline / HEAD: `77b03f8c6654bf8721924ff00be8b63bd941c241`.
- Identity command: `./scripts/review-identity.ps1 -Baseline 77b03f8 -Paths dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md`.
- Before/after identity: identical HEAD, baseline, 33-file manifest, tracked diff and all nine untracked hashes. No unexpected product mutation observed.

```text
HEAD: 77b03f8c6654bf8721924ff00be8b63bd941c241
Baseline: 77b03f8c6654bf8721924ff00be8b63bd941c241
Paths: dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md
? dashboard/src/app.detail-drawer.spec.ts
? dashboard/src/components/detail-drawer.html
? dashboard/src/components/detail-drawer.scss
? dashboard/src/components/detail-drawer.ts
? dashboard/src/components/reader-overlay.html
? dashboard/src/components/reader-overlay.scss
? dashboard/src/components/reader-overlay.ts
? dashboard/src/state/with-detail.spec.ts
? dashboard/src/state/with-detail.ts
M dashboard/src/app.archive.spec.ts
M dashboard/src/app.board.spec.ts
M dashboard/src/app.html
M dashboard/src/app.links.spec.ts
M dashboard/src/app.live-status.spec.ts
M dashboard/src/app.reader-position.spec.ts
M dashboard/src/app.reliability.spec.ts
M dashboard/src/app.reviews.spec.ts
M dashboard/src/app.spec.ts
M dashboard/src/app.ts
M dashboard/src/state/app-store.testing.ts
M dashboard/src/state/app-store.ts
M dashboard/src/state/with-activity.spec.ts
M dashboard/src/state/with-daily.spec.ts
M dashboard/src/state/with-feedback.ts
M dashboard/src/state/with-reader.ts
M dashboard/src/state/with-review-state.spec.ts
M dashboard/src/state/with-search.spec.ts
M dashboard/src/state/with-session.spec.ts
M dashboard/src/styles.scss
M dashboard/src/views/history-view.ts
M dashboard/src/views/ongoing-view.ts
M docs/architecture.md
M docs/roadmaps/dashboard-modernization.md
Tracked diff SHA-256: f0010af67fd959b4586b2d660121ab205725c4ac63a4197538e9fbb251267db0
Untracked SHA-256:
6ddc85b9e46ac1b80b241f681d655f9c26bd9d4cddee7fa6f54542075248e0ff app.detail-drawer.spec.ts
06030f0b3ee1ede826776b50ee10efa78122a59b80e6fece0dad08fb32c0db64 detail-drawer.html
397aba5059559b3f5e0d29fcb0cdeed87539240f8d19f64dd0619a2848323ad5 detail-drawer.scss
ba49356cab458728e3609d91ce684a7c0d32524a0da227a2788ecfc437ec87e7 detail-drawer.ts
1fec6ea3aeaa89c703e62486a17fbb9e76edcc80e416f00fb1eb71a92f67f42e reader-overlay.html
198a1438f3a1ab701cd83c2d79e9f5170b9f79d3fd9dae717d5f95eba27a6e89 reader-overlay.scss
99eec25c78dacdb5ceada9669586666be220600bcf7dbe84d93ba3fc7af7e2ff reader-overlay.ts
aa5ff48bc6d1e508c4a0eb36106f099c149179a6c7012fd00a489f9bbccabeaa with-detail.spec.ts
1ef57f89168a2a632b3b88aafa91c3ba5301f5d474582290868d5ce425056751 with-detail.ts
Summary: head=77b03f8 baseline=77b03f8 files=33 diff=f0010af67fd9 untracked=9/78da8e48d6b0
```

- Prior reports / mapping: [analysis-008](analysis-008.md) reviewed the overlay target. All three overlay file hashes remain identical, and `with-reader.ts` still differs from baseline only by the reader-specific fallback state/intents. Its bridge/style ownership assessment carries forward by this explicit source mapping. Current App integration, root composition, detail state and feedback changes were inspected afresh. The earlier independent 129-test run is historical fixture evidence, not a current combined-target test run. ANALYSIS141 stays deferred; no fix or new allocation is requested for it.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Root ownership and ordered composition | Inspected `app-store.ts`, `withReader`, `withDetail`, deferred self lookup and final App | One root store; reader then detail inside typed composite; existing session/review/feedback owners precede them | Source assessment passed. Composite preserves order and avoids an extra top-level feature overload. Supplied current documentation and installed-declaration evidence is in orchestrator-024; this review made no new docs-fetch claim. |
| Detail query, snapshot and day | Compared feature with baseline App and inspected tests | Opening query cloned with offset zero; accepted query/snapshot retained for paging/Show all; refresh publishes its replacement query only after successful load | Source assessment passed for query ownership. Show all clears only the day filter and preserves opening row context. Failed refresh does not prematurely substitute an unaccepted query. |
| Detail request and copy lifetime | Traced initial/page/refresh/copy epochs, close, switch, disposal and shared feedback predicate | Current callbacks suppress stale data/feedback and close/switch clear state; refresh increments epoch independently | Failed: ANALYSIS161 leaves copy busy after refresh invalidation; ANALYSIS162 drops session-wide stale authorization failures. Existing new tests do not cover those sequences. |
| Bounded Markdown and formatting | Compared current `copyMarkdown` payload to baseline and existing formatter; inspected bound test | Cached entries/page appends sliced at 1,000; non-progressing next offset stops; row metadata/day/query/total retained; formatter unchanged | Source assessment passed for the bound and formatter mapping, subject to the lifetime defects below. Ordinary clipboard failure retains shared multiline manual-copy behavior. |
| Refresh slots | Inspected `withDetail` registration and final App; searched registration ownership | Sole `journal-view/detail` registration moves to the feature; declaration/part name unchanged, no component refresh registration | Source assessment passed. No new job, request cadence or live host introduced. |
| App and view cleanup | Compared current App and changed History/Ongoing methods/templates | Detail and copy-selection outputs become direct store intents; App retains route/startup/browser/shell work and one global keyboard listener | Source assessment passed. Former detail state/epochs/load/paging/copy methods and obsolete reader aliases/delegates are removed. Remaining shell navigation/editor adapters still have shell consumers. |
| DOM, styles and stacking | Compared drawer template/SCSS and global rules; mapped unchanged overlay files to analysis-008 | Component hosts use display contents; template rules scoped locally; shared backdrop base, generated content, shared review entries and TicketList internals stay global | Ownership assessment passed by source inspection. Reader/detail layers remain 50 / 60 / 65. Actual compiled cascade, keyboard, hover/focus/disabled and complete visual equivalence remain QA/application checks; not measured here. |
| Tests and build evidence | Read final main-run log summaries; inspected eight detail and two drawer tests plus retargeted specs | `dashboard-unit-002.log`: 43 files / 522 passed; `release-build-002.log`: build succeeded, zero warnings/errors | Observed main-run evidence, not an independent rerun. No duplicate suite or shared-cache run was started by this role. Passing existing tests does not cover the two source-established missing cases. |
| Documentation | Read architecture and roadmap ownership statements/links | Owners, in-progress acceptance, shell follow-up and uncompleted routing/PWA scope are stated | Source/doc assessment passed; final completion wording still depends on acceptance. No claim that all shell aliases disappear. |
| Whitespace | `git diff --check -- dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md` | Exit 0; Git line-ending notices only | Passed; no mutation. |

This dashboard target is client-neutral; no Claude Code/Codex integration, MCP contract, launcher or client-policy change is involved.

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval | Overlay, detail feature and drawer | Source observation | No new recurring timer or poll. Detail uses the existing journal refresh part only while open. Zero new idle spawned processes, file reads/hashes or journal reads; new requests are explicit opening/paging/copy or existing live reconciliation. No idle-duration measurement performed. |
| Cache lifetime versus interval and refresh duration | Reader revision memos and detail context | Source observation | Existing reader memo policy unchanged. Detail retains accepted opening/refreshed query/snapshot until close/switch/disposal; it adds no TTL cache. No refresh-duration measurement. Copy busy lifetime is defective under refresh, recorded below. |
| Unbounded state | Detail entries, bounded copy buffer, bridge captures | Source observation | Visible detail pages accumulate only by explicit paging as before and reset on selection/close/disposal. Copy buffer is capped at 1,000 observations. No persistent new history/map. Bridge captures retain exact release/cancel behavior; prior preference bounds unchanged. No heap/growth benchmark. |
| Repeated full reads | Observation pages and heading lookup | Source observation / unmeasured hypothesis | Initial/refresh load one page; copy fetches remaining pages only to its bound. No new backend whole-journal read path. Deferred ANALYSIS141 still describes repeated DOM ID enumeration; it is not reopened here. |
| External tool discovery | Product source and validation | Source observation | Product adds no executable lookup or spawning. Editor launch retains existing endpoint and preset contract. This review used local read-only commands only; actual browser/Release execution is main/QA-owned. No installation lookup claim or new environment restriction inferred. |

## Findings

### ANALYSIS161: A live detail refresh can leave Markdown preparation permanently busy

- Severity: warning; breaks the agreed copy/lifecycle behavior and requires correction before acceptance.
- Related tasks / requirements: 6.1–6.2 detail refresh, copy state and repeated-use behavior.
- Locations: `dashboard/src/state/with-detail.ts:185`, `:188`, `:221`, `:230`, `:234`; disabled copy control in `dashboard/src/components/detail-drawer.html:13`, at the target above.
- Observation: copy captures epoch N and sets `markdownBusy` true. A live refresh increments the same epoch to N+1, but patches only `detailLoading`. When the old held copy-page or clipboard operation settles, its `finally` clears busy only if its captured epoch still equals the feature epoch. Thus neither the old copy nor refresh clears the busy flag. Subsequent copy attempts return at the busy guard and the drawer continues to say preparation is underway.
- Reproduction: open a detail with an additional observation page, start Copy as Markdown and hold that page response; run `refreshDetail` and complete its response; then settle the held copy response. The stale copy is correctly rejected, but `markdownBusy()` remains true. The same ownership gap exists if clipboard completion is held, and whether the refresh succeeds or fails. Close/reopen or Show all resets the flag, but ordinary further copy in the open drawer remains blocked.
- Evidence type: source-established control-flow/state defect. Existing eight detail tests cover stale copy after close and stale refresh after disposal, but not refresh invalidating a copy; this sequence was not executed as a new test during this report-only review.
- Proposed correction and benefit: clear or transfer the invalidated copy's busy ownership when refresh invalidates its epoch, or give copy work a separate exact token whose cleanup cannot affect a newer copy. Preserve suppression of stale data/feedback and the accepted-query-on-success boundary.
- Behavior-preservation risks: an old completion must not clear a newer copy's busy flag. Close/switch/disposal and failed refresh must still settle their owned flags.
- Verification: add a meaningful regression that holds copy paging and clipboard completion across successful and failed detail refresh, checks busy returns false, then performs a second copy successfully. Establish failing-before/passing-after evidence and retain close/switch/disposal regressions.
- Relationship: new finding; not ANALYSIS141.

### ANALYSIS162: Superseded detail requests silently discard session-wide authorization loss

- Severity: warning; breaks the agreed global authorization policy and requires correction before acceptance.
- Related tasks / requirements: 6.1–6.2 moved request/error behavior; design section 2 explicitly preserves session-wide reporting of superseded 401 responses.
- Locations: `dashboard/src/state/with-detail.ts:100`, `:167`, `:218`; `current` at `:84`; shared `api.ts` error conversion and `with-session.ts` report policy.
- Observation: all detail request catches call `reportError` only when `current(mine, detail.id)` passes. Closing, selecting another detail or advancing the refresh epoch makes the predicate false. A subsequent 401 is therefore discarded alongside stale data. `api` only constructs and throws `ApiError`; `reportError` is what invalidates global authorization. Baseline initial/paging catches reported errors even when the detail became stale; current suppression changes that authorization behavior.
- Reproduction: hold an initial observations request, load-more request or copy-pagination request while the session is alive; close the drawer or open another item, then return a 401 for the held request. No `reportError` call occurs, so the global live/auth state does not learn that authorization was lost. A stale live refresh uses the same guarded load catch. Stale non-authorization errors should still remain suppressed.
- Evidence type: source-established missing global-error path, compared with baseline and the explicit design policy. Existing detail tests settle stale successful replies, not stale 401 replies; no new runtime test is claimed here.
- Proposed correction and benefit: separate session liveness from detail request currentness. While the session remains alive, route `ApiError` 401 through the shared reporting policy even for a superseded detail epoch; keep stale ordinary errors and data from publishing. Suppress post-disposal work.
- Behavior-preservation risks: do not revive closed detail data, show stale ordinary failures or report after root/session disposal. Cover initial, page, live-refresh and copy-pagination paths consistently.
- Verification: held-request regressions for each path returning 401 after close/switch/newer refresh must show global authorization loss without stale detail mutation; matching stale 404/ordinary failures must remain silent, and disposed-session cases must not publish. Establish failing-before/passing-after evidence.
- Relationship: new detail manifestation of the agreed session-wide policy; historical reader lifecycle findings remain separate.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS141 | Unchanged overlay files on current combined target | Three overlay hashes identical to analysis-008; repeated-ID-scan source structure remains | Deferred suggestion carried forward; no fix or benchmark requested. |
| ANALYSIS061 / ANALYSIS062 / ANALYSIS081 | Current unchanged reader-store lifecycle and overlay bridge | Source mapping retains exact attachment generations, capture releases and separate epochs; supplied current 522-test log includes retargeted regressions | No new reader lifecycle defect established; historical independent focused results are not mislabeled as current combined-target execution. |

## Assessment and limitations

The final ownership structure is coherent and the inspected query, snapshot, bounded-copy, DOM and style boundaries largely match the design. Acceptance is blocked by ANALYSIS161 and ANALYSIS162. Both have bounded in-scope correction paths and need regression tests plus independent verification on the corrected target.

Actual browser/visual/cascade checks and final .NET acceptance are outside this role's execution evidence and remain main/QA inputs. No required coverage is waived. Current main-run tests/builds are recorded distinctly from this review's source observations. Before/after identity matched. Only this report was written; source, docs, tests, tasks and ledger remain untouched.
