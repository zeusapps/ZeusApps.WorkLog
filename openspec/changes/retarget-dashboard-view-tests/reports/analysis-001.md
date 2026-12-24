# Analysis report: retarget-dashboard-view-tests / 001

## Review target

- Reviewer / role: code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from the ledger) / subagent / `claude-opus-5-6`
- Date: 2026-12-24T15:10Z
- Change root / assignment: `openspec/changes/retarget-dashboard-view-tests` / Analysis 1, final review
- Task and requirement references: [tasks](../tasks.md), [design](../design.md) decisions 1 to 6, [inventory](../inventory.md)
- Scope and relevant neighboring paths: `dashboard/src` tests and test helpers, `docs/architecture.md`, `docs/dashboard-validation.md`; the product code that these tests run
- Baseline commit: `81086ac`
- Implementation identity: `head=3d58ec9 baseline=81086ac files=47 diff=4efc962962fd untracked=22/e5a068a7db0e`
- Before/after identity: the same line before and after
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Tests that pass for the wrong reason | Title pairing of old and new tests with a diff of the bodies; faults in a copy of the product code | [probes](../evidence/analysis-001-probes.md) C, D | ANALYSIS-002, ANALYSIS-004 |
| Lost coverage | Comparison of what old and new tests reach and catch | probes B, C | ANALYSIS-003, ANALYSIS-005 |
| Duplicate list D1 to D12 | Read each staying test against the test that left | Exactly the 12 listed tests are gone | No loss found |
| Unsteady tests | Fixed file orders, a leak recorder, 7 parallel runs | probes A, F | ANALYSIS-001, ANALYSIS-008 |
| Helpers, layout, leftovers | Reading, search for unused parts | Findings below | ANALYSIS-006, ANALYSIS-007 |
| Product code and build | `git diff 81086ac -- dashboard`; search of imports; `tsconfig.app.json` | No product file differs. No product file imports a `.testing` file or `app-live-test-helpers.ts`. The production build starts at `src/main.ts`, so helpers are not in it. | Passed |
| Unit tests | `npm test --prefix dashboard` | 563 passed in 49 files | Passed, one run |

## Findings

### ANALYSIS-001: A moved test group leaves fake timers on for the next test file

- Severity: warning
- Related task / requirement: design decision 3; steady unit tests
- Locations: `dashboard/src/state/with-time-refresh.spec.ts:12` and `:78`; also `state/with-reader.spec.ts:29`, `state/with-session.spec.ts:30`
- Observation: The only `afterEach` is inside the first `describe`. The moved group "time rollover over the journal server" (line 78) is outside it. It turns on fake timers and replaces `fetch`, and nothing undoes this. The runner uses `isolate: false`, so the next file in the same worker starts with fake timers. Tests that wait for a real timer then stop after 5 seconds. With this file first, 8 tests in 4 other files fail each time. It also occurred once in a normal parallel run, with 4 failures. The baseline files did not leave fake timers. `with-reader.spec.ts` got many `fetch` mocks in the move, but its `afterEach` still only resets `TestBed`. `with-session.spec.ts` did not change; it has the same gap from before.
- Proposed improvement and benefit: Move the `afterEach` of `with-time-refresh.spec.ts` to file level and add `vi.restoreAllMocks()`. Add `vi.restoreAllMocks()` to the `afterEach` of `with-reader.spec.ts`. The result no longer depends on the file order.
- Behavior-preservation risks: none seen; all 4 files pass with the first part of the fix
- Evidence type: measured result (probes A)
- Verification / measurement plan: Run `with-time-refresh` and then `reader-overlay.reviews` in one worker. Then run the full set three times.
- Relationship: none

### ANALYSIS-002: The check "the filter is not remembered" became empty

- Severity: warning
- Related task / requirement: design decision 3; the rule for "no save" checks in the inventory
- Locations: `dashboard/src/views/ongoing-view.spec.ts:190`; baseline `app.board.spec.ts:372`
- Observation: The test checks that `store.preferences()` has no `board`. The view now runs alone. The view only emits `rememberBoard`; the shell writes the preference. Without the shell, `board` can never be there. When the filter emits `rememberBoard`, the baseline test fails and no new test fails.
- Proposed improvement and benefit: Subscribe to `rememberBoard` in this test and check that it did not emit. Replace the empty line.
- Behavior-preservation risks: none
- Evidence type: measured result (probes D, E)
- Verification / measurement plan: Let `setFilter` emit `rememberBoard` for a moment; the test must fail.
- Relationship: none

### ANALYSIS-003: No test checks that the shell refreshes after a timezone is accepted

