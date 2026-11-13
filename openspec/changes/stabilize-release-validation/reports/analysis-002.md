<!-- Saved by the orchestrator under the reviewer-fallback rule. Reviewer: code-analyzer subagent. Client: Claude Code 2.1.323, subagent, auto mode. Model: claude-opus-5-5. Case: the client refused the reviewer's write; refusal message as reported by the reviewer: "Subagents should return findings as text". Text below is verbatim from the reviewer's hand-back. -->

# Analysis report: stabilize-release-validation / analysis-002

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.323, subagent (code-analyzer agent type, auto mode), `claude-opus-5-5`
- Date: 2026-11-13T10:06Z to 2026-11-13T10:13Z
- Change root / assignment: `openspec/changes/stabilize-release-validation/`, milestone code analysis `analysis-002` (IDs ANALYSIS-030..059). `analysis-001` was retired and never written.
- Task and requirement references: tasks 2.5, 3.1, 3.2, 3A.1–3A.3, 3B.2–3B.3 and 4.1–4.2 in [tasks.md](../tasks.md). Design decisions 1–6 in [design.md](../design.md). Spec deltas [application-distribution](../specs/application-distribution/spec.md) ("GitHub validation and release pipelines") and [work-dashboard](../specs/work-dashboard/spec.md) ("Cross-process live dashboard updates"). Ledger entries ORCH-001..004 in [findings.md](findings.md).
- Scope and relevant neighboring paths:
  - The 11 target files: `.github/workflows/validate.yml`, `dashboard/playwright.config.ts`, `dashboard/e2e/dashboard.spec.ts`, `dashboard/e2e/helpers.ts`, `dashboard/scripts/run-browser-acceptance.ps1`, `dashboard/scripts/flaky-summary.ps1`, `dashboard/src/app.ts`, `dashboard/src/app.history.spec.ts`, `dashboard/src/app.reader-position.spec.ts`, `docs/dashboard-validation.md`, `docs/releases.md`.
  - Neighbors read: `dashboard/src/live-updates.ts` (`RefreshQueue`), `dashboard/src/app.html` (Load more button), `dashboard/src/styles.css` (`.document-scroll`), `dashboard/e2e/server.mjs`, `dashboard/e2e/c06-realtime.spec.ts` (grep only), `dashboard/package.json`, `.gitignore`.
- Reading limits and paths read outside scope:
  - `reports/qa-001.md` was not read, as assigned.
  - Outside the target: `src/WorkLog/Dashboard/TimelineService.cs` (lines 8–40 and 80–115, for the page size and the `NextOffset` contract).
  - Playwright documentation through `ctx7`: serial mode skips the tests after a failure.
- Baseline commit: `afbef7e`
- Implementation identity (before):
  - HEAD: `afbef7e026514002d5698093fa2a1b55eff7b48c`.
  - 5 untracked: `dashboard/e2e/helpers.ts`, `dashboard/scripts/flaky-summary.ps1`, `dashboard/scripts/run-browser-acceptance.ps1`, `dashboard/src/app.history.spec.ts`, `dashboard/src/app.reader-position.spec.ts`.
  - 6 modified: `.github/workflows/validate.yml`, `dashboard/e2e/dashboard.spec.ts`, `dashboard/playwright.config.ts`, `dashboard/src/app.ts`, `docs/dashboard-validation.md`, `docs/releases.md`.
  - Tracked diff SHA-256: `ed2b7fbfe3b99d3f230583602b0d37f86707e007a970cf50fafc41b607e9081e`.
  - Summary: `head=afbef7e baseline=afbef7e files=11 diff=ed2b7fbfe3b9 untracked=5/1043c1134786`.
