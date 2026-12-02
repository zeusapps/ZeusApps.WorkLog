# Analysis report: extract-dashboard-reader / 010

## Review target

- Reviewer / role: independent correction recheck / code-analyzer.
- Client / version / mode / model: Codex; assignment identifies CLI 0.172.0; Default specialist mode; native role model `gpt-6.1-sol`, high reasoning. Runtime-resolved model ID is not independently exposed.
- Date: 2026-12-02 21:08 UTC.
- Change root / assignment: `openspec/changes/extract-dashboard-reader`; ANALYSIS-REV-010.
- Task and requirement references: tasks 6.1–6.2; [ANALYSIS161 and ANALYSIS162](analysis-009.md); [DEV-029](../evidence/dev-029.md).
- Scope: only the two detail corrections and affected lifecycle, copy, error-policy and test regressions. Unaffected combined reader/detail ownership, style and documentation coverage is explicitly mapped below.
- Reading limits and other paths read: assigned role/facts/template already read; analysis-009 findings; DEV-029; current detail implementation/spec; existing session-reporting/live-service adjacency; current root-supplied regression and full-unit/build log summaries. An ignored draft detail-file hash was inspected but differed from the recorded old target and was not used as failing-before proof. No orchestrator workflow, external documentation request, network command, build or browser command was used.
- Baseline / HEAD: `77b03f8c6654bf8721924ff00be8b63bd941c241`.
- Identity command: `./scripts/review-identity.ps1 -Baseline 77b03f8 -Paths dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md`.
- Before/after identity: identical HEAD, baseline, 33-file manifest, tracked diff and all nine untracked hashes. No unexpected product edit observed.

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
bdf919c3f1962984d37469b607d7ee83852c7f5d6ccecb9c59c70090f97e0d83 with-detail.spec.ts
d051229c86f5b6e354a70ccb680e75848529c38e4f2699d3b601e363d3e203e9 with-detail.ts
Summary: head=77b03f8 baseline=77b03f8 files=33 diff=f0010af67fd9 untracked=9/4ffd4fa1730a
```

- Prior target: analysis-009 had the identical tracked diff, manifest and other seven untracked hashes, with `with-detail.ts` hash `1ef57f89168a2a632b3b88aafa91c3ba5301f5d474582290868d5ce425056751` and spec hash `aa5ff48bc6d1e508c4a0eb36106f099c149179a6c7012fd00a489f9bbccabeaa`. Thus only the detail implementation and its spec change since that review. The earlier hashes are independently recorded in analysis-009; DEV-029 and the main assignment identify that exact old implementation as the before-run subject.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS161 invalidated busy ownership | Independently inspected refresh patch, epoch capture and copy cleanup; read successful/failed refresh tests for held paging and clipboard completion | Refresh advances epoch and immediately clears the invalidated copy's busy flag. Old cleanup still requires its exact epoch, so it cannot clear a newer copy | Verified by source recheck and inspected failing/passing fixture evidence. Current tests start a second copy, settle the old one and require the newer busy flag to remain until its own completion. |
| ANALYSIS162 session versus detail currentness | Independently traced `alive`, `current`, `reportFailure` and all request catches to the unchanged shared session error policy | Initial/load/live-refresh, paging and copy catches use `reportFailure`. A live session reports `ApiError` 401 regardless of detail epoch; ordinary errors still require current request; disposed sessions/features return before reporting | Verified by source recheck and inspected failing/passing fixture evidence. No stale detail data publication path is added. |
| Meaningful failing-before proof | Read `artifacts/reader-final-validation/detail-regressions-before-corrected.log` and the matching old-source record | 27 real tests: 11 assertion failures / 16 passes. Four busy assertions fail with true instead of false; seven stale-401 assertions fail with authorization false instead of true. No compile-only failure or timeout | Relevant failing-before evidence observed. This role did not rerun or restore the old implementation. The earlier `before.log`/`after.log` pair is superseded and is not used as proof. |
| Passing-after and observable behavior | Read current 27-test spec and `detail-regressions-after-corrected.log` | 27 tests pass. Authorization tests observe real `LiveSyncService.unauthorized()` rather than a final-store method spy; refresh fixture accepts omitted top-level offset | Passing-after evidence observed. Stale 500 errors remain silent, stale successful data stays suppressed, and feature-disposal 401 cases do not report. Matching 404 suppression is established by the shared non-401 source branch, not separately executed here. |
| Current broader regression/build evidence | Read `dashboard-unit-003.log` and `release-build-003.log` summaries | Main run: 43 files / 541 tests pass; Release build succeeds with zero warnings/errors | Observed main-run evidence, not an independent rerun. No extra suite/shared cache run was started by this role. |
| Unaffected architecture/duplication/complexity coverage | Compared the current identity with analysis-009 and inspected the correction's bounds | Root composition, App cleanup, direct History/Ongoing intents, drawer/overlay files, feedback guard, request payloads/query publication and docs retain identical hashes/diff | Carry forward analysis-009 ownership/composition, query/snapshot/day, bounded formatter, sole refresh-slot, shell cleanup, DOM/style boundary and documentation assessments. These are source assessments, not proof of actual-app acceptance. |
| Style and application evidence | Current change contains no SCSS, HTML, DOM adapter or keyboard modification relative to analysis-009 | All relevant files unchanged | Unaffected source ownership coverage carries forward. Actual compiled cascade, visual, keyboard and final browser/.NET acceptance remain main/QA-owned; this review does not claim their execution. |
| Whitespace | `git diff --check -- dashboard/src/state/with-detail.ts dashboard/src/state/with-detail.spec.ts` | Exit 0 | Passed; no mutation. |

The dashboard change remains client-neutral; no integration/MCP/client parity behavior is changed by these corrections.

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval | Detail error helper and refresh correction | Source observation | No new interval, request, process, file read/hash or journal read. One flag is reset on an existing refresh; the helper runs only for failures. Existing live cadence remains unchanged. |
| Cache lifetime versus interval and refresh duration | Existing query/snapshot context and busy ownership | Source observation | No new cache or TTL. Accepted query still changes only after successful refresh; busy state is now released when its epoch is invalidated. No duration measurement performed. |
| Unbounded state | Error helper and copy epochs | Source observation plus inspected fixture results | Adds no collection or retained history. Existing scalar epoch still identifies exact cleanup ownership; tests show old completion preserves the newer copy's flag. Observation/copy/bridge retention bounds are unchanged from analysis-009. |
| Repeated full reads | Detail request/copy logic | Source observation | No changed read algorithm or payload and no new full-data scan. The error branch adds constant-time predicates/status checks. Deferred ANALYSIS141 is unaffected and not reopened. |
| External tool discovery | Corrections and review | Source observation | No product lookup or process spawning. Review made only local read/hash/identity commands; no browser, network/docs command or approval wait. No new environment limitation inferred. |

## Findings

No new findings. No new suggestions.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS161 | Current implementation `d051229c86f5` / spec `bdf919c3f196` | Independent source trace of refresh invalidation and exact cleanup ownership; inspected four failing-before busy cases and corresponding passing-after tests for held page/clipboard across success/failure, including a newer copy | Verified; return to orchestrator for ledger disposition. |
| ANALYSIS162 | Same current target | Independent source trace of alive/current separation and all three catch sites; inspected seven failing-before stale-401 cases and passing-after real authorization observations, plus ordinary-error/disposal regression cases | Verified; return to orchestrator for ledger disposition. |
| ANALYSIS141 | Unchanged overlay files | Current hashes match analysis-009/008; correction does not touch heading lookup | Deferred suggestion remains unchanged. No fix or reallocation requested. |

## Assessment and limitations

Both assigned warnings are corrected on the stable current target. The fixes preserve old-request suppression and accepted-query ownership while restoring busy recovery and session-wide authorization reporting. No new issue was established in this bounded recheck. The orchestrator owns final finding status and completion.

Before/after implementation identities match. Unaffected analysis-009 source/documentation coverage is mapped explicitly above. Fixture logs and current main-run checks were inspected without being relabeled as this role's independent execution. Actual browser/visual/cascade, final .NET results and overall acceptance remain separate main/QA inputs; no coverage waiver is implied. Only this report was written.
