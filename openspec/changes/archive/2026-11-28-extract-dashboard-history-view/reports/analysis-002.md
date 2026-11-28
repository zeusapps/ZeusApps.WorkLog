# Analysis report: extract-dashboard-history-view / 002

## Review target

- Reviewer / role: history_analysis / code-analyzer.
- Client / version / mode / model: Codex CLI 0.169.0 / delegated subagent / gpt-6.1-sol (role-configured model ID; separate runtime model introspection unavailable).
- Date: 2026-11-21T12:51:10Z.
- Change root / assignment: `openspec/changes/extract-dashboard-history-view` / ANALYSIS-REV-002.
- Task references: [tasks 3.1-3.5](../tasks.md), [design decisions 1-3](../design.md), and roadmap shared decisions 3, 7 and 8.
- Scope: the eight-file Search milestone delta in `dashboard/`, with `docs/architecture.md` and `docs/roadmaps/dashboard-modernization.md` as architectural references. Existing History implementation is the accepted baseline; it was not re-reviewed in full.
- Reading limits: none. Additional context read: this change's design, tasks and `evidence/dev-003.md`; the existing role/project-facts/template instructions; neighboring `state/newest-loads.ts`, `state/newest-loads.spec.ts`, `state/with-live-refresh.ts`, and refresh declarations. These reads do not expand write ownership.
- Baseline commit: `36504c877e7e75cffc4959695e3388a6fc42a8ba`.
- Prior report: [analysis-001.md](analysis-001.md), covering the earlier History milestone; no findings assigned for recheck.

The following command was run before and after the review:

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
Tracked diff SHA-256: 81cfeec4cde8114a22f15221e21921360043601ed7740a8f37d8b1c9240e7659
Untracked file SHA-256:
  cdd767c0dbc1f01620fbf40c8541dae3bd0bf113151ddcb1402d5ba5882c47c6  dashboard/src/state/with-search.spec.ts
  c62c4ec37e89bf3f5a924020bcfc9e114aee310c15bafc0218be7e4ddda14be5  dashboard/src/state/with-search.ts