- Before/after identity: after, `head=afbef7e baseline=afbef7e files=11 diff=ed2b7fbfe3b9 untracked=5/1043c1134786`. Identical, with no unexpected changes.
- Prior reports / rechecked findings: none rechecked. ORCH-004 is referenced, not raised again.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| History state and epochs (decision 6) | Traced `loadHistoryNow` (`app.ts` 1455–1512) against `joined()` (910–925), `RefreshQueue` (`live-updates.ts` 122–197), `ngOnDestroy` (484–495), the Load more button (`app.html` 869–875) and the scope-change callers (1656–1766) | Orderings traced: Load more (M) then refresh (R); R then M (the button is disabled while `loading()`); R superseded by a second refresh; a scope change during M; an error in M or R; teardown during the page loop | The ordering logic is correct. Superseded calls never publish, pending is cleared on every path that should drop it, and nothing is reissued after teardown. One coupling defect: ANALYSIS-032. The bookkeeping can be simpler: ANALYSIS-033 |
| Page-loop bounds | Server contract in `TimelineService.cs` 84–86 (`NextOffset = Offset + page.Length` only while more rows exist; page size 50) | The loop stops at `rows.length >= wanted` or `nextOffset === null`. Under the server contract the offset always grows | Bounded at ceil(wanted / 50) pages. No unbounded loop. A defensive empty-page break is optional (ANALYSIS-033) |
| Duplication with existing pagination | `grep nextOffset app.ts` | `loadOngoingNow` (1528–1540) already follows `nextOffset` under one snapshot. The History more branch and the refresh loop send the same request shape | Suggestion: ANALYSIS-033 |
| Reader position counter (3B) | Traced `pendingPositionRestores` (332, 2013–2015) and `refreshOpenBaseline` (1004–1018) | The increment and the `setTimeout` are adjacent, with nothing between them that can throw. The decrement is the first statement of the callback and runs before every early return (destroyed, superseded render, navigation) | Balanced on every path, including errors and navigation away. No finding |
| Counter vs. instant restore: overlap | Window analysis | The counter covers the time *before* the restore timer runs, while the pane is still at 0. `restoreScroll` covers the time *after* it runs, while a smooth animation would still read 0. Unit tests 1 and 3 in `app.reader-position.spec.ts` each isolate one of these windows | Not redundant: removing either one reopens its window. No simplification recommended. Remaining smooth-scroll paths: ANALYSIS-034 |
| Rerun and summary scripts | Inspection, plus a probe of `flaky-summary.ps1` on made-up reports in the session scratchpad (outside the repository) | First report: `early` passed, `late` unexpected. Final report: `early` unexpected, `late` skipped (serial abort). Output: `late` listed as "**flaky** (failed in the first run, passed in the rerun)" | Defect: ANALYSIS-030. Robustness gaps: ANALYSIS-031. Function-output pollution is avoided (`\| Out-Host`). `$null` collections in `foreach` are safe. The step exit code propagates through `exit $code` |
| Rerun freshness (decision 3) | `server.mjs` 13 (a new `randomUUID()` fixture root per run); `playwright.config.ts` (`reuseExistingServer: false`, its own webServer per run) | Each run has its own data directory and dashboard process | Matches decision 3. Port reuse right after the first run's teardown is only a hypothesis. DEV-002 probe B shows that a rerun after a failed run starts cleanly |
| Test quality | Read `app.history.spec.ts`, `app.reader-position.spec.ts`, the new e2e test at `dashboard.spec.ts` 689–712, `helpers.ts`, and the call sites at 1585–1681 | The unit and browser regressions target the mechanism (old code returns 50 rows; a 0 written before or during the restore). Several helper call sites compare equal counts | The regressions are sound. Helper concerns: ANALYSIS-035 |
| Unit checks | `npx ng test --watch=false --include src/app.history.spec.ts --include src/app.reader-position.spec.ts` | 2 files, 8 tests passed | Passed. The full suite and the browser suites were not run; the orchestrator owns the 3.3 repeat runs |
| Architecture drift | Compared with the `docs/architecture.md` boundaries (dashboard client only, no API change) | No server or API change; the logic stays in `App` | No drift |
| Formatting | Not applicable | No C# files in the target | Not run |
| Performance | Reading the code only | See the steady-state table and ANALYSIS-036 | Hypothesis, not measured |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | History refresh on a journal revision; reader restore timers | Source observation | No new timer or poll. Work happens only per journal revision while History is visible: K sequential `timeline` requests, where K = ceil(shown rows / 50). Before the change, K was 1. On the server, each request reads the whole journal up to `period.To` and re-projects it (`TimelineService.cs` 34–35). Idle cost with no journal change is unchanged (zero). The CI scripts run once per job |
| Cache lifetime versus interval and refresh duration | None added. Snapshots are server-side reads, not caches | Source observation | Not applicable: the change adds no cache. The K page reads of one refresh share a snapshot, but each one reads the journal again (ANALYSIS-036) |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | `historyMorePending` (boolean), `pendingPositionRestores` (balanced integer), History rows, `test-results/*-first` | Source observation | Bounded. History rows grow only through explicit Load more, up to the number of rows in scope. CI artifacts are per run. `artifacts/dashboard-e2e/<uuid>` grows by one directory per local run, as before |
| Repeated full reads where a change check would do | Refresh of History paged several pages deep | Performance hypothesis | One live update reads the journal K times for one snapshot (ANALYSIS-036). Ongoing already reads it once per page (unchanged by this target) |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | `run-browser-acceptance.ps1` calls `npm` from PATH; `flaky-summary.ps1` uses no tools | Source observation | `npm` comes from PATH (CI uses `actions/setup-node`). The script has no timeout of its own; Playwright's 60 s per-test and 120 s webServer timeouts and the job timeout bound it. If `npm` is missing, `$LASTEXITCODE` can be `$null`, and `exit $null` exits 0 when `$ErrorActionPreference` is not `'stop'` (ANALYSIS-031) |

