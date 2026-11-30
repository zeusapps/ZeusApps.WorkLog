# Analysis report: extract-dashboard-reader / 003

## Review target

- Reviewer / role: Codex subagent / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / subagent / role-configured `gpt-6.1-sol`, high reasoning; a separate resolved runtime model identifier is unavailable.
- Date: 2026-11-30T20:24:14Z.
- Change root / assignment: `openspec/changes/extract-dashboard-reader` / ANALYSIS-REV-003, DEV-006 shared review/read-summary milestone.
- Task and requirement references: tasks 3.1-3.3, design decisions 1-2 and the shared state boundary in decision 4; existing review overview, read-status and live-refresh contracts.
- Scope: frozen product `dashboard/src`, including both new `with-review-state` files, App adapters, Ongoing/Archive consumers and retargeted tests.
- Relevant neighbors: unchanged `with-live-refresh.ts`, `newest-loads.ts`, `reviews.ts`, session lifecycle and refresh declaration table.
- Reading limits and paths outside scope: no special exclusions. Read change design/tasks and [DEV-006 evidence](../evidence/dev-006.md), `docs/architecture.md`, role/project-facts/template instructions and relevant implementation/tests. Did not read the orchestration workflow or another concurrent review's findings.
- Baseline and HEAD: `ea2f43f1e509de130cb5088344142bb4a53c3306`.
- Prior reports / rechecked findings: no open finding assigned for this group; earlier session reports address the accepted predecessor milestone rather than this shared review extraction.

### Before/after implementation identity

Executed `./scripts/review-identity.ps1 -Baseline ea2f43f -Paths dashboard/src` before and after the analysis and focused test. Outputs match exactly:

