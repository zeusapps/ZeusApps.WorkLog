# Design

## Context

See `proposal.md` for the motivation. State on the base commit:

- Root-level files that mount `App` or the shell through the whole application: `app.spec.ts`, `app.archive`, `app.board`, `app.daily`, `app.detail-drawer`, `app.history`, `app.links`, `app.live-status`, `app.reader-position`, `app.reliability` (74 tests, 2,344 lines), `app.reviews`.
- Owners that exist: views `archive-view`, `daily-view`, `history-view`, `ongoing-view`; components `dashboard-shell`, `detail-drawer`, `reader-overlay`, `ticket-list`; `dashboard-coordinator`; the store slices under `state/`, each with a test file already; pure modules (`board`, `daily`, `reviews`, `links`, ...) with test files already.
- Helpers: `state/app-store.testing.ts` (seeding the store), `app-live-test-helpers.ts` (live revisions), `app-window.testing.ts`.
- The unit tests run with `npm test --prefix dashboard` (Vitest through `ng test`); `tsconfig.spec.json` includes `src/**/*.spec.ts`, so a test file may sit in any folder.

## Goals / Non-Goals

**Goals:**

- A test file's name says what it mounts.
- The same behavior stays covered, and no assertion is weakened.
- A shorter test run, by removing work that is done twice.

**Non-Goals:**

- Changing product behavior, markup or styles.
- Changing the browser suites in `dashboard/e2e` or the .NET tests.
- Raising coverage. A gap that the inventory finds goes on a list; it is not filled here.

## Decisions

1. **An inventory comes first and is the contract for every later group.** The developer writes `inventory.md` in the change folder: one row per root-level test with its file, its name, the owner it moves to, the target file, and what it mounts there. The same file holds the duplicate list (each group of tests that check the same behavior, the one that stays, why the others add nothing) and the baseline (number of tests, wall time of three runs of the unit tests, the slowest files). Later groups update the rows as tests move. The alternative, deciding file by file while moving, gives no way to check that nothing was lost.

2. **Where a test goes.** A test goes to the narrowest owner that holds the behavior it asserts:
   - state and data rules: the slice's test file;
   - what a view or component renders or emits: `<owner>.spec.ts` next to the owner, mounting that view or component with a seeded store;
   - behavior that needs the shell, routing, startup or several parts together: `components/dashboard-shell.spec.ts` or `dashboard-coordinator.spec.ts`.
   When an owner's file would grow beyond about 600 lines, it is split by topic as `<owner>.<topic>.spec.ts`, for example `dashboard-shell.live-status.spec.ts`. The owner is always the first part of the name.

3. **Mounting.** A moved test mounts the narrowest part that can show the behavior. A test that needs the whole application to show its behavior may still mount `App`, in the shell's or the coordinator's test file. Data setup may be rewritten in a simpler way; the assertions stay. An assertion may change its form only when the narrower mount makes the old form impossible (for example a selector that belonged to the shell), and the inventory row says so.

4. **Removing a test.** Only through the duplicate list, and only when the list names the test that still covers the behavior, with the assertion that proves it. A test that covers the same behavior at a second level on purpose (a slice rule and its rendering) is not a duplicate. When in doubt, the test stays.

5. **Product files.** No edit, with one exception: a member or export that exists only for tests and that no test uses after the move is removed. A test that cannot move without another product change stays, is renamed so that its file says what it mounts, and goes on the "could not move" list in the inventory.

6. **Proof that moved tests still test.** Per group, a mutation spot check: for at least three moved tests from different target files, the developer breaks the behavior in the product code on purpose, sees the moved test fail, and restores the code. The broken line and the failing test go into the handoff. The product code is the same before and after, which `git diff` over the product files shows.

7. **Counts.** After each group: tests before the group, moved, merged, removed, tests after. The numbers must add up against the inventory.

## Risks / Trade-offs

- [A narrower mount stops exercising glue code, and coverage is lost unnoticed] → the cross-part tests stay as shell or coordinator tests; the mutation spot check; QA compares the inventory with the result and picks its own tests to break.
- [A removed "duplicate" covered a case that the remaining test does not] → the duplicate list names the proving assertion; the code analyzer reviews the list; in doubt the test stays.
- [Timing-dependent tests become unsteady when their setup changes] → each group runs the unit tests three times; a test that fails now and then is a finding of the group.
- [The run gets shorter by less than hoped] → the result is reported as measured; no target number is set.
