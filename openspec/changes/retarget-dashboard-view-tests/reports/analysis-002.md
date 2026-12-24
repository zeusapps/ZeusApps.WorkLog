# Analysis report: retarget-dashboard-view-tests / 002

## Review target

- Reviewer / role: code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from the ledger) / subagent / `claude-opus-5-6`
- Date: 2026-12-24T17:58Z
- Change root / assignment: `openspec/changes/retarget-dashboard-view-tests` / Analysis 2, recheck of fix round 1
- Task and requirement references: [design](../design.md) decision 3, [inventory](../inventory.md) section 6, [ledger](ledger.md)
- Scope and relevant neighboring paths: the fixes of Build 5 in `dashboard/src` tests and helpers, and in `docs/dashboard-validation.md`
- Baseline commit: `81086ac`
- Implementation identity: `head=9898018 baseline=81086ac files=47 diff=78df6dd696ca untracked=22/a49842989665`
- Before/after identity: the same line before and after
- Prior reports / rechecked findings: [analysis-001](analysis-001.md); ANALYSIS-001 to 007

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Steadiness | Fixed and mixed file orders in one worker; a recorder of left-over state | [probes](../evidence/analysis-002-probes.md) A | Passed |
| Faults of analysis 001 | The same faults, on a copy | probes B | Each one now fails a test |
| Restored tests | Line comparison with the baseline | probes C | The same checks |
| Reader, live-sync, review and time-refresh slices | 496 faults, old against current tests | probes D | No loss; 2 faults without a usable result |
| Diff of the fixes | Read in full against the tree before the round | Re-verification below | Nothing new that is wrong |
| Product code | `git diff 81086ac -- dashboard` | No product file differs | Passed |
| Unit tests and types | `npm test --prefix dashboard`; type check of the test project | 563 passed in 49 files; no type error | Passed, one run |

## Findings

**No findings.** No ID of ANALYSIS-021 to ANALYSIS-040 is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=78df6dd696ca` | All 4 file pairs that failed now pass. All 563 tests pass in one worker in 5 orders, one of them with the tests mixed inside each file. No file leaves fake timers behind (probes A). | verified |
| ANALYSIS-002 | the same | The test fails when the filter emits `rememberBoard` (probes B). | verified |
| ANALYSIS-003 (in QA-002) | the same | The shell test fails when the shell does not refresh after the timezone, for both places. The helper in `dashboard-coordinator.daily-refresh.spec.ts` now only calls `coordinator.refreshData()`, so it copies no rule of the shell. | verified |
| ANALYSIS-004 | the same | All 3 tests check the answer, and each fails for its fault (probes B). | verified |
| ANALYSIS-005 (in QA-002) | the same | `markChangeRead`, `markRead`, `deleteReview`, `requestDeleteReview`, `selectAll`, `scopeChanged` and the hidden check of the shell each fail at least one test. For the four reader calls, as many tests fail as at the baseline. The gap list names the places that no test reaches. | verified |
| ANALYSIS-006 | the same | Both loops with one value and the 3 unused parameters are gone. The two test titles did not change. | verified |
| ANALYSIS-007, small part | the same | One `journalReader` is in `journal-server.testing.ts`; both reader files use it. | verified |

ANALYSIS-007 (one shared live-connection fake) and ANALYSIS-008 are deferred and were not rechecked.

## Answers to the assignment

- **The `fetch` mock that `state/with-session.spec.ts` leaves.** The deferral is safe for the tests of this change. All 563 tests pass in 3 mixed orders with this file first. The next file that sets a mock replaces it, and the next `vi.restoreAllMocks()` removes it. The same is true for the clipboard that `state/with-feedback.spec.ts` leaves. Both files are outside this change. A test that needs the real `fetch` would be at risk, but there is none now.
- **Stub restores in the spec files.** They are right. jsdom has none of these members, so removing them gives back the start state. No late timer called a removed stub in any run.
- **Checks that pass for the wrong reason after the restore.** None found. The 10 reader tests and the 3 shell tests contain the same checks as at the baseline, and they fail for the faults of the calls that they now make.

## Steady-state cost and bounds

| Question | Component | Evidence type | Answer |
|---|---|---|---|
| All questions of the add-on | Fixes in test code | Source observation | Not applicable. The round changed no product code, no timer, no cache and no request. Between test files, the left-over state is now smaller (probes A). |

## Assessment and limitations

- From this review, nothing blocks the change. ANALYSIS-001 to 006 and the assigned part of 007 can be closed.
- Left out: the faults of the smaller slices, and a repeat of the other faults of analysis 001. The list is in probes D.
- 198 of the 496 faults fail no test, old or current. This gap comes from the baseline. The change does not aim to raise coverage.
- The probes used one worker, but they ran for more than an hour beside QA. A run time that QA measured in that time can be too high.
- No unexpected write in the target. The orchestrator owns triage and ledger status.