```text
HEAD: ea2f43f1e509de130cb5088344142bb4a53c3306
Baseline: ea2f43f1e509de130cb5088344142bb4a53c3306
Paths: dashboard/src
Manifest (A added, M modified, D deleted, ? untracked):
  ? dashboard/src/state/with-review-state.spec.ts
  ? dashboard/src/state/with-review-state.ts
  M dashboard/src/app.archive.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.live-status.spec.ts
  M dashboard/src/app.reviews.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.testing.ts
  M dashboard/src/state/app-store.ts
  M dashboard/src/views/archive-view.ts
  M dashboard/src/views/ongoing-view.ts
Tracked diff SHA-256: 69b02ed5153424be23f5669196fcdfaac4e7109a2dcd59a22439cb7535bd7699
Untracked file SHA-256:
  9aa969b2794bd508d9c36909fa95b5e63eff06d6cfab2777f726a16fbfa75d09  dashboard/src/state/with-review-state.spec.ts
  da808bc6696c1910ab84a6c2eb2720f888eb4787ea0b14b5d737c7aa8f7f6130  dashboard/src/state/with-review-state.ts
Summary: head=ea2f43f baseline=ea2f43f files=11 diff=69b02ed51534 untracked=2/ab306271151a
```

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| State and write ownership | Compare new feature and App diff to baseline | Inbox, summary, request epochs, disposal and counts have one root owner. App aliases read the same signals. `App.noteRead` computes the same logical source/change/path baseline key, then writes through `noteReadFingerprint` | Passed source review; no duplicate mutable dataset or direct shell summary update remains |
| Load/supersession semantics | Trace `NewestLoads` keys and compare success/error paths to prior App loaders | Keys remain `reviews` and `summary`. Obsolete successful responses join the newest call. Review failures retain prior data and report; ordinary current summary failure clears decorations quietly; superseded summary 401 still reports while joining the newer result as before | Passed source review; focused owner tests execute representative joins/errors |
| Disposal and late authorization | Inspect all guards, shell disposal call and feature root hook | New requests, response publication, error reporting and fingerprint writes guard feature/session disposal. Root destruction increments owner epochs through its hook; late 401 returns false before a reporter could resolve the destroyed injector | Passed source review and independent late-root-401 unit case |
| Feature typing and lifecycle | Inspect declared inputs and `AppStore` order | Feature declares selected repositories, session disposal and reporter requirements; it follows session composition. Refresh callbacks use the established `withLiveRefresh` deferred injected-instance path. Cross-references remain inside feature function bodies | Passed source review; no eager root lookup, second store or duplicate lifecycle host added |
| Refresh slots and scopes | Compare declaration/registration ownership and testing seam | Exactly one `reviews/shell` and one `read-summary/shell`; both preserve serialized selected-repository scopes. Review body remains selected repositories with `scope: all`; summary request remains unscoped. The refresh declaration table/order/domains are unchanged; former App/test-placeholder registrations are removed | Passed source review and independent registration/duplicate-rejection test |
| Shared consumer projections | Inspect Ongoing/Archive/template diffs and identity helpers | Ongoing and Archive read the root count map; source/variant change keys and source/variant/path document keys are unchanged. Ongoing still applies its retained inbox scope to the one all-scope list. Editor changes call existing preference intents/save trigger; no extra fetch or persistence effect added | Passed source review; no duplicated count calculation or new view-local data lifetime |
| Test substance | Compare changed tests and helpers to baseline | Archive seeds two real shared review records instead of injecting a precomputed count; expected rendered count remains. Review assertions target the new owner. Live-status stubs now spy on the loaders actually invoked by injected-instance refresh callbacks | Passed source review; assertion meaning preserved |
| Focused execution | `npm test --prefix dashboard -- --include=src/state/with-review-state.spec.ts` | One file, seven tests passed; exit 0 | Passed independent unit execution |
| Wider milestone checks | Read DEV-006 check record | Developer reports 40 files / 501 unit tests and production build passing | Reported evidence, not independently rerun here; QA has broader functional review |
| Whitespace / identity | `git diff --check -- dashboard/src`; review identity before/after | No whitespace diagnostics; exact matching product identity | Passed |
| Report hygiene | Search authored report for personal paths, credentials, authorization fragments, IP-address patterns and test residue | Repository-relative references and opaque/public revision identifiers only | Passed; this is not a full-change QA hygiene claim |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Shared loaders and transferred live parts | Source observation | No timer, polling interval, filesystem read, journal read or process launch is added. Existing startup/explicit/live refresh triggers still call the two authoritative endpoints; an idle feature does no periodic request work. Ongoing scope changes filter shared state instead of requesting another list. No browser idle-traffic measurement was performed. |
| Cache lifetime versus interval and refresh duration | Inbox/summary signals and computed count maps | Source observation | Signals retain the last response until a triggered replacement or the existing summary-unavailable policy. Count maps recompute on inbox changes, not on a TTL or poll. No new cache-versus-interval conflict or serialized external discovery was introduced. Runtime response durations were not measured. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Inbox response, read fingerprints, epoch counters | Source observation | The inbox and summary response are replaced rather than appended. Fingerprint writes use the same per-document keyed update that previously lived in App, with backend retention behavior unchanged; this move adds no new retention promise or accumulating event log. Epochs and disposal state are fixed-size. The keyed computed maps represent current data, with no second persistent copy. No new growing queue or collection was identified. |
| Repeated full reads where a change check would do | Reviews/read-summary endpoints and count derivation | Source observation | The same full response reads occur only under their existing triggers. The two independent Ongoing/App `countByChange` computations are now one shared computed projection, reducing duplicate source-level work without claiming measured latency or allocation savings. No document parser/read loop was added. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Shared review/read feature | Not applicable to changed behavior; source observation | No executable lookup or process launch belongs to this feature. Server discovery/editor launch/PATH behavior is unchanged and outside this milestone; no installation matrix or real-installation check was run. |

## Findings

**No findings.** No concrete structural defect or new blocking regression was identified in the assigned shared review/read-summary extraction. No finding IDs were consumed.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| None | Initial group 3 milestone | Source comparison and seven independently passing owner tests | Not applicable |

## Assessment and limitations

The milestone centralizes shared review/read state and preserves the observed request, scope, count-identity, supersession, error and lifecycle boundaries. The remaining App reader uses narrow aliases/delegates and one explicit fingerprint intent as allowed for this intermediate step. The focused owner suite passes independently and the frozen implementation identity remained unchanged throughout review.

This analysis does not establish final reader completion, browser/.NET acceptance or measured performance. Those checks were outside this assignment while baseline and final executable subjects are coordinated. The report writes only the assigned analysis artifact; implementation, test sources, configuration, task tracking and other reports were untouched. The orchestrator owns milestone acceptance and completion status.
