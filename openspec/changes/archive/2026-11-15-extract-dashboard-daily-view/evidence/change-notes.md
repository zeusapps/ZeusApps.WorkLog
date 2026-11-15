# Change notes: extract-dashboard-daily-view

## Deviations from the design

1. **`dailyScope` is a method, not a `computed`** (decision 2). The baseline was a plain method that reads the time source and the epoch as they are, and `loadDaily` compares it at start and in `finally`. A `computed` would cache across a clock change that no signal announces, so the scope string and its timing would differ from baseline. The string is byte-identical (`with-daily.spec.ts`).
2. **`DailyView`'s `board` input is `Board | null`** (decision 4). The baseline Today view also required `ongoingReady()`, which belongs to `App`. `App` binds `[board]="ongoingReady() ? fullBoard() : null"`, so the "Reading today's work" state and the disabled Copy button behave as before.
3. **`dailyRouted(day, previous)`** takes the previous view (decision 2 and 5 describe it both ways); it returns `changed` and `App` keeps the decision to load.
4. **`todayView` reads the timezone untracked**, as the plain `App.timezone` field did, so a zone change does not recompute Today before the reload.
5. **The 400 fallback and the recursive reload call `loadDaily` through the injected instance**, so a spy on the instance reaches the reload as it reached `this.loadDaily()` at baseline. After the review (ANALYSIS-201) the lookup is one exported helper, `injectStoreSelf<T>()` in `state/app-store.ts`, used by `withLiveRefresh` and `withDaily`; the store-self token is no longer exported and nothing else resolves it. The contract is in the `withLiveRefresh` JSDoc and the roadmap.
6. **One `openExternal`** (ANALYSIS-204, after the review): the function is exported from the new `src/external-link.ts` and used by `TicketList` and `App` (for the repository and branch links that remain in `App`). `links.ts` stays pure builders. `followLink` in `App` keeps its own `window.open` (a markdown link, no event to cancel).
7. **Selectors `.row-head > .ticket-links`, `.work-item > .ticket-links`, `.insight-item > .ticket-links`** are now `... > ticket-list > .ticket-links`: the host element sits between them. `display: contents` keeps the flow; the screenshots match.
8. **Toast timer teardown** uses `DestroyRef.onDestroy` inside the slice, not a `withHooks` `onDestroy`, because the timer is a closure variable of `withMethods`.

## Review follow-ups (DEV-2)

- **Lookup rule (ANALYSIS-202a, user decision):** `DailyView` and `ArchiveView` expose `protected readonly store`, and their templates call `store.statusLabel`, `store.repositoryLabel`, `store.formatTime`, `store.formatDate` and `store.sourceShort` directly (`repositoryLabel.bind(this)` became `store.repositoryLabel.bind(store)`). The 3 delegates of `DailyView` and the 4 of `ArchiveView` are removed; the rendered DOM is unchanged. The `board` input JSDoc now says it is null until the Ongoing rows have loaded and that the view also waits for the activity.
- **Roadmap:** the step 4 timer sentence is restored; the contract bullet is re-indented under shared decision 3 and carries the helper rule; shared decision 3 records that a refresh scope reading `now()` stays a plain method; shared decision 9 records that rules for a shared component's internal markup stay global (ANALYSIS-203); "Carried into step 3" restores the two runs of `daily-digest` (QA-201) and the reader's second copy pipeline (ANALYSIS-204). The step 2 row stays "implemented, final review pending".

## TestBed and root instances (decision 7)

`TestBed.resetTestingModule()` destroys the module injector, so each spec gets fresh root instances of `LiveSyncService`, `NewestLoads` and `AppStore`; only a second call within one injector throws. No existing spec needed a configure fix: after adding the throws, `npm test` passed without changes (the specs configure once per test). Each rule has its own spec (`live-sync.spec.ts`, `newest-loads.spec.ts`, `app-store.spec.ts`). `arm()` before `installArm` stays a no-op.

## Retargeted specs (shared decision 8)

Retargeting only, no assertion changed in substance:

- `app.daily.spec.ts`: `app.loadDaily()` to `store.loadDaily()`; `app.dailyDay = x` to `seed({ dailyDay: x })`; `app.dailyDay` reads to `store.dailyDay()`; `dailyTodayView()` to the `DailyView` instance (`dailyView(fixture).todayView()`); `copyDaily`, `stepDaily`, `setDailyFormat/Links` to the `DailyView` or the store intents. Where the board input has to propagate, a `fixture.detectChanges()` was added before the read or the copy (the input is bound by change detection now).
- `app.reliability.spec.ts`: `app.dailyData()`, `dailyLoading()`, `dailyDay`, `refreshDaily()` to the store and `seed`.
- `app.links.spec.ts`: `app.copyTicket(...)` to a click on the `TicketList` Copy ID button (the second ticket of the fixture is `UNK-7`, so the manual-copy text asserts `UNK-7`).
- `app.live-status.spec.ts`: the `loadDaily` spy is installed on the store.
- `with-activity.spec.ts`: the by-hand slot list is `registerShellParts()`; assertions unchanged.
- `live-sync.spec.ts`: queue and part order assertions untouched (the job table spec still passes).

## Aliases and hooks still on `App`

- Read aliases: `catalog`, `selectedRepos`, `view`, `activity`, `timezone` (getter and setter), `selectionEpoch` (getter), and the feedback reads `notice`, `copyToast`, `manualCopy`.
- Hooks and policy: `LiveSyncHost` (`report`, `authorizationLost`, `authorizationRestored`), `report` and the authorization messages, the `NewestLoads.configure` call, `installArm(armClockTimer)`, the clock timer (`armClockTimer`, `timeChanged`).
- Board inputs of Daily: `fullBoard`, `boardOrder`, `ongoingReady()`; the preference save pipeline (`rememberDaily`, `remember`, `persist`).
- `App.openExternal` is now an alias of `external-link.ts`; the reader's copy-link fallback (`copyFallback`) is a second copy pipeline that stays on `App` until step 5.
- Refresh parts still registered by `App`: catalog-and-reader, reviews, read-summary, open-read-baseline, search, journal-view (view, detail).

## Styles

Moved to `views/daily-view.scss`: every `daily-*` rule except `.daily-panel`, `.daily-strip` and `.daily-item`, which History also uses and stay global (a grep of `app.html` shows the rest only inside the Daily markup). `.ticket-*` rules stay global.

## Results

- Bundle (initial total): 682.46 kB before, 684.19 kB after (main 631.49 to 635.12 kB, styles 50.96 to 49.07 kB); budget 1 MB warning.
- `npm test`: 434 passed at baseline, 454 passed after.
- Playwright: 61 passed at baseline and after; `c06-realtime.spec.ts` 10 passed again on a repeat run.
- Screenshots `baseline-*.png` and `final-*.png` of Daily and an Ongoing card are byte-identical (same hashes).
- The screenshot helper lives in the ignored `dashboard/test-results/`, outside the suites.
