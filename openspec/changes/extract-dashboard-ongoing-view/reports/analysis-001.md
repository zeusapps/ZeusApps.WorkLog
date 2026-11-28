# Analysis report: extract-dashboard-ongoing-view / 001

## Review target

- Reviewer / role: Codex / code-analyzer
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / Default / gpt-6.1-sol
- Date: 2026-11-28T18:53:06Z
- Change root / assignment: `openspec/changes/extract-dashboard-ongoing-view` / ANALYSIS-REV-001
- Task and requirement references: tasks 2.1-2.8 in [tasks.md](../tasks.md); ownership and lifecycle decisions in [design.md](../design.md).
- Scope and relevant neighboring paths: the 13-file `dashboard/src` target below; neighboring board algorithms, store features, refresh registration/dispatch, clock and startup lifecycle.
- Reading limits and paths read outside scope: did not inspect the concurrently edited capture helper. Read the required role/project facts/template, change planning artifacts, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`, dashboard test configuration/package metadata, and `src/WorkLog/Dashboard/DashboardState.cs` to confirm preference limits. No installed application, real journal, or personal client configuration was used.
- Baseline commit: `6af1ab05c045604ebc6d0058b041b0334e94ff1e`
- Prior reports / rechecked findings: none; this is the initial product analysis for this milestone. Capture finding QA-001 is outside this product-only target.

Implementation identity before analysis:

```text
HEAD: 6af1ab05c045604ebc6d0058b041b0334e94ff1e
Baseline: 6af1ab05c045604ebc6d0058b041b0334e94ff1e
Paths: dashboard/src
Manifest:
  ? dashboard/src/state/with-ongoing-data.spec.ts
  ? dashboard/src/state/with-ongoing-data.ts
  M dashboard/src/app.board.spec.ts
  M dashboard/src/app.daily.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.links.spec.ts
  M dashboard/src/app.live-status.spec.ts
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.reviews.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.testing.ts
  M dashboard/src/state/app-store.ts
  M dashboard/src/state/with-activity.spec.ts
Tracked diff SHA-256: c3b68c16e11864312f505ba82cb69a080b4decfcbc14ee0ee0d87e359feb62d8
Untracked file SHA-256:
  9582a6cdc4b86bcfb2f582e4261833468cd884ee1f3452f10ecc94486290f6dc  dashboard/src/state/with-ongoing-data.spec.ts
  de99d5f09b3cdd9deeab4c393bf31848466ed95c7ca6d8efaa17efde84ec5064  dashboard/src/state/with-ongoing-data.ts
