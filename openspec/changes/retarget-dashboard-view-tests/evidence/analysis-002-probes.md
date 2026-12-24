# Evidence for analysis 002

The method is the one of [analysis 001](analysis-001-probes.md): a copy of `dashboard/src` under the ignored `dashboard/artifacts/` folder, the 11 old root test files beside the current tests, and 1713 switchable faults. The product code did not change, so the fault places are the same. With no fault on, all 800 tests passed (563 current, 237 old). The probes used one worker at a time.

## A. File order (ANALYSIS-001)

| Run, one worker, `isolate: false` | Result |
|---|---|
| `with-time-refresh`, then `reader-overlay.reviews` | 24 passed (before the fix: 4 failed) |
| `with-time-refresh`, then `reader-overlay.focus` | 13 passed (before: 1 failed) |
| `with-time-refresh`, then `dashboard-coordinator` | 23 passed (before: 2 failed) |
| `with-time-refresh`, then `live-connection` | 19 passed (before: 1 failed) |
| All 49 files, `with-time-refresh` first | 563 passed |
| All 49 files, `with-session` first, the other files in 3 different mixed orders | 563 passed, 3 times |
| All 49 files in a mixed order, and the tests mixed inside each file | 563 passed |

State left at the end of a file, from the run of all files:

- `state/with-session.spec.ts`: `fetch`. `state/with-feedback.spec.ts`: `clipboard`. This change did not touch these two files.
- `components/dashboard-shell.startup.spec.ts`: the address path `/ongoing`, as at the baseline.
- No file leaves fake timers, `document.hidden`, `scrollIntoView` or `caretRangeFromPoint` behind.

## B. Faults that no test caught in analysis 001

| Fault | Tests that fail now |
|---|---|
| Board filter emits `rememberBoard` | `views/ongoing-view.spec.ts` "filters every column, ..." |
| `state/with-history.ts:212` answers `true` | `state/with-history.spec.ts` "rejects an invalid timezone inline ..." |
| `state/with-history.ts:220` answers `true` | `state/with-history.spec.ts` "keeps the previous zone, ..." |
| `state/with-history.ts:217` answers `true` | `dashboard-coordinator.spec.ts` "does not treat a 400 with another message as a rejected zone" |
| `components/dashboard-shell.ts:141`, `:153` no refresh | `components/dashboard-shell.spec.ts` "does not write dates when History loads ..." |
| `components/dashboard-shell.ts:81` no `document.hidden` | `components/dashboard-shell.live-status.spec.ts` "reevaluates a long-hidden Ongoing view ..." |
| `components/dashboard-shell.ts:138`, `:139` no scope change | 2 tests in `components/dashboard-shell.live-status.spec.ts` |
| `components/reader-overlay.ts:176` no `markRead` | 3 tests in `components/reader-overlay.reviews.spec.ts` |
| `components/reader-overlay.ts:177` no `markChangeRead` | 5 tests in `components/reader-overlay.reviews.spec.ts` |
| `components/reader-overlay.ts:179`, `:199` no delete, no delete request | 1 test in `components/reader-overlay.reviews.spec.ts` |

The number of failing tests for the last group is the same as at the baseline.

Fault places that only the old tests reach: 5 (16 before). Analysis 001 showed that no old test in `app.reliability` and `app.reviews` fails for these 5: `reader-overlay.ts:30`, `:378`, `:445`, `with-history.ts:42`, `with-reader.ts:295`.

## C. Restored tests against the baseline

The bodies of the 13 restored tests (10 reader, 3 shell) were compared line by line with the baseline. Only the setup line and the way to reach the store differ. All checks are there. The two superseded-load tests no longer call `fixture.destroy()` at their end; the `afterEach` resets `TestBed`, which destroys the component.

## D. Faults in the reader, live-sync, review and time-refresh slices

To make this cheap, one process repeated each test with one fault after the other. Doubtful results were checked again with one process per fault and normal time limits.

| Result | Faults |
|---|---|
| Reached by old and current tests, and run | 496 |
| A current test fails | 296 |
| No current and no old test fails (without the test named below) | 198 |
| The fault makes an endless loop, so there is no usable result | 2 |
| Only an old test fails | 0 |

- Ten faults looked at first like a loss or like a time-out only. Alone, each gave the same result with the old and the current tests.
- The test "keeps the most recent 100 reading positions ..." was left out of the repeated runs, because it needs more than their short time limit. It was in the single checks.

Left out: the smaller slices (`with-ongoing-data`, `with-search`, `with-session`, `with-activity`, `with-view-state`, `with-detail`, `with-catalog`, `with-live-refresh`), and a repeat of the other faults of analysis 001 part C.

## E. Target

`npm test --prefix dashboard`: 563 passed in 49 files, 46.6 s, while the machine was busy with a probe. The type check of the test project gives no error.