## Findings

### ANALYSIS-030: the summary reports a test that was skipped in the rerun as flaky

- Severity: warning. Not blocking: validation still fails, because the rerun's exit code decides it, and the failing test is listed.
- Related task / requirement: 2.5. application-distribution: "A test that failed in the first run and passed in the rerun SHALL be reported as flaky"; "A rerun that fails … its failing tests SHALL be reported by name".
- Locations: `dashboard/scripts/flaky-summary.ps1:41` at the reviewed identity.
- Observation:
  - The `elseif` branch labels a test as flaky whenever it failed in the first run and its final status is anything other than `unexpected` or `flaky`.
  - In serial mode, the tests after a failure are reported as `skipped`, as the Playwright docs say.
  - Probe with made-up reports: first run `late=unexpected`; rerun `early=unexpected` and `late=skipped`. The summary printed `**failed** early` and `**flaky** late (failed in the first run, passed in the rerun)`.
  - `late` never ran in the rerun, so the summary a release triager reads claims a pass that did not happen.
- Proposed improvement and benefit: report flaky only when `$final[$name] -eq 'expected'`. Report a first-run failure whose final status is `skipped` as "failed in the first run, not run in the rerun", next to the existing "absent from the rerun" line (line 44). This is a one-condition change, and the summary stays truthful.
- Behavior-preservation risks: no effect on exit codes. Only the summary wording in the double-failure case changes.
- Evidence type: measured result (made-up report pair; the script was run read-only against scratch files).
- Verification / measurement plan: rerun the same report pair and expect `late` not to be listed as flaky. Also check the single-failure case (first `late=unexpected`, final `late=expected`), which must still read flaky.
- Relationship: may overlap the QA-001..004 "summary-script robustness" follow-up in the ledger. I did not read `qa-001`, so the orchestrator should dedupe.

### ANALYSIS-031: the rerun and summary scripts trust leftover files and a possibly `$null` exit code

- Severity: suggestion. Not blocking: CI uses a fresh checkout and `$ErrorActionPreference = 'stop'`, so neither case can occur on the Validate runner.
- Related task / requirement: 2.5, design decision 2.
- Locations: `dashboard/scripts/run-browser-acceptance.ps1:13,16,19,30`; `dashboard/scripts/flaky-summary.ps1:46`.
- Observation:
  - (a) `report.first.json` and `results-first` are never removed at the start of a run. A local `CI=true` run, such as the probe procedure in `docs/dashboard-validation.md`, leaves the old `report.first.json` behind. After a later passing run, `flaky-summary.ps1` prints "The first run failed and was rerun" and lists the old flaky entries.
  - (b) `Invoke-Suite` returns `$LASTEXITCODE`. That value is `$null` when `npm` could not start in a fresh session where errors do not stop the script. `$null -ne 0` then triggers the rerun, and `exit $null` exits 0.
  - (c) `$env:CI` counts as set for any non-empty value, including `false`.