Summary: head=6af1ab0 baseline=6af1ab0 files=13 diff=c3b68c16e118 untracked=2/26575f2e3c9b
```

The identical command, `./scripts/review-identity.ps1 -Baseline 6af1ab0 -Paths dashboard/src`, produced matching HEAD, manifest, tracked digest, untracked hashes and summary after inspection. No unexpected mutation occurred in the product target.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and architecture | Compared the scoped diff with baseline `6af1ab0`, planning artifacts and architecture/roadmap boundaries | Ongoing rows, query/readiness, board projections and controls have one root feature; `App` retains the planned DOM, preference, reader and timer adapters | Passed for this milestone, except lifecycle finding ANALYSIS-001. Later Daily/palette/timer/view work was not treated as missing group 2 behavior. |
| Snapshot loading and supersession | Traced old `App.loadOngoingNow` against the new `loadNow`, `NewestLoads`, and the six new store tests | Same seven-day instant bounds, ticket grouping, first-page snapshot reused for continuation and unlinked reads, atomic final publication, retained prior data on error, and stale 401 reporting | Passed by source inspection for loads begun before disposal; post-disposal starts are the exception below. No independent runtime probe was run. |
| Refresh registration and scope | Inspected `withLiveRefresh`, `LiveSyncService.runParts`, `refresh-jobs.ts` and moved registration | Exact view/repository/History scope expression; History dispatch, Archive no-op and Ongoing/Daily dispatch preserved; `view>activity>detail` declaration and concurrent part execution unchanged | Passed by source inspection; one `view` registration moves, activity/detail remain with their prior owners. |
| Board and preference semantics | Compared move/drop/pruning adapters and existing pure algorithms with baseline; inspected `persist()` and preference limit | Full and filtered board remain distinct; key-based intents use the same move/drop/rank/prune functions; rank fitting reaches store state; rendering/refresh adds no save effect | Passed by source inspection. The canonical change key is spelled inline in one moved pruning loop, but its value matches the unchanged domain function and no concrete defect was established. |
| Assertion preservation | Compared every changed existing spec against the baseline diff | State setup moves through the test seam and spies move to the root instance; existing expected values and behavioral assertions remain unchanged in substance | Passed by inspection. New tests cover paging/unlinked failure, stale 401, view switch, an already-pending root teardown load, and controls; they do not cover a load started by a continuation after teardown. |
| Proportional checks | `git diff --check -- dashboard/src`; review-identity command before/after | Diff check exited successfully; only an existing line-ending conversion notice was printed; identities match | Passed. Full units/build/browser execution was not repeated by analysis; developer results are reported evidence, and independent functional checking belongs to the concurrent QA review. |
| Duplication and complexity | Inspected the moved feature and shell adapters | One board construction/filter chain and one Ongoing loader remain; the shell keeps narrow adapters needed by current consumers; no second store, reporter, queue or poll was added | Passed. No additional structural finding is warranted for the planned temporary boundaries. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Ongoing projections, moved refresh part and existing shell timer | Source observation; not measured | This milestone adds no periodic network or external-tool work. The existing timer remains in the shell and wakes at the next temporal boundary or within 60 seconds, as before. A normal tick recomputes time-dependent in-memory board selectors; local-day transitions retain existing guarded History/Daily reads. No new idle REST reads, process launches, file hashes or journal reads were introduced by the state move. |
| Cache lifetime versus interval and refresh duration | Computed full/filtered board; Ongoing snapshot and readiness scope | Source observation | Computed projections are invalidated by their inputs/tick rather than a new TTL. Ongoing data stays until a requested refresh completes; all pages and the unlinked read complete before replacing the prior snapshot. No new poll/cache-expiry mismatch was found. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Root board data, expanded-card keys, order and `NewestLoads` | Source observation | Saved priority order retains the existing 200-entry pruning and whole-preference 64 KiB fitting. `NewestLoads` keeps one latest promise per fixed loader key. Ongoing still retains all paged rows for its seven-day query, and expanded keys remain page-lifetime state as before; this move does not add a new accumulating map or file. No new bound regression was established. |
| Repeated full reads where a change check would do | Timeline/unlinked loader and journal refresh part | Source observation | Requested refresh still traverses timeline pages and then unlinked observations under one snapshot. Event/scope dispatch is retained; the move adds no repeated read on rendering, filtering, reordering or an unchanged idle interval. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product target | Not applicable | The changed client feature resolves no external executable or filesystem location. Capture-tool changes are expressly outside this review. No install-method or external-tool timing matrix was run. |

## Findings

### ANALYSIS-001: A continuation can start a new Ongoing load after teardown and publish it

- Severity: warning
- Related task / requirement: task 2.6 and design decision 2 require Ongoing publication to stop after shell/root teardown; behavior must remain frozen during extraction.
- Locations: `dashboard/src/state/with-ongoing-data.ts:74`, `:76`, `:106`, `:140`, `:143`, and `:206`; shell teardown at `dashboard/src/app.ts:379` and startup continuation at `:413` through `:475`.
- Observation: The original loader checked `this.destroyed` in addition to its epoch at each response boundary, including before publication. The moved loader checks only `mine !== epoch`. `invalidateOngoingLoads()` increments the epoch but does not retain a stopped/disposed state, and `loadOngoing()` can immediately start another load with a new matching epoch. This is reachable when `initializeStart()` is suspended on its initial requests or History restore, the shell is destroyed, and startup then resumes: `routeChanged()` returns because of its own destroyed guard, but `initializeStart()` still calls `refreshData()`, which calls the new Ongoing loader. Its successful response can publish rows/query/readiness after teardown. The unchanged `NewestLoads` disposal callback does not prevent this: it is consulted in `newest()`, while this new current-epoch success takes the publication path without calling `newest()`.
- Proposed improvement and benefit: Give the Ongoing lifecycle an explicit terminal stop/dispose intent used by shell and root teardown, and make new loads and publication honor that terminal state. Preserve a separate epoch invalidation operation if nonterminal invalidation is needed. This restores the old destroyed guard's protection without tying it to component view switches.
- Behavior-preservation risks: Do not mark the feature stopped on navigation or ordinary supersession; those must continue to retain page-lifetime state and permit future loads. Preserve session-wide handling of stale authorization failures.
- Evidence type: Concrete source control-flow observation against the baseline; runtime reproduction was not performed by this analysis.
- Verification / measurement plan: Add a focused shell regression that starts initialization with a deferred catalog/info/state response, destroys only the application shell while the root store remains accessible, then releases startup and any resulting timeline/unlinked responses. Assert no Ongoing data/query/readiness publication after teardown and a non-successful disposed load outcome. Also test a new call after root destruction, retain the existing already-pending-load teardown case, and retain the view-switch non-cancellation test. The current implementation admits the fresh epoch after teardown; the corrected implementation should reject it.
- Relationship: New product finding; unrelated to the capture-only QA-001 finding.

## Re-verification

No earlier analysis finding was assigned for recheck.

## Assessment and limitations

The state extraction is focused: existing pure calculations, refresh scope/order, snapshot semantics, board controls and test assertions are preserved in the reviewed target. One teardown guard was lost in the move, allowing a load begun by an already-running startup continuation after teardown to publish under a fresh epoch. ANALYSIS-001 records that source-traced acceptance gap and the bounded regression needed to verify its correction. No independent runtime test, full browser run, benchmark, packaged run or live-client observation is claimed by this analysis. Claude Code/Codex integration parity is not affected by this client-neutral product target. The product identity stayed unchanged, and the only write from this review is this assigned report.