Summary: head=36504c8 baseline=36504c8 files=8 diff=81cfeec4cde8 untracked=2/6ff2ffb0c54a
```

Before/after identities match. No unexpected implementation mutation was observed. Concurrent baseline-capture work is outside this Search implementation target.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Ownership and architecture | Read the Search slice, root composition, shell delta and design | Typed text/scope, loading/results, debounce and epoch move into one root slice; the shell reads store state directly and retains navigation/editor actions | Passed by source inspection. Root lifetime is independent of view recreation, with no duplicate Search state left in App. |
| Refresh registration | Compare removed App registration with `withLiveRefresh` and testing-helper changes | The same `search/shell` slot remains, with trimmed text, scope and selected repositories in the same order. Declarations/domains/order are unchanged; the no-op test slot was removed | Passed by inspection. The refresh adapter resolves the injected store instance for scope/run as required. |
| Concurrency and clearing | Compare moved request/epoch code with baseline; inspect NewestLoads behavior | The fixed `search` key, `whenAlone=true`, current-epoch publication guard and session-wide 401 reporting path are retained | No runtime defect established by inspection. Retargeted coverage is weaker than the baseline; see ANALYSIS-021. |
| Debounce and lifecycle | Inspect timer ownership, App destruction and slice destruction | One 300ms debounce is reset on edits; App and store teardown invalidate the epoch and cancel the pending timer. Navigation does not tear down Search | Passed by source inspection. Runtime lifetime tests are present; their reported pass is developer evidence rather than execution by this analysis. |
| Shell integration and scope | Compare template, repository-change sequence, and result-opening adapters | Markup/accessibility labels and editor/result actions stay in the shell. Repository changes clear results, run the existing refresh sequence, then search the current typed query | Passed by inspection. No new persistence or reactive fetch effect was introduced. |
| Test preservation | Compare deleted App tests with replacement slice tests and neighboring generic loader tests | Successful Search supersession and the original application authorization-state assertions were removed without equivalent coverage | Failed: ANALYSIS-021. |
| Whitespace | `git diff --check -- dashboard docs/architecture.md docs/roadmaps/dashboard-modernization.md` | Exit code 0, no diagnostics | Passed; not a substitute for QA's committable-content hygiene check. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Search debounce and existing live-refresh registration | Source observation | Search has no periodic interval. Without edits or catalog/document revisions, this slice issues no requests, launches no processes and performs no filesystem/journal reads. Typing maintains one pending 300ms timeout; a due nonblank query makes the same single search request as the baseline. No idle trace was measured here. |
| Cache lifetime versus interval and refresh duration | Search results and refresh queue | Source observation | One current result is retained until cleared or replaced; there is no timed cache expiry. Catalog/document notifications refresh the same scoped job. Slow requests can overlap a later foreground/debounce call, retaining baseline newest-result semantics rather than adding a second scheduler. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Search text/results, private timer/epoch, NewestLoads map | Source observation | The slice retains one text/scope/result set and one timer reference; it adds no per-query cache, history list, persisted file or preference collection. NewestLoads retains one promise for the fixed `search` key. The existing UI's bounded-match/limit-reached presentation is unchanged; server-side limits were not remeasured. |
| Repeated full reads where a change check would do | Search API calls | Source observation | Requests occur on the existing debounce, explicit scope reload and live invalidation paths. An empty query returns successfully without an API call. No new polling or repeated idle document-tree read was added; backend search implementation is outside this delta. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Changed Search client | Source observation / not applicable | The changed runtime client does not discover executables or filesystem locations. It calls the unchanged local API helper. Baseline capture and SDK tooling are separate validation infrastructure, not part of this implementation target. |

## Findings

### ANALYSIS-021: Search retargeting drops existing supersession and authorization assertions

- Severity: warning.
- Related task / requirement: task 3.1, task 3.2's truthful refresh completion, and roadmap shared decision 8 requiring moved tests to retain their assertions in substance.
- Locations: `dashboard/src/app.reliability.spec.ts:541` (the revised Search integration section, with the prior cases deleted in this delta); `dashboard/src/state/with-search.spec.ts:70` and `:87` (replacement tests).
- Observation: the baseline App tests proved that two successful overlapping searches both resolve true, that a pending search cleared without a replacement resolves true, and that a replacement 401 or a superseded cleared-query 401 sets `app.unauthorized()` while resolving the relevant calls false. The new replacement test uses a 503 and proves only failure propagation. The cleared-query 401 test checks a generic reporter call count but no authorization-state outcome. No new Search test exercises successful supersession or a successful pending response after clearing. The generic NewestLoads tests cover the helper, not Search's use of its epoch and `whenAlone` contract.
- Proposed improvement and benefit: restore those existing scenarios through the new owner while retaining their outcomes. Direct slice tests can assert successful overlapping/cleared requests; keep a small App integration case for the 401-to-authorization-state boundary, or provide an equivalent integration assertion using the production reporting host. This preserves the refactor's existing regression protection without adding a new test framework.
- Behavior-preservation risks: none from adding the missing assertions. Leaving the gap permits changes such as returning false for every superseded Search response, dropping `whenAlone=true`, or losing the Search-to-authorization-state connection to escape these replacement tests and incorrectly pause live updates or omit relaunch guidance.
- Evidence type: source/diff observation; no runtime bug or mutation experiment is claimed.
- Reproduction: compare `git diff 36504c877e7e75cffc4959695e3388a6fc42a8ba -- dashboard/src/app.reliability.spec.ts` with the new `with-search.spec.ts`. The three prior Search cases are removed; their true-on-success and application authorization-state assertions are absent from the replacements.
- Verification: restore the named assertions, run the focused Search/App integration cases and the dashboard suite, then have the assigned functional reviewer independently verify the preserved outcomes. A passing generic reporter call count alone does not cover the deleted App authorization assertion.
- Relationship: new finding; no assigned canonical relationship. The orchestrator owns triage and any relationship to a QA finding.

## Re-verification

Not applicable: no correction was assigned in this review.

## Assessment and limitations

The Search ownership, debounce, refresh registration and teardown structure match the approved design by inspection. No product runtime defect or added idle cost was established. One warning concerns required test preservation and should be resolved before treating this milestone's acceptance evidence as complete.

No tests, browsers, packaged builds or live installations were executed by this analysis. Developer-reported unit/build results were read as evidence; independent functional execution is assigned to QA. History view extraction, final browser/visual acceptance and baseline capture-harness verification remain later or separate work. No provider/client restriction was established.
