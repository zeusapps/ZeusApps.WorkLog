# Tasks

## 1. Inventory and baseline

- [x] 1.1 Write `inventory.md` in the change folder: one row per test of `app.spec.ts` and the ten `app.*.spec.ts` files (file, test name, owner, target file, what it mounts there). Verify the number of rows equals the number of tests that the test runner reports for these files.
- [x] 1.2 Add the duplicate list to `inventory.md` over all dashboard unit tests: each group of tests that check the same behavior, the test that stays, and the assertion that proves it covers the others. Verify each listed test exists under the given name.
- [x] 1.3 Record the baseline in `inventory.md`: the total number of unit tests, the wall time of three runs of `npm test --prefix dashboard`, and the ten slowest files. Verify the three runs pass.

## 2. Helpers and the small files

- [x] 2.1 Add helpers for mounting one view or component with a seeded store to the test helpers; verify by the moved tests of 2.2 using them.
- [x] 2.2 Move the tests of `app.detail-drawer`, `app.reader-position`, `app.history`, `app.archive`, `app.links` and `app.spec.ts` to their owners per the inventory and delete the emptied files. Verify: the unit tests pass three times, the counts add up against the inventory, and the mutation spot check of design decision 6 is recorded.

## 3. Daily, board and reviews

- [x] 3.1 Move the tests of `app.daily`, `app.board` and `app.reviews` to their views and slices per the inventory, apply the duplicate list for these areas, and delete the emptied files. Verify: the unit tests pass three times, the counts add up, and the mutation spot check is recorded.

## 4. Live status

- [x] 4.1 Move the tests of `app.live-status` to the shell and live sync per the inventory, apply the duplicate list for this area, and delete the emptied file. Verify: the unit tests pass three times, the counts add up, and the mutation spot check is recorded.

## 5. Reliability

- [x] 5.1 Split `app.reliability.spec.ts` by owner per the inventory, apply the duplicate list for these tests, and delete the file. Verify: the unit tests pass three times, the counts add up, and the mutation spot check is recorded.

## 6. Cleanup and documents

- [x] 6.1 Apply the rest of the duplicate list (slice and helper tests) and remove test-only members of product files that no test uses any more. Verify: no `app.spec.ts` or `app.*.spec.ts` remains except files on the "could not move" list, `git diff` of the product files shows only removed test-only members, and the unit tests and the production build pass.
- [x] 6.2 Complete `inventory.md`: final place of every test, the removed tests with the test that covers each, the "could not move" list, and the wall time of three runs after the change next to the baseline. Verify the numbers add up from the baseline to the final count.
- [x] 6.3 Update `docs/architecture.md` and `docs/dashboard-validation.md` where they say where the dashboard tests live. Verify each named file exists.

## 7. Final validation

- [ ] 7.1 Run the full validation on the final tree: restore, Release build with no warnings, `dotnet test`, the dashboard unit tests, and both browser suites once. Verify all pass and the browser suites are unchanged in `git diff`.
