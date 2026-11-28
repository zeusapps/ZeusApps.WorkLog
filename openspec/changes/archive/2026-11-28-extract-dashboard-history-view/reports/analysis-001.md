# Analysis report: extract-dashboard-history-view / 001

## Review target

- Reviewer / role: history_analysis / code-analyzer
- Client / version / mode / model: Codex CLI 0.169.0 / delegated subagent / gpt-6.1-sol (role-configured model ID; separate runtime model introspection unavailable).
- Date: 2026-11-21T12:35:19Z.
- Change root / assignment: `openspec/changes/extract-dashboard-history-view` / ANALYSIS-REV-001.
- Task references: [tasks 2.1-2.8](../tasks.md), with [design](../design.md) as the ownership contract.
- Scope: the 12-file History-state implementation delta in `dashboard/`; `docs/architecture.md` and `docs/roadmaps/dashboard-modernization.md` were reviewed for architectural constraints and have no implementation delta.
- Reading limits: none beyond assignment scope. Additional reads: the change's planning artifacts and `evidence/dev-001.md`, `.agents/roles/code-analyzer.md`, `.agents/roles/project-facts.md`, `.agents/templates/analysis-report.md`, and `scripts/review-identity.ps1` through its read-only execution. Relevant unchanged neighboring dashboard files include `state/with-daily.ts`, `state/with-activity.ts`, `state/with-clock.ts`, `state/refresh-jobs.ts`, `state/live-sync.ts`, and `range.ts`.
- Baseline commit: `0376563f50a1a43a9811e76b9a5e11bbce740373`.
- Prior reports / rechecked findings: none.

The identity command was run before and after inspection:

```text
./scripts/review-identity.ps1 -Baseline 0376563f50a1a43a9811e76b9a5e11bbce740373 -Paths dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md

HEAD: 0376563f50a1a43a9811e76b9a5e11bbce740373
Baseline: 0376563f50a1a43a9811e76b9a5e11bbce740373
Paths: dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md
Manifest (A added, M modified, D deleted, ? untracked):
  ? dashboard/src/state/with-history.spec.ts
  ? dashboard/src/state/with-history.ts
  M dashboard/src/app.history.spec.ts
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.testing.ts
  M dashboard/src/state/app-store.ts
  M dashboard/src/state/newest-loads.spec.ts
  M dashboard/src/state/newest-loads.ts
  M dashboard/src/state/with-activity.spec.ts
  M dashboard/src/state/with-daily.spec.ts
  M dashboard/src/state/with-display.ts
Tracked diff SHA-256: 4b3af4744cdd15b434338497782248ce953b7102f0c43ea4ce889c890689da2c
Untracked file SHA-256:
  282275b0b8c3b6573df61f95fa22994cda311e7af2d4642ea50fb7c9d625b64c  dashboard/src/state/with-history.spec.ts
  b8b68c1cd72a94d0e71a96abe5162b226d8cf26751c29c58028ff74855a282ae  dashboard/src/state/with-history.ts
Summary: head=0376563 baseline=0376563 files=12 diff=4b3af4744cdd untracked=2/78219048e6a4
```