- Proposed improvement and benefit: remove `report.first.json` at the start of the script, before the first run. Map a `$null` exit code to 1. Optionally test `$env:CI -and $env:CI -ne 'false'`. This is about three lines, and local probe runs can no longer leave misleading evidence behind.
- Behavior-preservation risks: none on CI. Deleting `report.first.json` up front only affects local leftovers.
- Evidence type: source observation.
- Verification / measurement plan: locally with `CI=true`, run a failing probe, then a passing run, then the summary script. Expect "None." and no rerun notice.
- Relationship: ORCH-004 (`playwright-report-first/` not git-ignored) is the related hygiene item and is not repeated here.

### ANALYSIS-032: a refresh's result now depends on the reissued Load more, so a superseded or failed second page marks the live refresh failed

- Severity: warning. Not blocking: the rows shown are correct, but the live status can read stale until the next revision or retry.
- Related task / requirement: 3A.1. work-dashboard "Cross-process live dashboard updates" ("truthful stale indication until it succeeds"; "Changes arriving during an in-flight refresh SHALL remain pending until the affected state is reconciled").
- Locations:
  - `dashboard/src/app.ts:1511`: `return reissue ? this.loadHistory(true) : true;`
  - `app.ts:910–925`: `joined`, with `whenAlone = false`.
  - `dashboard/src/live-updates.ts:172–181`: a `false` result marks the resource failed.
  - `app.ts:891–902`: `markPaused`.
- Observation:
  - Take a refresh R, for example the live `journal-view` job through `loadVisibleJournal`, that applies its rows and then reissues a superseded Load more (call it M2). R's promise now resolves to M2's result.
  - M2 resolves `false` in two cases. The first is when a foreground History load supersedes it: a ticket, preset, date or focus change, or a timezone change through `refreshData()`. `newest()` for `"history-more"` then finds M2 itself and returns `whenAlone = false`. The second is a network error on the second page.
  - `RefreshQueue` then records `journal-view` as failed, and `activateLiveScope` calls `markPaused()`, even though R's refresh was applied successfully.
  - While the queue keeps the failed job, an enqueue with the same token returns `false` immediately (`live-updates.ts:133–134`). The indicator stays paused until a new revision token or a retry.
  - The queue's `journal-view` job also stays open for the whole second-page request, which delays any newer queued revision.
  - Before this change, a refresh's result reflected only the refresh.
- Proposed improvement and benefit: start the reissue without chaining it: `if (reissue) void this.loadHistory(true); return true;`. M2 already reports its own errors through `this.report`. A refresh's result then means exactly "refresh applied", and the queue is released as soon as the new snapshot is shown.
- Behavior-preservation risks: callers that `await loadHistory()` and expect the second page to be present must wait for `loading()` to clear. The third History unit test already does this with `vi.waitFor(() => expect(app.loading()).toBe(false))`. The rows shown are unchanged.
- Evidence type: source observation. Not reproduced: adding a probe spec would have changed the review target.
- Verification / measurement plan: one unit case. Overlap a Load more with a refresh, then change the ticket while a gate holds the reissued page. Assert that the refresh promise resolves `true` and, with a live-connection stub, that `markPaused` is not called.
- Relationship: none.

### ANALYSIS-033: the History pagination bookkeeping can be simpler and share the existing snapshot page loop

- Severity: suggestion (not blocking).
- Related task / requirement: 3A.1, design decision 6.
- Locations: `dashboard/src/app.ts:1458–1512` (`historyMorePending` is set or cleared at 1472, 1478, 1486, 1500 and 1504; the `reissue` local is used at 1470, 1487, 1500, 1501 and 1511). The similar loop in `loadOngoingNow` is at `app.ts:1528–1540`.
- Observation:
  - (a) `reissue` is captured when the refresh starts. During the refresh, the flag can only become true again through a Load more, and that bumps the epoch, so the refresh returns early. At the apply point, `this.historyMorePending` therefore always equals its starting value. The capture, the conditional clear and the re-derivation (four statements spread through the `try` block) reduce to one read after apply: `const reissue = this.historyMorePending && page.nextOffset !== null; this.historyMorePending = false;`. The scope-change reset at line 1486 still covers the other case.
  - (b) The more branch and the refresh loop both build `{ ...scopeQuery, snapshot, offset }` requests and append rows, and `loadOngoingNow` has a third copy of "follow `nextOffset` under one snapshot". One small private helper could serve all three, for example `timelinePages(query, snapshot, offset, until, current)`. It would return the last page with the accumulated rows, or `null` once `current()` turns false.
  - (c) The loop relies on the server returning at least one row whenever `nextOffset` is non-null, which `TimelineService.cs:86` guarantees. A `page.rows.length === 0` break would make the bound hold on the client side as well.
