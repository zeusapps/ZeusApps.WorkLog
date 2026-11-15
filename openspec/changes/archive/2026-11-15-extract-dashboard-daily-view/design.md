# Design

The motivation is in [proposal.md](proposal.md). The shared decisions are in the [roadmap](../../../../docs/roadmaps/dashboard-modernization.md#shared-decisions), and all of them apply. This document covers only step 2.

## Decision record (2026-11-15)

These are the user's decisions from the explore discussion that preceded this change. They are settled, so don't reopen them during apply.

- **`TicketList` becomes a shared component in this step.** It is not passed in as a template input or duplicated, because steps 3 and 4 need the same component.
- **A `withFeedback` slice owns the copy toast, the manual-copy fallback and the notice.** This avoids every view growing a copy output that only passes the event to `App`. `App` keeps the reporting policy, that is, which message goes with which error, until step 5.
- **`withDaily` owns the format and links choice.** `DailyView` emits one `remember` output, and `App` keeps the save pipeline until `withPreferences` (step 5). An effect watching the two signals is rejected, because it would fire on restore and could add a save the baseline doesn't make.
- **ANALYSIS-025, 101 and 106 are in scope.** That covers fail-loud installers and the written-down `withLiveRefresh` contract.

## Context

Line references are valid at the baseline. Re-locate them by symbol name if they have moved.

- **Daily state on `App`** (`app.ts:177-185`):
  - `dailyData` and `dailyLoading`: signals;
  - `dailyFormat` and `dailyLinks`: signals, remembered;
  - `dailyDay`: a plain field taken from the URL and never remembered;
  - `dailyEpoch`: private.
- **Derived Daily values** (`app.ts:359-379`):
  - `dailyTodayView` reads `fullBoard()` and `boardOrder()`, which stay in `App` until step 4.
  - `dailyDigests`, `dailyPresentations` and `dailyBlockerGroups` build on it.
- **`loadDaily`** (`app.ts:1077-1115`) has its own epoch and an "is the scope still current" check, and it doesn't use `NewestLoads`. It handles three cases:
  - A 401 calls `report`.
  - A 400 with a selected day clears the day, sets `notice`, navigates to `/daily` with `replaceUrl`, and reloads.
  - In `finally`, `dailyLoading` is cleared only for the current epoch, and only when the scope is still current or `liveSync.dirty("daily-digest")` is false.
- **Live refresh.**
  - The `daily-digest` part is registered in `App` (`app.ts:493-496`), with `scope: view() === "daily" ? dailyScope() : null`.
  - `dailyScope` (`689`) reads the selected day, the selected repositories, the timezone, today's local date from `now()`, and the navigation epoch. All of these are in the store after step 1b, except `dailyDay`.
  - `refreshDaily` and `guardedDaily` (`692-704`) are called from `activateLiveScope`, the History/Ongoing/Daily reload at `1074`, and the day-change branch of the clock at `2547`.
- **Route handling** (`app.ts:1564-1571`) computes `changed` from the previous view and `dailyDay`, sets `dailyDay`, and loads at once only when there is no live connection (ANALYSIS-103).
- **Preferences.**
  - On restore, `app.ts:577-578` sets format and links.
  - `rememberDaily` (`1128`) writes `preferences.daily` and calls `remember()`, a debounced `persist()` guarded by `ready()`.
- **Copy feedback** (`app.ts:290-293` and `2366-2383`):
  - `copyText` tries the clipboard, and otherwise sets `manualCopy`.
  - `showToast` sets `copyToast` with a 3 s timer.
  - Three callers: `copyDaily`, `copyTicket` and `copyMarkdown`. The timer is cleared in `ngOnDestroy` (`518`).
- **Notice.** `notice` is one signal with 13 writers in `app.ts`, and `app.html:200` and `1393` write it from the template. Ten spec files read it.
- **Shared templates.**
  - `#ticketList` (`app.html:1423`) has 12 call sites across Ongoing, Daily, History, the reader and the detail panels. It uses `ticketUrl`, `ticketTitle`, `openExternal` and `copyTicket`.
  - `#dailyBullets` (`1399`) is used only by Daily.
- **Styles.** `.daily-panel` is also used by History ("Recorded work by day", `app.html:835`). The `daily-*` rules are in the global `styles.scss` (from about line 2534).
- **Installers.**
  - `LiveSyncService.attach` (`live-sync.ts:140`) overwrites silently.
  - `NewestLoads.configure` defaults to a reporter that does nothing.
  - `withClock.installArm` overwrites silently (ANALYSIS-025 and 106).

## Goals / Non-Goals

**Goals:**
- Daily state has a single owner, the store. `App` keeps only the board inputs and the save trigger.
- Copy and notice feedback can be called from any view without passing outputs up to `App`.
- A missing or repeated installer call fails at once.

**Non-Goals:**
- Moving the board, the board order, preferences persistence, or the reporting policy (`App.report`, the authorization messages). These go in steps 4 and 5.
- Routing Daily (step 6), or changing `loadDaily` onto `NewestLoads`. Its supersession rules differ and are frozen.
- Making every `LiveSyncService` field private. That is the rest of ANALYSIS-022, in step 5.

## Decisions

1. **The composition order is `withDisplay, withCatalog, withClock, withViewState, withFeedback, withActivity, withDaily`.**
   - `withFeedback` has no inputs.
   - `withDaily` declares as inputs: `selectedRepos` (catalog), `timezone` (display), `now` (clock), `view` and `navigationEpoch` (view state), and `notify` (feedback).
   - Alternative considered: putting `withFeedback` last. Rejected, because `withDaily` calls `notify`, and decision 1 of step 1b makes the composition order the dependency graph.

2. **The `withDaily` slice.**
   - **State:** `dailyData`, `dailyLoading`, `dailyDay`, `dailyFormat` and `dailyLinks`. The epoch stays a private closure variable in `withMethods`, as `withActivity` does it.
   - **Scope:** `dailyScope()` gives the same string as at baseline. *(Revised during apply: it is a plain method, not a `computed`. It reads `now()`, which no signal announces, so a cached value would go stale across a local-date change, and `loadDaily` compares the scope at start and in `finally`. See `evidence/change-notes.md`, deviation 1.)*
   - **Intents:**
     - `loadDaily()`: moved line for line. It injects `Router`, `NewestLoads` (for `report`) and `LiveSyncService` (for `dirty`). The 400 fallback runs in the same order as at baseline: clear the day, `notify(...)`, navigate with `replaceUrl`, then reload.
     - `dailyRouted(day, previous): boolean` sets the day and returns `changed`, computed from `previous`, the view before the route change. `App` keeps the decision to load immediately (decision 5).
     - `setDailyFormat(value)` and `setDailyLinks(value)` keep the same normalization as at baseline.
     - `restoreDaily(preferences)`.
   - **Live refresh:** the `daily-digest` part attaches through `withLiveRefresh` in the slice's `withHooks`, with scope `view() === "daily" ? dailyScope() : null` and run `loadDaily`. `refreshDaily` and the `guardedDaily` run become slice methods. `App`'s `refreshDaily`, `activateLiveScope` and clock callers call them.
   - Alternative considered: moving `loadDaily` onto `NewestLoads`. Rejected, because the scope-current check and the dirty check in `finally` are behavior the c06 suite pins.

3. **The `withFeedback` slice.**
   - **State:** `copyToast`, `manualCopy` and `notice`.
   - **Intents:**
     - `copy(text, title, done, multiline?)`: moved `copyText` plus `showToast`.
     - `dismissCopy()`, `notify(text)` and `clearNotice()`.
   - **Hooks:** the toast timer is a closure variable, cleared in `onDestroy`.
   - **What `App` keeps:** read aliases (`notice`, `copyToast`, `manualCopy`) for its shell template. Its 13 writes become `notify` or `clearNotice`, and the template's `notice.set('')` and `manualCopy.set(null)` become intent calls. `copyTicket` and `copyMarkdown` keep their wording and call `store.copy`.
   - Alternative considered: a plain `CopyService`. Rejected by shared decision 3: state lives in `AppStore`.

4. **The `DailyView` component** (`views/daily-view.{ts,html,scss}`), inside the existing `view()` switch.
   - Inputs: `board` and `boardOrder`. Output: `remember`. `board` is `null` until the Ongoing rows for the selection have loaded (`App` binds `ongoingReady() ? fullBoard() : null`), and the view also waits for the activity, which keeps the baseline gate (deviation 2).
   - Computes `todayView`, `digests`, `presentations` and `blockerGroups` with the same functions from `daily.ts`. These are derived values, so recreating them on a view switch is allowed by shared decision 7.
   - **Copy for daily:** builds the text as `copyDaily` does and calls `store.copy`.
   - **Previous/next day:** `stepDaily` navigates through `Router`.
   - Format and links call the intents, then emit `remember`. `App.rememberDaily()` reads the store and keeps the existing `preferences.daily` write and `remember()` call.
   - `#dailyBullets` moves into the view's template.
   - Pure lookups (`statusLabel`, `repositoryLabel`, `formatTime`, `dayLabel`, `humanize`, `noBlockers`, `noSummary`) come from the store or from module imports. *(Revised after review, user decision 2026-11-15, ANALYSIS-202 option a: views expose the store as `protected readonly store` and templates call its lookups directly, as roadmap shared decision 7 says. The one-line delegates in `DailyView` and `ArchiveView` are removed.)*

5. **Route handling and the connection read.**
   - `LiveSyncService` gains `get connected(): boolean`, defined exactly as `liveConnection !== undefined`.
   - `routeChanged` calls `store.dailyRouted(wanted, previous)` and, as before, loads immediately only when `changed && dataLoaded && !liveSync.connected`.
   - Folding this into `refresh` is rejected: a day change while connected must not queue a refresh earlier than at baseline (ANALYSIS-103).

6. **The `TicketList` component** (`components/ticket-list.{ts,html}`).
   - Inputs: `tickets` and `extracted`. The markup is the same as `#ticketList`.
   - `ticketUrl` and `ticketTitle` are imported from `links.ts`. The `openExternal` behavior (prevent default, then `window.open` with `noopener,noreferrer`) comes from one shared function. *(Revised after review, ANALYSIS-204: it lives in `external-link.ts`, used by `TicketList` and `App`.)*
   - Copy ID calls `store.copy(id, "Copy this ticket ID", "Ticket ID copied.")`.
   - It replaces all 12 call sites. The ticket styles stay global, because the markup and class names are unchanged.

7. **Fail-loud installers.**
   - `LiveSyncService.attach` throws if a host is already attached.
   - `NewestLoads.configure` throws on a second call, and `report` throws "NewestLoads is not configured" before configuration.
   - `installArm` throws on a second call. `arm()` before installation stays a no-op, because `app-store.spec.ts` relies on it.
   - Before writing these, check how `TestBed` handles root instances between specs: each `App` gets a fresh root injector, so a second call within one injector is the only case that throws.

8. **The `withLiveRefresh` contract** (ANALYSIS-101) goes in its JSDoc and in one bullet of roadmap shared decision 3:
   - It is valid only in slices composed into `AppStore`.
   - Parts and scopes run against the injected instance through `APP_STORE_SELF`, so that spies reach them. *(Extended after review, ANALYSIS-201: a slice method that needs the instance uses the single `injectStoreSelf` helper in `app-store.ts`; nothing else resolves the token.)*
   - Modules in the `app-store` import cycle keep cross-references inside function bodies, and keep feature factories as function declarations.

9. **The test helper `registerShellParts()`** goes in `state/app-store.testing.ts`. It registers no-op parts for exactly the slots `App` still owns after this change. Slice specs call it instead of listing the slots by hand (ANALYSIS-102).

10. **Styles.** Rules used only by Daily's markup move to `views/daily-view.scss`. Rules for selectors that History or another view also uses (`.daily-panel` and whatever a grep of `app.html` shows) stay global. Under emulated encapsulation the moved rules must still match: the Daily markup lives in `DailyView`'s own template.

## Risks / Trade-offs

- **[Risk]** A different `finally` path in `loadDaily` leaves the Daily loading state stuck, or clears it early during a live reconcile. → **Mitigation:** the method is moved line for line. `app.daily.spec.ts` and `c06-realtime.spec.ts` run unchanged, and c06 on a repeat run.
- **[Risk]** The 400 fallback's order changes, for example the notice shows after navigation, or the reload happens twice. → **Mitigation:** keep the baseline order. The existing day-fallback spec runs with retargeting-only edits.
- **[Risk]** Emulated encapsulation stops a moved style from matching, or a style that is still needed globally gets moved. → **Mitigation:** move a rule only after a grep shows the selector only in the Daily markup. `e2e/dashboard.spec.ts` runs unchanged. QA compares the Daily view visually against the baseline.
- **[Risk]** `TicketList` adds a host element, which changes inline layout at some of the 12 call sites. → **Mitigation:** give the component `display: contents` on its host, so the existing `.ticket-links` flow is unchanged. QA checks the call sites in a browser.
- **[Risk]** The fail-loud rules break specs that load without configuring. → **Mitigation:** that's the purpose of the rules. Fix these specs through the test helper, and record each retargeted spec in the change notes.
- **[Trade-off]** Daily's derived values live in `DailyView`, not in the store, until the board moves in step 4. This is accepted under shared decision 6. Step 4 can lift them into selectors.
- **[Trade-off]** `App` still owns the reporting policy and the save pipeline, so the `remember` output and the `notify` calls in `App` remain until step 5.

## Migration Plan

Deploy as a normal dashboard build. There is no data, API or preference migration. Rollback is reverting the change's commits.

Roadmap updates in this change:
- The step 2 row links this change and is set to done when the change completes.
- "Carried into step 2" is replaced by what is carried into step 3: the `App` aliases and hooks still left, Daily's derived values waiting for the board, and the remaining ANALYSIS-022 items for step 5.
- Shared decision 3 gains the `withLiveRefresh` contract bullet.
