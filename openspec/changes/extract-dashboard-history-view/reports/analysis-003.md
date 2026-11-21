# Analysis report: extract-dashboard-history-view / 003

## Review target

- Reviewer / role: history_analysis / code-analyzer.
- Client / version / mode / model: Codex CLI 0.169.0 / delegated subagent / gpt-6.1-sol (role-configured model ID; separate runtime model introspection unavailable).
- Date: 2026-11-21T13:00:29Z.
- Change root / assignment: `openspec/changes/extract-dashboard-history-view` / ANALYSIS-REV-003.
- Task and requirement references: tasks 3.1-3.5; ANALYSIS-021 and duplicate QA-041; roadmap shared decision 8.
- Scope: the DEV-004 tests-only correction in `dashboard/src/state/with-search.spec.ts` and `dashboard/src/app.reliability.spec.ts`, plus regression confirmation that the prior Search runtime target is unchanged.
- Reading limits: no exclusions. Read the assigned finding and duplicate, corrected tests/diff, `evidence/dev-004.md`, the runtime/shell diff for target mapping, and existing role/project-facts/template instructions. No source or task files were written.
- Baseline commit: `36504c877e7e75cffc4959695e3388a6fc42a8ba`.
- Prior reports / rechecked findings: [analysis-002.md](analysis-002.md), ANALYSIS-021; [qa-003.md](qa-003.md), QA-041.

Before and after review, the identity command produced the same output:

```text
./scripts/review-identity.ps1 -Baseline 36504c877e7e75cffc4959695e3388a6fc42a8ba -Paths dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md

HEAD: 36504c877e7e75cffc4959695e3388a6fc42a8ba
Baseline: 36504c877e7e75cffc4959695e3388a6fc42a8ba
Paths: dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md
Manifest (A added, M modified, D deleted, ? untracked):
  ? dashboard/src/state/with-search.spec.ts
  ? dashboard/src/state/with-search.ts
  M dashboard/src/app.html
  M dashboard/src/app.live-status.spec.ts
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.testing.ts
  M dashboard/src/state/app-store.ts
Tracked diff SHA-256: dae50b16d80ea6224b273f554b8a90a8909cc953cc3c107e42340a51fc0f9077
Untracked file SHA-256:
  c5f3ae267f1faec2f6f7e1b8b61f8b5efd93cb0aea7e37948d6e846286fcf0e8  dashboard/src/state/with-search.spec.ts
  c62c4ec37e89bf3f5a924020bcfc9e114aee310c15bafc0218be7e4ddda14be5  dashboard/src/state/with-search.ts
Summary: head=36504c8 baseline=36504c8 files=8 diff=dae50b16d80e untracked=2/bfa6e380c5b9
```

Identities match. No unexpected implementation mutation was observed. The full scope identifies the corrected milestone, while the recheck itself is limited to the assigned correction and regression mapping.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Successful Search supersession | Inspect `with-search.spec.ts:70` against the deleted baseline case and ANALYSIS-021 | The first search is held, its replacement completes successfully, then the first response is released; both promises must resolve `true` | Passed by independent assertion inspection. The expected outcomes are preserved in substance. |
| Pending Search cleared without replacement | Inspect the same restored slice case | A third request is held, `clearSearch()` runs, then a successful old response is released; the pending promise must resolve `true` and results must remain null | Passed by inspection. This covers the actual superseded request, rather than only an already-empty query. |
| Replacement 401 reaches application authorization state | Inspect `app.reliability.spec.ts:618` and its real App setup/reporting host | Both the replacement and superseded calls must resolve `false`, and `app.unauthorized()` must be true | Passed by inspection. The original boundary assertion is restored instead of replaced by a generic reporter spy. |
| Cleared-query superseded 401 reaches application authorization state | Inspect `app.reliability.spec.ts:638` | The held request is invalidated by `clearSearch()`, then returns 401; the promise must resolve `false`, and `app.unauthorized()` must be true | Passed by inspection. The original authorization outcome is preserved. |
| Runtime regression mapping | Compare runtime/shell diff with the analysis-002 target; compare the unchanged Search slice hash | `with-search.ts` retains SHA-256 `c62c4ec37e89bf3f5a924020bcfc9e114aee310c15bafc0218be7e4ddda14be5`; the runtime bindings/registration/teardown delta remains as reviewed previously. DEV-004 changes only the two test files | Passed. Prior unaffected architecture and steady-state-cost inspection is carried forward explicitly below. |
| Proportional static validation | `git diff --check -- dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md` | Exit code 0 without diagnostics | Passed. |
| Functional execution | Read `evidence/dev-004.md`; no duplicate test run by this analysis | Developer records 72 focused and 469 full dashboard tests passing; QA independently executes restored scenarios | Not performed by this analysis. These counts are developer evidence, not an independent execution claim. |

## Steady-state cost and bounds

Every runtime cost row from [analysis-002.md](analysis-002.md) remains applicable because this correction changes assertions only. No new performance measurement is claimed.

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Unchanged Search slice | Carried source observation | No periodic Search work; one pending 300ms debounce on edits. The correction adds no runtime timer, request, process or read. |
| Cache lifetime versus interval and refresh duration | Unchanged current Search result and live queue | Carried source observation | One retained result with existing event/foreground refresh scheduling; no cache expiry or refresh interval changed. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Unchanged Search state and fixed NewestLoads key | Carried source observation | One query/scope/result and timer reference; no new runtime collection or persisted state. |
| Repeated full reads where a change check would do | Unchanged Search API path | Carried source observation | Empty queries still return without a request; existing edit/scope/live invalidation reads are unaffected. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Tests-only correction | Not applicable / carried source observation | No production executable or filesystem discovery change. The prior runtime assessment is unaffected. |

## Findings

No new findings. No new finding IDs were consumed, and no suggestions were raised in this scoped recheck.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | `head=36504c8 baseline=36504c8 files=8 diff=dae50b16d80e untracked=2/bfa6e380c5b9` | Restored successful-overlap and cleared-pending assertions plus both real App unauthorized-state assertions inspected above | Verified by source/assertion recheck; functional execution is independently assigned to QA. |
| QA-041 (duplicate) | Same target | The same restored assertions address the independently reported duplicate gap | Corrected in substance; QA owns its independent functional verification. |

## Assessment and limitations

ANALYSIS-021's missing assertions are restored without weakening the original success or authorization outcomes. The correction did not fix a demonstrated runtime bug: the initial reports established a coverage gap, and this recheck confirms that gap is closed in the test sources.

Runtime architecture and cost coverage from analysis-002 is carried forward for the unchanged Search slice, shell bindings, refresh registration and teardown. No full-history review, new suggestion, browser run, packaged execution or live installation check was performed. The orchestrator owns ledger status and milestone acceptance after receiving QA's functional evidence.