- Proposed improvement and benefit:
  - (a) is a pure simplification with fewer states to reason about.
  - (b) removes about 15 duplicated lines and puts the epoch checks in one place. Do it only if the developer touches this code again for ANALYSIS-032.
  - (c) is optional.
- Behavior-preservation risks: for (b), the Ongoing loop checks `this.destroyed` as well as its epoch, so the helper needs a "still current" check passed in. The History more branch reads `snapshot` from `timeline()`, not from `historyQuery`; keep that source.
- Evidence type: source observation.
- Verification / measurement plan: the 5 existing History unit tests and the Ongoing/board unit specs should pass unchanged.
- Relationship: none.

### ANALYSIS-034: restores through `scrollIntoView` still scroll smoothly and a baseline refresh can stop them part-way

- Severity: suggestion. Not blocking: this path existed before the change and is outside the ORCH-003 failure.
- Related task / requirement: 3B.2 and 3B.3. openspec-browser "Refresh SHALL preserve the selected document and reading position".
- Locations:
  - `dashboard/src/styles.css:1829`: `scroll-behavior: smooth` on `.document-scroll`.
  - `dashboard/src/app.ts:2020–2021`: `scrollTo(anchor)` and `scrollTo(currentHeading, false)` in the restore timer.
  - `app.ts:2324`: `target.scrollIntoView({ block: "start" })`. Its behavior is `auto`, so the CSS smooth behavior applies.
- Observation:
  - `restoreScroll` makes the saved-position path instant, and the counter is decremented before an anchor or heading restore runs.
  - A `refreshOpenBaseline` that lands during the smooth anchor or heading animation reads a mid-animation `scrollTop` and writes it back instantly, which stops the jump part-way.
  - This is the mechanism DEV-002 identified for ORCH-003, on the anchor-link path and on the path where polling reloads the same document.
- Proposed improvement and benefit: either option closes this gap.
  - Pass `behavior: "instant"` for programmatic restores in the timer: `scrollIntoView({ block: "start", behavior: "instant" })` when `report === false`, or through a parameter.
  - Or remove the CSS smooth behavior and request `smooth` explicitly only for user-initiated jumps within a document. This also makes `restoreScroll` unnecessary, but it changes the UX and needs a decision.
- Behavior-preservation risks: if applied too broadly, users lose the smooth scrolling of heading navigation.
- Evidence type: behavior hypothesis from reading the code (not reproduced).
- Verification / measurement plan: a unit case like `installSmoothPane`, with a heading target and a baseline refresh that lands between the restore and the end of the animation.
- Relationship: ORCH-003 (same mechanism, different path).

### ANALYSIS-035: `expectFreshRows` does no waiting where the old and new counts are equal, and the design-decision-4 sites outside History are untouched

- Severity: suggestion. Not blocking: each such site is followed by a content assertion that does tell the old and new results apart, so the tests are correct today.
- Related task / requirement: 3.1 and 3.2, design decision 4 ("waits for … a value the stale view cannot match").
- Locations: `dashboard/e2e/helpers.ts:10–12`. Call sites in `dashboard/e2e/dashboard.spec.ts`, each with an equal count before and after:
  - 1595: REC-5 after 4211, 1 → 1 ticket links.
  - 1599: UNK-7 after REC-5, 1 → 1.
  - 1609: company DEP-12 after UNK-7, 1 → 1.
  - 1630: DEP-30 after company DEP-12, 1 → 1.
  - 1654: company DEP-12 after other DEP-12, 1 → 1.
