# Analysis report: extract-dashboard-ongoing-view / 003

## Review target

- Reviewer / role: Codex / code-analyzer
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / Default / gpt-6.1-sol
- Date: 2026-11-29T18:38:38Z
- Change root / assignment: `openspec/changes/extract-dashboard-ongoing-view` / ANALYSIS-REV-003
- Task and requirement references: tasks 3.1-3.3 and 4.1-4.5 in [tasks.md](../tasks.md); decisions 3, 4 and 7 in [design.md](../design.md).
- Scope and relevant neighboring paths: the 15-file `dashboard/src` target below; neighboring History/Daily/activity loaders, `NewestLoads`, store-self routing, unchanged board/Daily/repository-color functions, and application startup/destruction.
- Reading limits and paths read outside scope: required role/project facts/template; proposal/design/tasks; [developer handoff](../evidence/dev-006.md); `docs/architecture.md`; `.codex/agents/code-analyzer.toml`; installed NgRx Signals implementation under `dashboard/node_modules`; current NgRx 21.1.1 documentation. No orchestrator workflow, user journal, installed application, personal configuration or running dashboard was inspected.
- Baseline commit: `c70f1bb8917bb4927b91e3fbc931b58bdc2e319a`
- Prior reports / rechecked findings: no existing finding assigned for recheck. Groups 1-2 and future groups 5-6 are outside this milestone assessment.

Implementation identity before analysis:

```text
HEAD: c70f1bb8917bb4927b91e3fbc931b58bdc2e319a
Baseline: c70f1bb8917bb4927b91e3fbc931b58bdc2e319a
Paths: dashboard/src
Manifest:
  ? dashboard/src/state/with-daily-presentation.ts
  ? dashboard/src/state/with-time-refresh.spec.ts
  ? dashboard/src/state/with-time-refresh.ts
  M dashboard/src/app.board.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.spec.ts
  M dashboard/src/state/app-store.ts
  M dashboard/src/state/with-activity.spec.ts
  M dashboard/src/state/with-activity.ts
  M dashboard/src/state/with-catalog.ts
  M dashboard/src/state/with-clock.ts
  M dashboard/src/state/with-ongoing-data.ts
  M dashboard/src/views/daily-view.ts
Tracked diff SHA-256: f5aa9f5664a05a24fe4f73ef61141005ee1f471f5fcd8704bac2ed49c438c82a
Untracked file SHA-256:
  192cdf746859fa7b183bb661d69d2f85c41c2a8d436908595a13a50be5af1eeb  dashboard/src/state/with-daily-presentation.ts
  4f78019928223ed18aad1907c848336d8ee78dc5489aa56a4525bf4dee32b506  dashboard/src/state/with-time-refresh.spec.ts
  ffa73264b47b09826a18402bbc7a77695e50de3b9b979ffd0743cc435b5d0179  dashboard/src/state/with-time-refresh.ts
Summary: head=c70f1bb baseline=c70f1bb files=15 diff=f5aa9f5664a0 untracked=3/5b06ea28f352
```