Before/after outputs match exactly. No unexpected implementation mutation was observed. Concurrent baseline-capture evidence is excluded from this milestone target because it is separate work; its harness remains for final review.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture and ownership | Read the delta, root store composition, neighboring slices, roadmap and architecture reference | `with-history.ts` owns History state and intent methods; effective timezone stays in `withDisplay`; shell still owns cross-view refresh, persistence, clock scheduling and mixed journal dispatch | Passed for this milestone. Search and component extraction are later task groups, not missing behavior in this target. |
| Loader complexity and concurrency | Compare moved `loadHistoryNow` with the removed App implementation and inspect retargeted pagination assertions | Separate `history` / `history-more` keys, epoch checks, same-scope loaded-row preservation, snapshot continuation, and reissued continuation's independent outcome are retained | Passed by source comparison. No replacement concurrency mechanism or duplicated loader remains in App. Functional execution belongs to QA. |
| Validation and persistence | Inspect restore/probe paths, control intents, preference projection and shell adapters | Explicit timezone choice is separate from effective timezone; invalid dates do not replace accepted bounds; temporary day focus does not enter the preference projection | Passed by inspection. Startup repository-selection order and cross-view timezone refresh remain explicit. |
| Lifecycle | Inspect `App.ngOnDestroy`, History invalidation, store teardown hook, and delayed-response regression | Shell teardown invalidates the moved epoch; store teardown also invalidates it; ordinary view switching does not destroy the root slice | Passed by source inspection. The added regression is present; its reported pass is developer evidence, not an independently executed test in this analysis. |
| Duplication and simplification | Search references to History methods, selectors and transitional aliases | App methods now delegate; state is not duplicated. Temporary field adapters still support the unmoved template and integration tests | No finding at this milestone. Task 4.4 must remove obsolete setters/delegates and unused projections after the view moves; this report does not approve carrying them into the final implementation. |
| Scope, refresh contracts and reactive work | Read declarations, scope composition, formatting consumers and History API call sites | No new refresh job, timer, effect or polling registration was added. Journal job parts/domains and range-key content are unchanged | Passed by inspection. No measured idle trace was run. |
| Diff hygiene | `git diff --check` | Exit code 0 with no diagnostics | Passed. This is whitespace validation, not the QA committable-content review. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Existing App clock scheduler and new History slice | Source observation | The existing scheduler wakes at most every 60 seconds or sooner for a boundary. On an unchanged local day, it updates the clock tick and rearms by scanning current board/activity boundaries; the new slice adds no idle HTTP requests, process launches, file reads or journal reads. A visible relative History range reloads at a local-day change; custom/focused ranges retain the existing guards. No timing or request-count measurement was performed here. |
| Cache lifetime versus interval and refresh duration | History timeline/query snapshot, live refresh queue | Source observation | The timeline is retained until an explicit/event/time-boundary load replaces it; it has no periodic expiry competing with the timer. A same-scope refresh follows continuation pages under one new snapshot until the previous visible row count is restored or results end. Existing revision/scope coalescing remains in the unchanged queue. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | History timeline, control state, NewestLoads map | Source observation | Controls and the applied query occupy one current value each. History rows accumulate only through explicit continuation and retain the baseline behavior of growing up to the selected result set; this extraction adds no history cache or per-query collection. `NewestLoads.latest` retains one promise per fixed loader name, not per scope or page. No new persisted file or growing preference map is introduced. |
| Repeated full reads where a change check would do | History refresh and timezone probe | Source observation | Refreshes make the existing authoritative timeline calls; restoring an accepted saved zone retains the existing one-day probe. Same-scope refresh may reread already displayed pages to preserve a consistent snapshot, as required. No new periodic full read or backend algorithm change was introduced; backend journal cost was not measured. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Reviewed client implementation | Source observation / not applicable | The changed runtime TypeScript does not discover or launch executables or search filesystem locations. It calls the same local API helper. SDK acquisition and baseline browser harness execution are separate validation infrastructure, outside this milestone's implementation target. |

## Findings

**No findings** for the current History-state milestone. No finding IDs were consumed.

## Re-verification

Not applicable: this is the initial milestone review and no correction was assigned.

## Assessment and limitations

The current target follows the approved History-state ownership boundary and preserves the existing loader and refresh structure by inspection. No architectural, complexity or steady-state-cost issue was found that blocks this milestone.

No tests, browser sessions, packaged builds or live installations were executed by this analysis. The developer's reported unit/build outcomes were read as evidence; independent functional checks are assigned to QA. Browser visual acceptance, shared search ownership, the extracted History view, removal of transitional adapters and final documentation remain later tasks and are not declared complete here. No provider/client restriction was established.
