# Tasks

## Start here

This change can be started from a fresh context. Everything needed is in this folder plus the paths below.

- **Read in order:**
  1. [proposal.md](proposal.md)
  2. [design.md](design.md), including its decision record
  3. this file
  4. the roadmap's [shared decisions](../../../docs/roadmaps/dashboard-modernization.md#shared-decisions) and its section "Carried into step 2"
  5. the deferred findings ANALYSIS-101 to 106 in [step 1b's analysis](../archive/2026-11-15-introduce-dashboard-app-store/reports/analysis-001.md)
  6. the step 1b pattern to copy: `dashboard/src/state/with-activity.ts`, `with-live-refresh.ts`, `app-store.testing.ts` and `views/archive-view.ts`
- **Baseline:** local `main` after step 1b was archived (`11f87d3` or later). It is ahead of `origin/main` and not pushed, by the user's choice. Do not push. Create a change branch from `main` before the first checkpoint commit.
- **Line references** in the design are valid at the baseline. Re-locate them by symbol name if they have moved.
- **Commands:** see "Validation" in `.agents/roles/project-facts.md`.
  - Unit tests and the build run in `dashboard/` (`npm test`, `npm run build`).
  - Browser acceptance is `npm run test:e2e --prefix dashboard` against the Release build. It runs both suites, `e2e/dashboard.spec.ts` and `e2e/c06-realtime.spec.ts`.
- **Review plan:** the user's choice for steps 1 and 1b skips intermediate reviews. Implement every task group, then run one final review by both QA and code analysis, and allow checkpoint commits on the change branch. Confirm this with the user at the start of apply. If they want the workflow default, review each task group at milestone depth.
- **Out of scope:** ORCH-005, ANALYSIS-031/033-036 and QA-001-004 from earlier changes, and the rest of ANALYSIS-022 (step 5). Do not reopen them.

## 1. Baseline

- [x] 1.1 Record the baseline before any edit: in `dashboard/`, run `npm test`, `npm run build` (keep the bundle sizes) and `npm run test:e2e --prefix dashboard` against the Release build. Also take screenshots of the Daily view and of one Ongoing card with tickets, for the visual comparison in 4.1. Verify by saving the results, sizes and screenshots under the change's evidence paths.

## 2. Shell feedback and installers

- [x] 2.1 Add `state/with-feedback.ts` and compose it into `AppStore` (design decisions 1 and 3). Move `copyText` and `showToast` into `copy`, and the toast timer with its teardown. Give `App` read aliases. Make its 13 `notice` writes, the template's `notice.set('')` and `manualCopy.set(null)`, and the `copyTicket`/`copyMarkdown`/`copyDaily` calls go through the intents. Verify with a `with-feedback.spec.ts` (clipboard success, the manual fallback, toast expiry, teardown), and that `npm test` passes with retargeting-only spec edits.
- [x] 2.2 Fail-loud installers and the contract (design decisions 7 and 8):
  - a second `LiveSyncService.attach` throws;
  - a second `NewestLoads.configure` throws, and so does `report` before configuration;
  - a second `installArm` throws, while `arm()` before installation stays a no-op;
  - write the `withLiveRefresh` / `APP_STORE_SELF` contract in its JSDoc.

  Verify with one spec per rule, and that every other spec passes. List each spec that needed a configure fix in the change notes.
- [x] 2.3 Add `registerShellParts()` to `state/app-store.testing.ts` (design decision 9) and switch `with-activity.spec.ts` to it with its assertions unchanged.

## 3. Daily state and views

- [x] 3.1 Add `get connected()` to `LiveSyncService` and use it in `routeChanged` (design decision 5). Verify that a grep finds no `liveSync.liveConnection` in `routeChanged`, and that `app.daily.spec.ts` passes unchanged.
- [x] 3.2 Add `state/with-daily.ts` and compose it after `withActivity` (design decisions 1 and 2):
  - the state, and the `dailyScope` computed;
  - `loadDaily` moved line for line;
  - `dailyRouted`, `setDailyFormat`, `setDailyLinks` and `restoreDaily`;
  - the `daily-digest` part through `withLiveRefresh`, and the `refreshDaily` / guarded run.

  Remove the Daily state, `dailyScope`, `loadDaily` and the `daily-digest` registration from `App`, and point `App`'s callers and the preference restore at the slice. Verify with a `with-daily.spec.ts` covering:
  - the scope string being byte-identical to baseline;
  - the epoch supersession;
  - the 400 fallback order;
  - the `finally` clearing rule.

  Also verify that `live-sync.spec.ts` still asserts the same queue and part order.
- [x] 3.3 Add the shared `TicketList` component (design decision 6) and replace all 12 `#ticketList` call sites, then delete the template. Verify that a grep finds no `ticketList` template outlet left in `app.html`, and that `npm test` passes.
- [x] 3.4 Add `views/daily-view.{ts,html,scss}` (design decisions 4 and 10).
  - Move the Daily markup and `#dailyBullets`.
  - Compute the derived values in the component.
  - Wire `[board]`, `[boardOrder]` and `(remember)` in `app.html`.
  - Move the Daily-only rules to `daily-view.scss`, keeping shared selectors global.
  - Remove `App`'s Daily selectors, `stepDaily`, `copyDaily`, `dailyTitle`, `dailyParts` and the Daily aliases no longer read by `App`'s template.

  Verify that `app.daily.spec.ts` passes with retargeting-only edits, and that a grep of `app.html` finds no `daily*()` call left outside `<daily-view>`.

## 4. Acceptance and roadmap

- [x] 4.1 Run `npm test`, `npm run build` (within the existing budgets, with the size difference against 1.1 recorded) and both Playwright suites unchanged. Verify that all pass, that `c06-realtime.spec.ts` also passes on a repeat run, and that screenshots of the Daily view and an Ongoing card with tickets match the 1.1 screenshots.
- [x] 4.2 Update `docs/roadmaps/dashboard-modernization.md`:
  - set the step 2 row to link this change;
  - add the `withLiveRefresh` contract bullet to shared decision 3;
  - replace "Carried into step 2" with what is carried into step 3: the `App` aliases and hooks still left, Daily's derived values waiting for the board in step 4, and the rest of ANALYSIS-022 for step 5.

  List in the change notes the aliases and hooks still on `App`. Verify that the final QA and code-analysis review accepts the change, and that step 2 is marked done.