The same review-identity command after analysis returned identical HEAD, baseline, manifest, tracked digest and untracked hashes. No implementation mutation occurred.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and architecture | Compared target against baseline, planning artifacts and `docs/architecture.md` | One root store remains; late Daily presentation and timer features follow their inputs; temporary armer API and earlier-slice calls are removed | Passed for intended ownership boundaries, with shell teardown gap ANALYSIS-041. Review/read/preferences boundaries and later view extraction remain out of scope. |
| Repository presentation | Traced catalog lookup, card presentation map and template consumers against unchanged `repositoryColorKey` | Labels and stable hash palette keys share the catalog map; card repositories are deduplicated in original order, invalid color identities are excluded, unknown IDs retain ID labels and palette fallback; single usable repository determines footer color | Passed by source inspection. No color-family or board algorithm modification. Added board assertion covers a catalog-unknown ID. |
| Daily presentation | Compared new feature with the removed DailyView computed bodies and shell inputs | Same `dailyToday`, digest index, exact-set digest matching, line presentation and blocker functions; Today uses `fullBoard`, board order and Ongoing/activity readiness; navigation/copy/preferences remain view interactions | Passed by source inspection. No second board construction, raw data owner or copy implementation was introduced. Existing untracked timezone read is retained. |
| Boundaries and refresh dispatch | Compared new scheduler with removed shell timer | Same expiry, quiet-day and next-midnight formulas, hidden guard, clear-before-arm and 60-second maximum wake; same relative/focused/custom History and Daily guards; visibility reevaluation precedes live resume | Passed by source inspection except lifecycle and method-routing findings below. No independent application timer execution is claimed. |
| Lifecycle | Traced shell startup awaits, destruction, store running/disposed flags, and root hook | Root destruction uses terminal `destroyTimeRefresh`; shell destruction uses restartable `stopTimeRefresh`, while startup later calls start unconditionally | Failed: ANALYSIS-041. New unit terminal test exercises direct destroy rather than this shell continuation. |
| Assertion preservation and instance routing | Compared changed reliability assertions; inspected installed NgRx implementation; ran bounded in-memory NgRx probe | A factory captures copied methods while the injected instance receives its own properties; replacing an injected method does not replace the captured method. Probe result: `original=1`, `replacement=0` | Failed: ANALYSIS-042. Product custom-date assertion now observes a method the scheduler bypasses; startup boolean assertion also passes when false. Probe demonstrates the installed library mechanism, not a product fixture run. |
| Documentation verification | `npx ctx7@latest library "@ngrx/signals" ...`, then `npx ctx7@latest docs /ngrx/platform/21.1.1 ...` | [Official NgRx 21.1.1 SignalStore guide](https://github.com/ngrx/platform/blob/21.1.1/projects/www/src/app/pages/guide/signals/signal-store/index.md) documents sequential feature inputs and previously defined members; installed implementation confirms the exact copy behavior | Passed. No API conclusion relies only on recalled behavior. |
| Proportional checks | `git diff --check -- dashboard/src`; review-identity before and after; Node in-memory NgRx probe | Whitespace check passed with existing line-ending notices; identical target identities; probe exited 0 | Passed for checks performed. Full units/build/browser/runtime checks were not repeated by this analysis; developer results are reported evidence, and independent functional execution belongs to QA. |
| Complexity and duplication | Inspected moved bodies and template adapters | Maps replace repeated template repository scans; presentation bodies move once; one timer handle owns all boundaries; no added dependency, polling service or alternate loader | Passed apart from the explicit routing/lifecycle gaps. No speculative abstraction or performance follow-up is proposed. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Boundary timer, board and card presentation | Source observation; not measured | A visible running page wakes at the next boundary or within 60 seconds: approximately 1,440 maximum-interval wakes per full day, plus earlier boundary wakes. An ordinary wake evaluates local date, increments the clock tick, scans current rows/unlinked/activity to rearm, and invalidates time-dependent computed projections. It adds no normal idle HTTP request, process, file/hash or journal read. A local-day transition retains guarded History/Daily requests. The scan policy existed before this move; the new per-card presentation map is rebuilt when its board/catalog inputs invalidate. No timing benchmark or request measurement is claimed. |
| Cache lifetime versus interval and refresh duration | Computed catalog/card/Daily maps; loaded snapshots | Source observation | Computed values are memoized until relevant signals change, with no TTL that expires ahead of a poll. Catalog lookup changes with catalog; card presentation also follows full-board/tick invalidation. Loaded data is replaced by successful existing loaders. The effect rearms on data/readiness/timezone changes and retains one timer through clear-before-arm. No serialized new loader chain is added. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Repository/card/line maps and scheduler handle | Source observation | New maps are rebuilt from current catalog, board and Daily data rather than appended across refreshes. The scheduler retains one handle and booleans. Existing Ongoing data volume and saved-order limits remain unchanged; no new accumulating cache or persistent file appears. The post-shell-destruction timer leak is ANALYSIS-041. |
| Repeated full reads where a change check would do | Scheduler and moved selectors | Source observation | Normal wakes use in-memory state and perform the existing boundary scan. Rendering/filtering/reordering adds no network/full-journal read. Existing live-refresh and day-transition guards remain; full timeline paging is unchanged and not introduced by this milestone. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product target | Not applicable to product | The changed client paths discover or spawn no external executable and read no filesystem path. Review-only Context7/Node commands do not change product discovery behavior. Install-method and external-tool timeout matrices were not performed because no such product operation changed. |

## Findings

### ANALYSIS-041: Delayed startup can restart scheduling after shell destruction

- Severity: warning
- Related task / requirement: tasks 4.1 and 4.4; design decision 4 requires application teardown, including pending rearm work, to stop timer work.
- Locations: `dashboard/src/app.ts:381` and `:469`; `dashboard/src/state/with-time-refresh.ts:66`, `:92`, `:97`, `:101`; existing delayed-startup fixture at `dashboard/src/app.reliability.spec.ts:1418`.
- Observation: `App.ngOnDestroy()` calls `stopTimeRefresh()`, which clears the handle and running flag but leaves `disposed` false. `initializeStart()` can already be suspended on startup requests or later awaits; after shell destruction it continues to its unconditional `startTimeRefresh()`. That method restores running=true and arms a timer because it sees disposed=false. Original `armClockTimer()` checked the shell's destroyed flag on every arm. Root destruction uses terminal disposal, but destroying the shell while retaining the root store is the exact lifecycle exercised by the existing delayed-startup Ongoing fixture. The new scheduler terminal test calls `destroyTimeRefresh()` directly, so it misses the shell adapter.
- Proposed improvement and benefit: Route shell destruction through terminal scheduler disposal, and/or ensure the startup continuation cannot start scheduling after the shell is destroyed. Keep ordinary pause/stop semantics separate if they are still needed. This restores the old terminal lifecycle guarantee.
- Behavior-preservation risks: Navigation/view recreation must keep scheduling alive; a failed startup followed by a valid retry must still start once; stale authorization reporting must remain unchanged.
- Evidence type: Concrete source control-flow trace against the baseline; this analysis did not execute a product reproduction.
- Verification / measurement plan: Extend the existing delayed-startup shell-destruction fixture with scheduler assertions. Hold startup state, destroy only the shell, release startup and await it; require running=false, no timer-driven tick/request after an advance, and no rearm after data/timezone updates. Demonstrate failure on this target and pass after the correction; retain root teardown, startup retry and view-navigation coverage.
- Relationship: New finding; no existing open finding assigned.

### ANALYSIS-042: Moved timer calls bypass injected method spies and weaken retained assertions

- Severity: warning
- Related task / requirement: task 4.2 explicitly requires retargeting existing time assertions without weakening them; shared store-self contract in `dashboard/src/state/with-live-refresh.ts` and `app-store.ts`.
- Locations: `dashboard/src/state/with-time-refresh.ts:83` through `:85`; `dashboard/src/app.reliability.spec.ts:457`, `:1755` and `:1759`.
- Observation: The scheduler calls earlier methods captured in its `withMethods` construction object. NgRx 21.1.1 constructs that object by copying existing methods, then later copies the completed members onto the injectable store instance. A spy installed on the final instance's `loadHistory` therefore cannot observe the scheduler's call. The retained custom-date test asserts that this spy was not called; that assertion is now incapable of detecting an incorrect scheduler call through the captured method. Separately, startup's former defined timer-handle assertion became `timeRefreshRunning().toBeDefined()`, which passes even when scheduling is false.
- Proposed improvement and benefit: Route cross-feature entry-point calls that tests replace through the existing injected-store-self mechanism, with a positive relative-rollover spy assertion and negative custom/focused assertions. Assert the startup boolean is true (and/or assert the owned timer exists). This preserves the original observable test contract and detects missing or unwanted refreshes.
- Behavior-preservation risks: Preserve call order, concurrent/guarded Daily entry points, History guards and one-timer policy; keep module-cycle references inside factories as the existing helper requires.
- Evidence type: Product source observation plus an executed bounded installed-library mechanism probe. The probe created a two-feature store, replaced the final `load` method, then invoked a later feature's captured `wake` method; output was `{"original":1,"replacement":0}`. No product mutation or benchmark was performed.
- Verification / measurement plan: Add a regression proving a replaced final-instance History loader is called exactly once on a relative day rollover, is not called for custom/focused ranges, and no HTTP call escapes the replacement. Cover the Daily entry point equivalently if replaced. Require true startup scheduling and terminal false after shell destruction.
- Relationship: Separate test-preservation gap from ANALYSIS-041; the fixes may share a scheduler target but acceptance evidence should address both.

## Re-verification

No prior finding was assigned for recheck. Both findings await orchestrator triage and independent verification of any correction.

## Assessment and limitations

The projection move is focused and preserves the existing domain functions, readiness gates, board filtering separation and palette identity. The late scheduler keeps the established time formulas and normal idle behavior, but the shell stop adapter loses terminal teardown protection and the cross-feature construction-object calls weaken retained spy assertions. These two warnings prevent an unqualified milestone acceptance. Root destruction and normal timer guards were inspected; no independent product unit, browser, packaged or live-client run is claimed by this analysis. Client integration parity is not affected by this client-neutral target. The implementation identity remained unchanged, and this report is the only repository write from this assignment.