- Severity: warning
- Related task / requirement: design risk "a narrower mount stops exercising glue code"; developer flag (d)
- Locations: `dashboard/src/dashboard-coordinator.daily-refresh.spec.ts:17-26`; `dashboard/src/components/dashboard-shell.spec.ts:578`; product `dashboard/src/components/dashboard-shell.ts:141`, `:150-154`; baseline `app.reliability.spec.ts:1047`, case "timezone"
- Observation: The new helper copies the three steps of the shell's `acceptedHistoryTimezone`. The test now checks the copy. When the shell method does not refresh, or `refreshData` of the shell does nothing, the baseline test fails and no new test fails. The browser tests in `dashboard/e2e` do not change the timezone. So a user could pick a timezone and see old data, and every test would pass. The steps `rearmTimeRefresh` and `rememberPreferences` had no test at the baseline either.
- Proposed improvement and benefit: In the shell test at line 578, check that `DashboardCoordinator.refreshData` ran once after the timezone was accepted. Keep the coordinator test. In its helper, keep only the call it needs, `coordinator.refreshData()`, so no copy can drift.
- Behavior-preservation risks: The two other steps may matter for the timers in the coordinator test. Run that file after the cut.
- Evidence type: measured result (probes C, E). The cut of the helper was not tried.
- Verification / measurement plan: Remove line 153 of the shell for a moment; the shell test must fail.
- Relationship: none

### ANALYSIS-004: Two timezone tests ignore the answer that their check depends on

- Severity: warning
- Related task / requirement: design decision 3 (assertions stay)
- Locations: `dashboard/src/state/with-history.spec.ts` "rejects an invalid timezone inline ..." and "keeps the previous zone, results and saved preferences ..."; also `dashboard/src/dashboard-coordinator.spec.ts` "does not treat a 400 with another message as a rejected zone"; baseline `app.reliability.spec.ts:404`, `:419`
- Observation: At the baseline, the answer `true` started a refresh and a save, and the "no request" checks then failed. The new tests call `await store.acceptHistoryTimezone()` and drop the answer. When the store answers `true` for a rejected zone, both baseline tests fail and no new test fails.
- Proposed improvement and benefit: Write `expect(await store.acceptHistoryTimezone()).toBe(false)` in the two tests of `with-history.spec.ts`. Do the same in the coordinator test, which has the same form.
- Behavior-preservation risks: none
- Evidence type: measured result for `with-history.spec.ts` (probes C, E); source observation for the coordinator test
- Verification / measurement plan: Return `true` at `state/with-history.ts:212` and `:220` for a moment; one test must fail for each.
- Relationship: none

### ANALYSIS-005: Calls from the overlay and the shell to the store lost their unit test, and the gap list does not name them

- Severity: warning
- Related task / requirement: design risk "a narrower mount stops exercising glue code"; inventory section 6
- Locations: `dashboard/src/components/reader-overlay.ts:176`, `:177`, `:179`, `:199`; `dashboard/src/components/dashboard-shell.ts:81`, `:138-139`; baseline tests in probes B
- Observation: The old tests called these methods and failed without them. The new tests call the store or the coordinator directly. "Mark change read" (`markChangeRead`) is the worst case: 5 old tests failed without it, and neither a unit test nor a browser test drives it now. "Mark as read", "Delete review comment" and "All repositories" still have browser tests. The old tests called the methods and did not click the buttons, so the button bindings had no unit test before.
- Proposed improvement and benefit: Add one line to an overlay test: click "Mark change read" and check the request to `/api/reads/mark`. Add the other places to inventory section 6, with the note that the browser tests cover the three buttons.
- Behavior-preservation risks: none
- Evidence type: measured result (probes B); source observation for the browser tests
- Verification / measurement plan: Empty `markChangeRead` of the overlay for a moment; the test must fail.
- Relationship: none

### ANALYSIS-006: Leftovers of split tests

- Severity: suggestion
- Related task / requirement: simplification
- Locations: `dashboard/src/components/dashboard-shell.live-status.spec.ts:175` (`for (const withReader of [false])`) and its `paused(withReader)`; `dashboard/src/components/reader-overlay.spec.ts:408` (`[true]`) and its `paused(withReader)`; the unused parameter `hash = ""` of `setup` in `dashboard-coordinator.daily-refresh.spec.ts:29`, `dashboard-coordinator.live.spec.ts:133`, `dashboard-coordinator.spec.ts:266`
- Observation: Each loop has one value, and half of each condition can never run. No caller passes `hash` in the three `setup` functions.
- Proposed improvement and benefit: Replace each loop by its one test. Remove the parameters. About 15 lines go away.
- Behavior-preservation risks: none; keep the test titles as they are
- Evidence type: source observation
- Verification / measurement plan: 563 tests pass
- Relationship: none

