# Evidence for analysis 001

All probes ran on a copy of `dashboard/src` under the ignored `dashboard/artifacts/` folder. The target files did not change. No window, browser or dashboard was used.

## Method

- The copy held the 49 current test files (563 tests) and the 11 root test files of the baseline `81086ac` (237 tests). The project's builder built it once. Vitest 4.1.12 then ran the built files with the builder's settings (`isolate: false`, jsdom).
- The copy held 1713 small faults (dropped statement, forced condition, changed return value). One environment variable turned on one fault for a run. Each test also recorded which fault places it reached.
- With no fault on, all 800 tests passed.

## A. Leak between test files (ANALYSIS-001)

One worker, two files, fixed order. The first file is `state/with-time-refresh.spec.ts`.

| Second file | Now | With one `afterEach` at file level in the first file |
|---|---|---|
| `components/reader-overlay.reviews.spec.ts` | 4 failed | all passed |
| `components/reader-overlay.focus.spec.ts` | 1 failed | all passed |
| `dashboard-coordinator.spec.ts` | 2 failed | all passed |
| `live-connection.spec.ts` (not part of the change) | 1 failed | all passed |

- Each failure is "Test timed out in 5000ms". The tests wait for a real `setTimeout`, but the fake timers of the first file are still on.
- In the reverse order, `reader-overlay.reviews` passed.
- The same 4 failures of `reader-overlay.reviews` came up once without a forced order, in a parallel run of all files (1 of 4 such runs without a fault).
- State left behind at the end of a file: `state/with-time-refresh.spec.ts` leaves fake timers, `fetch` and `document.hidden`; `state/with-reader.spec.ts` leaves `fetch` and `document.hidden`; `state/with-session.spec.ts` leaves `fetch`. No baseline root file left fake timers.

## B. Fault places that only the old tests reach

16 of 1713. The old tests failed for these:

| Place | Old tests that failed |
|---|---|
| `components/dashboard-shell.ts:81` `document.hidden` | `app.reliability.spec.ts:2249` |
| `components/dashboard-shell.ts:138-139` `selectAll` and `scopeChanged` | `app.reliability.spec.ts:716`, `:736` |
| `components/reader-overlay.ts:176` `markRead` | 3 tests, for example `app.reviews.spec.ts:180`, `:262` |
| `components/reader-overlay.ts:177` `markChangeRead` | 5 tests, for example `app.reviews.spec.ts:275` |
| `components/reader-overlay.ts:179`, `:199` `deleteReview`, `requestDeleteReview` | `app.reviews.spec.ts:216` |

The old tests reached the other places too, but did not fail for them: `dashboard-shell.ts:138` (first statement) and `:139` (menu close), `reader-overlay.ts:30`, `:200`, `:378`, `:445`, `:476`, `state/with-history.ts:42`, `state/with-reader.ts:295`. These are no loss.

## C. Faults that old tests catch and new tests do not

615 of the 1231 faults that both sets reach were run: shell, coordinator, reader overlay, drawer, views, templates, and the History, Daily, preferences and time-refresh slices. New tests caught 399. Neither set caught 212. The old set alone caught 4:

| Fault | Old test that failed |
|---|---|
| `components/dashboard-shell.ts:141` `refreshData` does nothing | `app.reliability.spec.ts:1047` (timezone) |
| `components/dashboard-shell.ts:153` `acceptedHistoryTimezone` does not refresh | `app.reliability.spec.ts:1047` (timezone) |
| `state/with-history.ts:212` answers `true` for a zone the browser does not know | `app.reliability.spec.ts:404` |
| `state/with-history.ts:220` answers `true` for a zone the server rejects | `app.reliability.spec.ts:419` |

Not run: the 616 shared faults in `with-reader`, `live-sync`, `with-review-state`, `with-ongoing-data`, `with-search`, `with-session` and the smaller slices. For these only the reach (part B) was compared.

## D. Board filter (ANALYSIS-002)

Fault: `setFilter` and `clearFilter` of the Ongoing view also emit `rememberBoard`. Result over all 800 tests: only the old test `app.board.spec.ts:372` failed. No new test failed.

## E. Trials of the proposed fixes, on the copy

| Fix | Without fault | With the fault |
|---|---|---|
| ANALYSIS-002: check that `rememberBoard` did not emit | 22 passed | the test fails |
| ANALYSIS-003: check that the shell refreshes once after the timezone is accepted | 40 passed | the test fails for both faults |
| ANALYSIS-004: check that the answer is `false` | 40 passed | each test fails for its fault |

## F. Diff time limit (ANALYSIS-008)

- One of 3 parallel runs of the new tests failed in `state/with-reader.spec.ts` "highlights what an agent changed after the last read, and Mark as read clears it": `[]` instead of `["4", "8"]`.
- With a diff that always ends as "time over", the same test fails with the same message. The baseline test fails in the same way.
- The diff takes at most 6.4 ms in a quiet run. The limit is 50 ms of wall-clock time.