- Observation:
  - The helper is a thin `toHaveCount` with a message, which is simple and appropriate.
  - At the five sites above, the stale view already has the expected count, so the call passes immediately. The real freshness check is the next `toBeVisible` on an href the stale row cannot match. That locator matches zero rows until the new result arrives, so no strict-mode violation can occur.
  - The doc comment ("waits until a list shows the new result") overstates what these calls do, and a future author could rely on the helper alone.
  - Separately, design decision 4 names Daily refresh and the live reader and navigation cases in `c06-realtime.spec.ts` (ORCH-018 and ORCH-019a). `c06-realtime.spec.ts` is not in the changed set. Task 1.1 says the candidates "stay those in design decision 4", so task 3.2 looks either unfinished or narrowed without a recorded reason.
- Proposed improvement and benefit:
  - Either give the helper an optional filter, for example `expectFreshRows(rows, count, { hasText })`, which waits for `rows.filter({ hasText })` to have the count.
  - Or state in the doc comment that the count must differ from the previous result, and drop the five calls that do no waiting.
  - In either case, have the orchestrator confirm whether the c06 and Daily sites were assessed and deliberately left out.
- Behavior-preservation risks: none to product code; test timing is unchanged.
- Evidence type: source observation.
- Verification / measurement plan: inspection, plus one fixture e2e run of the two ticket-filter tests.
- Relationship: none.

### ANALYSIS-036: refreshing History that is paged several pages deep reads the full journal K times in sequence (hypothesis)

- Severity: suggestion. Not blocking: the design's Risks section accepts this; it is recorded here only so it can be measured.
- Related task / requirement: 3A.1, design decision 6 and its Risks.
- Locations: `dashboard/src/app.ts:1492–1496`; `src/WorkLog/Dashboard/TimelineService.cs:34–35,85`.
- Observation:
  - Each page request reads the journal up to `period.To`, re-projects every row in scope, and then takes 50.
  - A refresh with K loaded pages therefore costs K sequential full reads and projections per journal revision. Ongoing already pays the same cost per page.
  - When agents log often while a reader has History paged deep, this multiplies server work and refresh latency by K.
- Proposed improvement and benefit: none recommended now, since the design rejects a server `limit`. If a measurement shows real cost, a server-side projection cache keyed by `(snapshot, scope)` for the duration of one refresh would remove the K-fold read without an API change.
- Behavior-preservation risks: not applicable.
- Evidence type: performance hypothesis (not measured).
- Verification / measurement plan: start an isolated dashboard on a non-default port with a fixture data directory, and load History to 5 pages. Log one observation through `WorkLog.Smoke --dashboard-log`. In the browser network log, count the `timeline` requests and the server time per request, and compare with a single page. Stop the dashboard in the same command.
- Relationship: none.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| — | — | No recheck assigned | not performed |

## Assessment and limitations

- Covered: all 11 target files, in depth for the History epoch and reissue design, the reader-position counter, the rerun and summary scripts, and the new tests.
- History design: correct for every ordering I traced.
  - The button's `[disabled]="loading()"` prevents the refresh-then-Load-more ordering in the UI.
  - Superseded calls never publish, pending is reset on scope change and on errors, and the page loop is bounded by the shown row count under the server contract.
  - The one functional issue is the result coupling in ANALYSIS-032.
- Reader position: the `pendingPositionRestores` counter is balanced on every path. It and `restoreScroll` guard separate time windows, so neither is redundant and I recommend no simplification for them.
- Blocking: none of ANALYSIS-030..036. ANALYSIS-030 and ANALYSIS-032 are warnings worth fixing in the next developer round, because each makes a reported status (the job summary, the live indicator) untruthful in an edge case.
- Checks run: the two new unit spec files (8/8 passed), and a read-only probe of `flaky-summary.ps1` against made-up JSON in the session scratchpad.
- Not run: the full unit suite and the fixture and packaged browser suites, because the orchestrator's 3.3 repeat runs are in progress. Measurements for ANALYSIS-036 were not performed.
- Hypotheses, not measurements: ANALYSIS-034, ANALYSIS-036, and port reuse right after the first run's teardown in the CI rerun.
- Unexpected writes: none in the repository. Scratch JSON and Markdown went to the session scratchpad only, and `ng test` wrote its normal ignored build outputs. The report write to `reports/analysis-002.md` was refused by the client, so this text is returned inline.
- Decisions needed: whether task 3.2 deliberately excludes the `c06-realtime.spec.ts` and Daily sites (ANALYSIS-035), and whether to take the UX option in ANALYSIS-034.