### ANALYSIS-007: The same test setup exists more than once

- Severity: suggestion
- Related task / requirement: design decision 3; simplification
- Locations: `dashboard/src/live-fixtures.testing.ts:28` (`fakeLive`) and `dashboard/src/journal-server.testing.ts:163` (`stubLive`), and the same object written by hand 16 times in 5 test files; `journalReader` in `components/reader-overlay.spec.ts:424` and `components/reader-overlay.focus.spec.ts:15`
- Observation: `fakeLive` and `stubLive` differ in one method each. The hand-written copies come from the baseline (15 there). `journalReader` is new and the same in both files. The split of the seven helper files by fake server is clear. They hide no assertion.
- Proposed improvement and benefit: Move `journalReader` to one helper file now (9 lines). As a follow-up, keep one live-connection fake and use it for the copies (about 80 lines).
- Behavior-preservation risks: Some copies leave out `markDeferred` or `authorizationLost`. A shared fake with both could hide a missing call. Check each test.
- Evidence type: source observation
- Verification / measurement plan: 563 tests pass
- Relationship: none

### ANALYSIS-008: Reader diff tests depend on 50 ms of real time

- Severity: suggestion
- Related task / requirement: steady unit tests; not caused by this change
- Locations: `dashboard/src/diff.ts` (`diffTimeoutMilliseconds`); `dashboard/src/state/with-reader.spec.ts` "highlights what an agent changed after the last read, and Mark as read clears it", and the other tests that check changed lines
- Observation: The diff stops after 50 ms of wall-clock time and then reports no changes. On a busy machine a small diff can pass this limit. One test failed once in this way. The failure is the same as with a diff that always runs out of time. The baseline test has the same weakness.
- Proposed improvement and benefit: Follow-up only. If this fails in a release check, stop the clock that the diff reads in these tests.
- Behavior-preservation risks: Do not raise the product limit for the tests.
- Evidence type: measured result for the failure and its form; the cause under load is a hypothesis
- Verification / measurement plan: Run the file in a loop while the machine is busy.
- Relationship: none

## Answers to the assignment

### Developer flags

| Flag | Judgement |
|---|---|
| (a) Slice tests register a ready preferences adapter | Right and needed. Without it the store saves nothing, and each "no save" check is empty. |
| (b) Rows 52 and 62 also attach the coordinator | Right. The coordinator registers the adapter that handles a lost session. |
| (c) Row 78 uses `store.disposeSession()` | Right. The shell calls the same method when it is destroyed. `components/dashboard-shell.teardown.spec.ts` keeps the real shell destroy. |
| (d) The helper repeats three steps of the shell | A real loss. See ANALYSIS-003. |

### Duplicate list

The staying tests of D1 to D12 contain the checks of the tests that left. No loss found.

### Owner choice and layout

The owners follow design decisions 2 and 3, except for the losses above. The topic files are justified: each has its own setup or server, and the parent files would be very long without them.

### Follow-up ideas, not for this change

- `components/dashboard-shell.startup.spec.ts:99` checks `"timer" in DashboardShell`. This looks at a static member and can never fail. It comes from the baseline.
- `components/dashboard-shell.spec.ts` has three nearly equal board setups (lines 199, 265, 358). Each connects a second Ongoing view by hand to the shell.

## Steady-state cost and bounds

| Question | Component | Evidence type | Answer |
|---|---|---|---|
| Idle work per interval | Test files and helpers | Source observation | Not applicable. The target is test code. It has no part that runs for a long time, and the product code did not change. The tests that guard idle work moved with their checks: no `setInterval` at startup, no request for an unchanged revision, one bounded timer. |
| Cache and interval | None | Source observation | Not applicable. No cache was added or changed. |
| State with no bound | Test worker | Measured | Not applicable to the product. In tests, state stays between files in one worker. See ANALYSIS-001. The tests for the limits of 100 positions and 200 documents moved without change. |
| Repeated full reads | None | Source observation | Not applicable. No request changed. |
| External tools | None | Source observation | Not applicable. No program is started. |

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| None | | | |

## Assessment and limitations

- The move is of good quality. The 225 moved tests keep their bodies and checks. The losses are few and each has a small fix. I advise fixing ANALYSIS-001 to ANALYSIS-005 before the merge.
- 615 of 1231 shared faults were run. For the reader and live-sync slices only the reach was compared.
- The forced file orders ran through Vitest directly on the built files, with the settings of the project's builder. The project's own runner gives no control over the order.
- QA worked at the same time, so the machine was busy. This makes time limits more likely to fail than normal.
- No unexpected write in the target. The orchestrator owns triage and ledger status.
