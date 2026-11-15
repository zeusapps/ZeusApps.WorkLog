# Proposal

**Roadmap step 2** of [dashboard modernization](../../../../docs/roadmaps/dashboard-modernization.md). It builds on step 1b, which introduced the root `AppStore`. The goal, target state and shared decisions live in the roadmap and are not repeated here. The roadmap section "Carried into step 2" lists the items this change picks up.

## Why

The Daily view is still entirely in `App`:
- its state, including the selected day as a plain field;
- its digest load and live refresh;
- its derived lines and blockers;
- its copy and preference actions;
- about 120 lines of `app.html`.

Daily is the smallest remaining view. Its data depends only on state that has already moved to the store, apart from the board, which stays in `App` until step 4. That makes it the right first view to move onto the store pattern.

Moving it brings out two shell dependencies that every later view also has:
- The ticket-list template is shared by every view.
- Copy feedback and notices live on `App`.

Giving both an owner now means steps 3 to 5 don't have to pass outputs through every view. This is also the first slice to register a refresh part that `App` used to own, so the silent installer defaults the step 1b review deferred (ANALYSIS-025, 101 and 106) become easy to get wrong. This step fixes them.

## What Changes

- **Add a `withDaily` slice.** It holds the digest data, the loading flag, the selected day, and the remembered copy format and links choice. Its intents:
  - `loadDaily`, moved with its own epoch, scope check and dirty check;
  - `dailyRouted(day)`;
  - `setDailyFormat` and `setDailyLinks`;
  - `restoreDaily(preferences)`.

  The `daily-digest` refresh part, its scope and the guarded run attach through `withLiveRefresh`.
- **Add a `withFeedback` slice.** It holds the copy toast, the manual-copy fallback and the notice, with the intents `copy`, `dismissCopy`, `notify` and `clearNotice`. `App`'s notice writes and copy calls go through it, while `App` still decides which message to show for which error.
- **Add a `DailyView` child component.**
  - Inputs: the board and the board order.
  - Output: `remember`.
  - It computes today's lines, line presentations and blockers itself, and holds the moved Daily template and its bullets template.
- **Add a shared `TicketList` component.** It replaces the `#ticketList` template at every call site (Daily and the views still in `App`), and copies through `withFeedback`.
- **Add a read-only `connected` read on `LiveSyncService`.** `App`'s route handling uses it in place of `liveConnection` (ANALYSIS-103).
- **Make the installers fail loudly** (ANALYSIS-025 and 106):
  - attaching a second `LiveSyncService` host throws;
  - a second `NewestLoads.configure` or `installArm` throws;
  - reporting through an unconfigured `NewestLoads` throws.

  The contract of `withLiveRefresh` and `APP_STORE_SELF` is written down (ANALYSIS-101).
- **Add a test helper** that registers no-op parts for the refresh slots `App` still owns (ANALYSIS-102).
- **Move the Daily-only styles** to `daily-view.scss`. Selectors also used by History, such as `.daily-panel`, stay global.
- **Update the roadmap:** the step 2 row, and what is carried into later steps.
- **No user-visible behavior change.** URLs, preferences, live updates, keyboard behavior and APIs stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a pure refactor, so the change sets `skip_specs: true`, following the roadmap's shared decision 1.

## Impact

- **Code:**
  - `dashboard/src/state/` gets `with-daily.ts` and `with-feedback.ts`, and `app-store.ts` composes them.
  - `live-sync.ts` gains `connected` and the attach check; `newest-loads.ts` and `with-clock.ts` gain the fail-loud rules.
  - New `dashboard/src/views/daily-view.{ts,html,scss}` and a shared `TicketList` component.
  - `app.ts`, `app.html` and `styles.scss` shrink.
- **Dependencies:** none added.
- **Tests:**
  - The Daily, copy and notice specs are retargeted to the new owners through the test helper. These are retargeting-only edits, under shared decision 8.
  - The new fail-loud rules get their own specs.
  - The Playwright suites must pass unchanged.
- **No changes to:** server APIs, MCP tools, packaging or the install flow.
- **Roadmap:** `docs/roadmaps/dashboard-modernization.md` is updated as listed above, and step 2 is set to done when the change completes.
