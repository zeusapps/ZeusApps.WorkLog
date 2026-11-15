<!-- Saved by the orchestrator. Reviewer: AN-R1 / code-analyzer; client: Claude Code 2.1.325, subagent, auto permission mode; model: claude-opus-5-5. Case: the client refused the reviewer's write. Exact refusal message as reported by the reviewer: "Subagents should return findings as text, not write report files. Include this content in your final response instead." (wrapped in a tool_use_error tag). The text below is the reviewer's report as returned. -->

# Analysis report: extract-dashboard-daily-view / AN-R1 (final completion analysis)

## Review target

- Reviewer / role: AN-R1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.325 (`claude --version`), subagent mode, auto permission mode; model `claude-opus-5-5`
- Date: 2026-11-15T16:16Z
- Change root / assignment: `openspec/changes/extract-dashboard-daily-view` / AN-R1, the only analysis, because the user waived intermediate reviews
- Task and requirement references: tasks 1.1-4.2 ([tasks.md](../tasks.md)); design decisions 1-10 ([design.md](../design.md)); deviations 1-8 ([evidence/change-notes.md](../evidence/change-notes.md)); roadmap shared decisions 3, 5-9 and "Carried into step 3"; deferred findings ANALYSIS-025, 101, 102, 103(a) and 106
- Scope and relevant neighboring paths:
  - `dashboard/src/state/` (`with-daily.ts`, `with-feedback.ts`, `app-store.ts`, `app-store.testing.ts`, `with-live-refresh.ts`, `live-sync.ts`, `newest-loads.ts`, `with-clock.ts`, `refresh-jobs.ts`, `with-activity.ts`, and the changed and new specs)
  - `dashboard/src/views/daily-view.{ts,html,scss}`, `views/archive-view.ts` (the pattern the design names), and `dashboard/src/components/ticket-list.{ts,html}`
  - `dashboard/src/app.ts`, `app.html` and `styles.scss`, and the retargeted `app.*.spec.ts`
  - `docs/roadmaps/dashboard-modernization.md`
- Reading limits and paths read outside scope:
  - Assignment limits: exclude QA outputs (`reports/qa-*`, `evidence/qa-001-*`, `screenshots/qa-001-*`). None were opened.
  - Read outside the listed scope: `openspec/changes/archive/2026-11-14-extract-dashboard-shell-and-archive/reports/analysis-002.md` (ANALYSIS-025 only), `reports/findings.md` (read-only, for context), and the baseline blobs `git show 11f87d3:dashboard/src/{app.ts,app.html,styles.scss}` and `git show 11f87d3:docs/roadmaps/dashboard-modernization.md`
- Baseline commit: `11f87d3` (`11f87d32a10bd8b36fe222319aaaf22fe3b37463`)
- Implementation identity (before), `./scripts/review-identity.ps1 -Baseline 11f87d3 -Paths dashboard docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-daily-view/evidence`:
  - HEAD `11f87d3`; 18 modified and 23 untracked files.
  - Tracked diff SHA-256 `0b7ab0d2c9fa5ed7263f4ce4ae1305fa44ef5d7b06b75f7971016aac7b1bff7e`.
  - `Summary: head=11f87d3 baseline=11f87d3 files=41 diff=0b7ab0d2c9fa untracked=23/03d85e3b0454`. This matches the assignment.
- Before/after identity:
  - After: `Summary: head=11f87d3 baseline=11f87d3 files=46 diff=0b7ab0d2c9fa untracked=28/6e52ccc27c8d`.
  - The tracked diff is unchanged, and all 23 original untracked hashes are identical.
  - The 5 additions are QA's concurrent outputs: `evidence/qa-001-c06-repeat.log`, `qa-001-clean-build.log`, `qa-001-dotnet-build.log`, `qa-001-e2e.log` and `qa-001-unit.log`. These are excluded by the assignment.
  - No unexpected mutation of the review target.
- Prior reports / rechecked findings:
  - Step 1b analysis ([analysis-001](../../archive/2026-11-15-introduce-dashboard-app-store/reports/analysis-001.md)): ANALYSIS-101, 102, 103 and 106.
  - Step 1 analysis ([analysis-002](../../archive/2026-11-14-extract-dashboard-shell-and-archive/reports/analysis-002.md)): ANALYSIS-025.
  - These are claimed-resolution judgments, not rechecks of an assigned correction.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: composition order and inputs | Inspection of `app-store.ts:16-25`, `with-feedback.ts`, `with-daily.ts:26-30` | The order is `withDisplay, withCatalog, withClock, withViewState, withFeedback, withActivity, withDaily`. `withFeedback` declares no input. `withDaily` declares the state inputs `selectedRepos`, `timezone`, `view` and `navigationEpoch`, and the method inputs `now` and `notify` | Matches design decision 1 exactly |
| Architecture: `dailyScope` as a method (deviation 1) | Inspection of `with-daily.ts:44-46`, and `with-clock.ts`, where `now()` is a plain call and not a signal | A `computed` would track only `dailyDay`, `selectedRepos`, `timezone` and `navigationEpoch`, and would cache across a local-date change that no signal announces (`now()` is not reactive, and `tick` is not read). `loadDaily` compares the scope at start and in `finally` (`78-79`, `110`), so a stale cached string would change the supersession outcome | Deviation sound. It is a third selector kind that shared decision 3 does not list (ANALYSIS-205) |
| Architecture: the recursive reload through `APP_STORE_SELF` (deviation 5) | Inspection of `with-daily.ts:41`, `49` and `105`, plus a grep of the specs for `loadDaily` spies | `guardedDaily` must resolve the instance: `app.live-status.spec.ts:89` spies on `AppStore.loadDaily`, and `App.activateLiveScope` passes `store.guardedDaily` (`app.ts:649`). No spec spies on the 400 reload at `105`; it keeps parity with the baseline `this.loadDaily()`. The lookup is a second, separately cast variant beside `with-live-refresh.ts:46` | Behavior correct. Duplicated mechanism outside the written contract (ANALYSIS-201) |
| Correctness spot-check of the 400 fallback | Trace of `with-daily.ts:100-111` against the baseline `app.ts:1077-1115` and `routeChanged` (`app.ts:1429-1441`) | The order is: clear the day, notify, navigate with `replaceUrl`, reload. The navigation's `routeChanged` then sees `dailyRouted(null, "daily")` with `changed=false`, so there is no double load. The outer `finally` does not clear loading, because the inner call advanced the epoch. All of this matches the baseline. `with-daily.spec.ts` pins the order | No issue |
| `DailyView` boundary (deviation 2) | Inspection of `daily-view.ts:27-49`, `app.html:512`, and the baseline `dailyTodayView` | Baseline gate: `data && activityReady() && ongoingReady()`. Now `App` passes `null` when `!ongoingReady()`, and the view checks `activityReady()` itself. Equivalent. The `board` input JSDoc says the input is null until "the Ongoing rows **and the activity**" have loaded, but `App` does not fold activity into it | Sound. Split gate and inaccurate JSDoc (ANALYSIS-202) |
| Untracked timezone (deviation 4) | `git show 11f87d3:dashboard/src/app.ts`, lines 256-257 | The baseline `get timezone()` is `untracked(() => this.store.timezone())`, so `daily-view.ts:47` keeps the baseline dependency set | Deviation sound |
| `remember` output (decision 4) | `daily-view.ts:69-76`, `app.ts` `rememberDaily` | The intent runs first, then `remember.emit()`. `App` reads the store and keeps the existing `preferences.daily` write and `remember()`. There is no effect, so restore does not save | Matches the decision record |
| `TicketList` and the selector rewrites (deviations 6 and 7) | Baseline count of `ticketList` outlets (12 plus the definition) against `<ticket-list` (9 in `app.html`, 3 in `daily-view.html`). Grep of `styles.scss` for structural selectors (`>`, `+`, `~`, `:first-child`, `:nth-*`) in containers that host `<ticket-list>` | All 12 sites are replaced, and no outlet is left. Only the three `> .ticket-links` child rules needed a rewrite (`styles.scss:2930`, `2945`, `2948`). `.card-chips + .card-documents` and `.card-footer > span:first-child` do not involve the new host. `.activity-detail header .ticket-links` (`2955`) is a descendant rule and unaffected | Correct today. Two forward risks: global rules now depend on the host tag and on another component's internals (ANALYSIS-203), and `openExternal` is duplicated (ANALYSIS-204) |
| Fail-loud installers | Inspection of `live-sync.ts:144-147`, `newest-loads.ts:12-25`, `with-clock.ts:32-37`, the constructor order at `app.ts:396-411`, and the new specs | `attach` comes before `configure`, `installArm` and every `register`. So a second `App` in one injector throws before it adds parts. `report` throws before `configure`, including the 401 path through `newest()` (`newest-loads.spec.ts`). `arm()` before installation stays a no-op. No production load runs before `configure`: the store's `onInit` only registers | Sound. See Re-verification |
| `registerShellParts` (ANALYSIS-102) | `app-store.testing.ts:44-60`, `with-activity.spec.ts` diff, `live-sync.ts` `register`/`ensureComplete` | The list self-checks in both directions. A slot missing from it makes `ensureComplete` throw on first use. A slot that a slice has already taken makes `register` throw. The old hand list in `with-activity.spec.ts` contained `daily-digest`, which would now collide | Sound |
| What `App` still holds | Inspection of the `app.ts` diff (-170 net lines; 2559 remain) and change notes "Aliases and hooks still on `App`" | The listed aliases match the source: `notice`, `copyToast` and `manualCopy` (`app.ts:166`, `276-277`), and the `timezone` getter and setter. Not listed: the reader's copy-link pipeline (`copyFallback`, `app.ts:2100-2112`) and `App.openExternal` (listed), which are parallel to the new owners | ANALYSIS-204 |
| Duplication | Comparison of `daily-view.ts:101-109` with `archive-view.ts`; `ticket-list.ts:26-30` with `app.ts:1961-1964`; `with-daily.ts:41` with `with-live-refresh.ts:46` | Three duplicated patterns, each small | ANALYSIS-201, 202, 204 |
| Dead code | `npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals --noUnusedParameters` (run in `dashboard/`) | Two hits, `RevisionSnapshot` (`app.ts:29`) and `searchRevision` (`app.ts:264`). Both exist at `11f87d3` (`git show`), so they are pre-existing. The change introduces none. Template-only members checked by grep: `dayLabel` and `noSummary` were removed from `App` with Daily; `ongoingReady` is now `protected` for the template binding | No finding (pre-existing items out of scope) |
| Styles move (decision 10) | Removed selectors in the `styles.scss` diff compared with `daily-view.scss`; grep of `app.html` for the kept `.daily-panel`, `.daily-strip` and `.daily-item` (History, `app.html:706-717`) | 27 rule blocks and 2 media blocks moved with identical selectors. No later global rule targets the moved Daily markup. `daily-view.scss` has no `.ticket-*` rule, which would not match across the `TicketList` boundary | Correct |
| Roadmap update (task 4.2) | Diff of `docs/roadmaps/dashboard-modernization.md` | The step 2 row and "Carried into step 3" are updated. The contract bullet is indented 2 spaces under ordered item 3. The step 4 timer sentence from ANALYSIS-104 was dropped | ANALYSIS-205 |
| Performance | Source inspection only, no measurement | Bundle (developer evidence, `final-build.log`): main 631.49 to 635.12 kB, styles 50.96 to 49.07 kB, initial total 684.19 kB against a 1 MB warning budget. Hypothesis: each `<ticket-list>` is a component view with its own injector node and host element where an embedded template view used to be. In long History timelines (rows times one list) this adds a small per-row creation cost. I expect it to be negligible, but it is unmeasured | Hypothesis only. Measurement plan: render History with about 500 rows in a unit spec at baseline and at the target, and compare `fixture.detectChanges()` time over 10 runs. Not worth doing unless History paging feels slower |
| Tests and checks | Developer evidence (`final-unit.log`: 454 passed; `final-e2e.log`: 61 passed; `final-c06-repeat.log`: 10 passed; `final-build.log`) | I did not rerun `npm test` or the build, to avoid colliding with QA's concurrent runs on the same output directories; QA owns functional checks | Not run (concurrency with QA) |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | The `daily-digest` refresh part (now in `withDaily`), the day-change call in `App.timeChanged` (`app.ts:2400`), and the `withFeedback` toast timer | Source observation | No new interval work. The `daily-digest` job still runs only on live revisions that move `journal` or `digests`, or on activation, and its scope is `null` unless Daily is the view: zero requests while idle on other views. The clock calls `refreshDaily()` once per local-date change. The toast timer is a one-shot 3 s timeout, restarted per copy. No processes, file reads or journal reads are added client-side |
| Cache lifetime versus interval and refresh duration | None added. `dailyScope` is deliberately not cached (deviation 1) | Source observation | Not applicable: no cache was introduced. The scope string is rebuilt on each call, which is cheap: one `JSON.stringify` of the selection and one `localDate` |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | `withFeedback` state (scalars), `withDaily` state (one digest), `NewestLoads.latest` (one promise per loader name) | Source observation | Bounded. `dailyData` holds the last digest only. `manualCopy` and `notice` are single values. No map or list grows with use |
| Repeated full reads where a change check would do | `loadDaily` | Source observation | Unchanged from the baseline: one `daily` request per scope change or per relevant revision. The supersession and the scope-current check drop stale results. `DailyView` recomputes `digestIndex` and the presentation map when it is recreated on a switch into Daily (shared decision 7 allows this). That is in-memory only, and a hypothesis-level cost |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | None | Source observation | Not applicable: a client-side refactor with no process launches or path lookups, and no dependency added |

## Findings

### ANALYSIS-201: `withDaily` adds a second, separately cast `APP_STORE_SELF` lookup that the written contract does not cover

- Severity: suggestion
- Related task / requirement: 2.2 and 3.2; design decisions 2 and 8; deviation 5; ANALYSIS-101
- Locations:
  - `dashboard/src/state/with-daily.ts:7`, `39-41` (`const self = () => injector.get(APP_STORE_SELF) as { loadDaily(): Promise<boolean> }`), `49` and `105`
  - `dashboard/src/state/with-live-refresh.ts:46`, the existing lookup, with its own cast to `RefreshStore<Input>`
  - `dashboard/src/state/app-store.ts:29-32`, the `InjectionToken<object>`
  - `docs/roadmaps/dashboard-modernization.md:51` and `with-live-refresh.ts:26-33`, the contract, which names `withLiveRefresh` only
- Observation:
  - ANALYSIS-101 asked for the contract so that "later slices neither add a second variant of the lookup nor break the cycle by accident". The first slice after it adds a second variant: an inline `injector.get(APP_STORE_SELF)` with a hand-written structural cast. The compiler does not check that cast against `AppStore`.
  - The need is real for `guardedDaily`. `app.live-status.spec.ts:89` spies on `AppStore.loadDaily`, and `App.activateLiveScope` runs `store.guardedDaily` (`app.ts:649`).
  - The recursive 400 reload at `105` is parity-only. No spec spies on it, and it mirrors the baseline `this.loadDaily()`.
  - Steps 3-5 bring more loaders that call themselves or each other, for example `loadHistory` from the clock and the reader loads. Without a named helper, each will add its own lookup and cast.
- Proposed improvement and benefit:
  - Export one helper next to the token in `app-store.ts`. For example, `function injectStoreSelf<T>(): () => T` calls `inject(Injector)` once and returns `() => injector.get(APP_STORE_SELF) as T`.
  - Use it in `withLiveRefresh` and `withDaily`.
  - Extend the contract (JSDoc and the shared decision 3 bullet) by one clause: a slice method that must reach a spy-able intent of the instance uses this helper, and nothing else resolves `APP_STORE_SELF`.
  - Benefit: one audited cast, one place to type later, and steps 3-5 have an obvious path.
- Behavior-preservation risks:
  - None if the helper is called inside the `withMethods` or `withHooks` factory (injection context) and resolves lazily, as both call sites do now.
  - Resolving eagerly would hit the store under construction and break the spy assertions in `app.live-status.spec.ts` and `app.reliability.spec.ts`.
- Evidence type: source observation
- Verification / measurement plan: `npm test --prefix dashboard` with no assertion changes, and a grep that finds `APP_STORE_SELF` only in `app-store.ts`.
- Relationship: follow-up of ANALYSIS-101 (whose documentation part is resolved; see Re-verification)

### ANALYSIS-202: `DailyView` keeps one-line delegates for pure lookups against shared decision 7, and its board readiness rule is split across `App` and the view

- Severity: suggestion
- Related task / requirement: 3.4; design decision 4 ("as `ArchiveView` does it"); roadmap shared decisions 6 and 7; deviation 2
- Locations:
  - `dashboard/src/views/daily-view.ts:24` (`private readonly store`) and `101-109` (`statusLabel`, `repositoryLabel` and `formatTime` delegates); `daily-view.html:40` (`repositoryLabel.bind(this)`)
  - `dashboard/src/views/archive-view.ts` (the same pattern from step 1)
  - `dashboard/src/app.ts:147` (`protected readonly store`) with direct template calls at `app.html:200`, `1255` and `1264`
  - `dashboard/src/views/daily-view.ts:27-28` (the `board` JSDoc) and `46` (`this.store.activityReady()`); `app.html:512` (`ongoingReady() ? fullBoard() : null`)
- Observation:
  - Shared decision 7 says templates "call injected stores (`protected readonly`) directly for pure lookups such as labels and formatting. Component methods are kept for view logic and boundary adapters only".
  - Design decision 4 instead points at `ArchiveView`, which wraps each lookup in a component method over a `private` store.
  - The repository now has both patterns: `App`'s template calls `store.clearNotice()` and `store.dismissCopy()` directly, while both views delegate. Steps 3-5 move about ten more lookups (`statusLabel`, `formatDate`, `repositoryColor`, `sourceShort` and others) into three views, and the rules give them no single answer.
  - The `board` input JSDoc says it is null until "the Ongoing rows and the activity for the selection have loaded". `App` only folds `ongoingReady()` into it, and the view checks `activityReady()` itself. The resulting gate is equivalent to the baseline. But the input's documented meaning is not what `App` binds. Step 4 lifts exactly this gate into a selector, so the doc should describe it correctly.
- Proposed improvement and benefit:
  - Pick one rule before step 3. Either:
    - (a) views expose the store as `protected readonly store` and the templates call `store.statusLabel(...)` (the DOM is unchanged); or
    - (b) reword shared decision 7 to allow one-line lookup delegates in views whose templates moved verbatim.
  - Option (a) follows the roadmap as written and removes 3 delegates here and 4 in `ArchiveView`.
  - Correct the `board` JSDoc to "null until the Ongoing rows for the selection have loaded; the view also waits for the activity". Alternatively, bind `ongoingReady() && store.activityReady()` in `app.html:512` and drop line 46's check, so that one place owns the gate.
- Behavior-preservation risks: none for (a) or (b); template text only, and the rendered DOM is identical. Moving the activity check into the binding must keep `todayView` null in the same cases: `app.daily.spec.ts` covers "activity not ready".
- Evidence type: source observation
- Verification / measurement plan: `npm test --prefix dashboard` and `e2e/dashboard.spec.ts` "Daily view" unchanged. A grep shows no lookup delegate left in `views/*.ts` if (a) is chosen.
- Relationship: none

### ANALYSIS-203: Global ticket rules now depend on `TicketList`'s host tag and internal classes, and moving any of them into a view stylesheet in steps 3-5 would silently stop matching

- Severity: suggestion
- Related task / requirement: 3.3; design decision 6 and its host-element risk; deviation 7; roadmap shared decision 9
- Locations:
  - `dashboard/src/styles.scss:2930` (`.row-head > ticket-list > .ticket-links`), `2945` (`.work-item > …`), `2948` (`.insight-item > …`) and `2955` (`.activity-detail header .ticket-links`)
  - `styles.scss:2881-2915` (`.ticket-links`, `.ticket-ref`, `.ticket-link`, `.ticket-id`, `.ticket-copy`)
  - `dashboard/src/components/ticket-list.html` (the elements those rules style) and `ticket-list.ts:9` (`:host { display: contents; }`)
- Observation:
  - The rewrite is correct today because the rules are global.
  - Steps 3, 4 and 5 move the History rows (`.row-head`, `.work-item`, `.insight-item`) and the detail drawer (`.activity-detail`) into views. Shared decision 9 tells them to move view-only rules into the view's `.scss` under emulated encapsulation.
  - A rule such as `.row-head > ticket-list > .ticket-links` moved into `history-view.scss` compiles to `.row-head[_ngcontent-h] > ticket-list[_ngcontent-h] > .ticket-links[_ngcontent-h]`. But `.ticket-links` is rendered by `TicketList`'s template and carries `TicketList`'s content attribute. The rule would then match nothing, with no build error.
  - Shared decision 9's cascade check covers later global rules overriding moved ones, not this cross-component case. `final-ongoing-card.png` would not catch it either, because the Ongoing card has no such child rule.
- Proposed improvement and benefit:
  - Add one bullet to shared decision 9: rules that style a shared component's internal markup (the `.ticket-*` rules, including the three `> ticket-list > .ticket-links` rules) stay global. Alternatively, they move into the component, driven by an input or host class (for example `[layout]="'row'"`), and never into a view stylesheet.
  - Benefit: steps 3-5 cannot lose the ticket layout in History rows or in the drawer through a routine style move.
- Behavior-preservation risks: none; documentation only. If option 2 is chosen later, it is a style change verified by before/after screenshots.
- Evidence type: source observation. The non-match follows from Angular's emulated encapsulation scoping each compound selector; I did not run a probe.
- Verification / measurement plan: review the roadmap text. Optionally, compile a scratch component outside the repository with the moved rule and inspect the generated selector.
- Relationship: design risk "TicketList adds a host element"; deviation 7

### ANALYSIS-204: Two shell feedback paths remain parallel to the new owners: a second `openExternal`, and the reader's copy-link fallback

- Severity: suggestion
- Related task / requirement: 2.1 and 3.3; design decisions 3 and 6; deviation 6; task 4.2 (the list of what `App` still holds)
- Locations:
  - `dashboard/src/components/ticket-list.ts:26-30`, whose JSDoc reads "The one explicit external navigation", and `dashboard/src/app.ts:1961-1964`, the identical body, used by `app.html:1142` and `1210` (repository and branch links in the detail drawer)
  - `dashboard/src/app.ts:2100-2112` (copy link: `navigator.clipboard.writeText`, then `store.notify("Link copied.")`, or else `copyFallback.set(...)`) and `app.html:1231-1239`, the second manual-copy box with its own close button
  - `docs/roadmaps/dashboard-modernization.md:87-97` and `evidence/change-notes.md` "Aliases and hooks still on `App`"
- Observation:
  - `openExternal` now exists twice with the same two lines, and the `TicketList` JSDoc claims to be the only one. Step 5 moves the drawer's repository and branch links into `DetailDrawer`, which would need a third copy or keep calling back into `App`.
  - `withFeedback` was meant to own "the manual-copy fallback". But the reader's copy-link keeps its own clipboard attempt, fallback signal and box. The design lists three copy callers, so this is in line with the plan, but neither the change notes nor "Carried into step 3" record that a second fallback remains. Step 5 (reader) is where it moves.
- Proposed improvement and benefit:
  - Move `openExternal(event, url)` into one exported function in a small module (for example `external-link.ts`; `links.ts` is documented as pure builders), and call it from `TicketList` and `App`. Fix the JSDoc.
  - Add one bullet to "Carried into step 3" (for step 5): the copy-link fallback (`copyFallback`) either becomes `withFeedback.copy` with its own title, or the change records why its UI differs.
  - Benefit: one external-navigation rule, and no undocumented second copy pipeline when the reader moves.
- Behavior-preservation risks:
  - `openExternal` must keep `preventDefault()` before `window.open(url, "_blank", "noopener,noreferrer")`. `app.links.spec.ts` covers it.
  - Merging copy-link into `withFeedback` would change the notice into a toast and the box's markup. Step 5 must keep the current UI or record the change; do not do this in step 2.
- Evidence type: source observation
- Verification / measurement plan: `app.links.spec.ts` unchanged; a grep finds one `window.open(` in `dashboard/src` outside specs.
- Relationship: deviation 6

### ANALYSIS-205: The roadmap update drops ANALYSIS-104's step 4 timer direction, does not record the time-reading scope exception, and detaches the new contract bullet from decision 3

- Severity: suggestion
- Related task / requirement: 4.2; design decision 8 and the migration plan; deviation 1; ANALYSIS-101 and ANALYSIS-104
- Locations:
  - `docs/roadmaps/dashboard-modernization.md:92` (the clock-timer bullet). The baseline had: "It reacts to the data it depends on instead of being called by producers, and `arm()`, `installArm` and `withActivity`'s `arm` input go away then."
  - `docs/roadmaps/dashboard-modernization.md:51`: the new contract bullet starts with 2 spaces, while its siblings at `46-50` use 3
  - `docs/roadmaps/dashboard-modernization.md:47` (shared decision 3: "Selectors are `computed` signals … Lookups that take an argument stay as methods") and `with-daily.ts:44-46`
  - `design.md` decision 2 and task 3.2 still say "a `dailyScope` computed" and `dailyRouted(day)`
- Observation:
  - The timer bullet lost the sentence that carried ANALYSIS-104's recommendation: a late feature that reacts to its data rather than being called by producers. Neither the proposal nor the change notes justify removing it. Step 4 relies on this text, because "Carried into step N" is how decisions reach the next change.
  - Under CommonMark, a list item that starts `3. ` has its content at column 3, so a 2-space `- ` line is not part of item 3. The bullet renders as a separate top-level list between decisions 3 and 4, outside the decision it belongs to.
  - Deviation 1 establishes a third kind of read next to selectors and argument lookups: a refresh scope that reads the time source or other unannounced inputs stays a plain method. Step 3 is the next to face this, when the History `journalScope`/`rangeKey` moves. Today shared decision 3 implies such a scope must be a `computed`, and the design artifacts still say so.
- Proposed improvement and benefit:
  - Restore the timer sentence.
  - Indent line 51 by 3 spaces.
  - Add to shared decision 3: "A refresh scope that reads `now()` or another value no signal announces stays a plain method, so it is evaluated when the refresh compares it (step 2, `dailyScope`)."
  - The orchestrator decides whether `design.md` decision 2 is reconciled with deviations 1 and 3, or the change notes stand as the record.
  - Benefit: step 3 and step 4 inherit the accepted decisions instead of rediscovering them.
- Behavior-preservation risks: none; documentation only.
- Evidence type: source observation (`git diff 11f87d3 -- docs/roadmaps/dashboard-modernization.md`; `sed -n 45,52p … | cat -A` for the indentation)
- Verification / measurement plan: review the text, and render the roadmap in a Markdown preview to confirm the bullet sits under decision 3.
- Relationship: ANALYSIS-104 (step 1b); deviation 1

## Re-verification

This judges the claimed resolutions of the deferred findings. It is not a recheck of an assigned correction, and the status stays with the orchestrator.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-025 | `diff=0b7ab0d2c9fa untracked=23/03d85e3b0454` | The first proposed option was taken: `live-sync.ts:144-147` throws "LiveSyncService already has a host.". `App`'s constructor calls `attach` before `configure`, `installArm` and every `register` (`app.ts:396-411`), so a second `App` in one injector now fails at once, before it duplicates parts or captures a dead host. `live-sync.spec.ts` "accepts one host and refuses a second one" covers it. `destroy()` is still permanent and there is no `detach`, which is acceptable because the failure is now loud. Roadmap shared decision 7 already says view components never register | Resolved as claimed |
| ANALYSIS-101 | same | The contract is written in the `withLiveRefresh` JSDoc (`with-live-refresh.ts:26-33`) and as a bullet under shared decision 3 (roadmap line 51), with the three points requested. But the first new slice adds its own lookup outside the contract (ANALYSIS-201), and the bullet is mis-indented (ANALYSIS-205) | Documentation resolved; the intent (one lookup variant) is not yet held: ANALYSIS-201 |
| ANALYSIS-102 | same | `registerShellParts()` (`app-store.testing.ts:44-60`) registers the 7 shell slots, and `with-activity.spec.ts` uses it. The diff shows only the hand list replaced (including the stale `daily-digest` slot, which would now collide), with assertions unchanged. `with-daily.spec.ts` uses it too. The list self-checks through `register` (a slot already taken) and `ensureComplete` (a slot missing) | Resolved as claimed |
| ANALYSIS-103 (option a) | same | `get connected()` is `this.liveConnection !== undefined` (`live-sync.ts:103-105`). `routeChanged` uses `!this.liveSync.connected` (`app.ts:1440`), and the policy is not folded into `refresh`: it still loads directly only when disconnected. A grep finds no `liveSync.liveConnection` in `routeChanged`. The remaining reads (`app.ts:598`, `602`, `786`, `2413`, `2419`) are `retry`, `resume` and authorization, which are ANALYSIS-022 step 5 items and out of scope | Resolved as claimed |
| ANALYSIS-106 | same | A second `configure` throws (`newest-loads.ts:16`). `report` throws before configuration (`22`), including the 401 path through `newest()` (spec "fails a 401 joined through newest() before configuration"). A second `installArm` throws (`with-clock.ts:36`), and `arm()` before installation stays a no-op (`33`). The developer reports that no spec needed a configure fix; consistent with TestBed giving each spec fresh root instances | Resolved as claimed |

## Assessment and limitations

- **Overall:** the change does what its plan describes, and preserves behavior at the level I checked by reading the source.
  - The slices follow the step 1b pattern, the composition order is the dependency graph, and `loadDaily` is moved line for line, including the 400 order and the `finally` rule.
  - The fail-loud installers share one rule.
  - `App` loses about 170 lines and every Daily concern except the board inputs and the save trigger.
  - All 8 deviations are justified. Deviations 1, 2, 3, 4 and 8 are sound as written. Deviation 5 is behavior-correct but adds a second lookup variant (ANALYSIS-201). Deviation 6 leaves a duplicate (ANALYSIS-204). Deviation 7 is correct today with a forward trap (ANALYSIS-203).
  - On deviation 8: for a root store, `DestroyRef` in `withMethods` is the root environment injector's, the same lifetime a `withHooks` `onDestroy` would have. In production `App` and the root die together. In specs the timer now outlives `fixture.destroy()` until the TestBed reset, which is harmless because it only patches the store.
- **Findings:** ANALYSIS-201 to 205, all suggestions, none blocking.
  - Before step 3 starts: ANALYSIS-205 (roadmap text) and the rule decision in ANALYSIS-202.
  - ANALYSIS-201 and 204 are small code tidy-ups that can be done in this change or at the start of step 3.
  - ANALYSIS-203 is a one-bullet roadmap addition.
- **Suitability for steps 3-5:**
  - Good: `withFeedback` removes copy and notice outputs from every future view, `TicketList` is already shared, `registerShellParts` scales by editing one list, and `connected` gives views a read-only presence check.
  - Watch points:
    - the self-lookup helper (201);
    - the lookup pattern for views (202);
    - styles of shared-component internals (203);
    - the time-reading scope rule for History's `journalScope` (205).
  - Naming: the `daily-digest` slot is still declared as part `"shell"` (`refresh-jobs.ts:24`), although `withDaily` owns it. Part IDs are not part of the token, so renaming it when a step next touches the table is neutral. I note it for readability and raise no finding.
- **Cross-reference for QA:**
  - The `app.links.spec.ts` assertion change (DEP-13 to UNK-7) comes from switching to DOM clicks.
  - Calling the `TicketList` instance's `copyTicket("DEP-13")`, or `store.copy(...)`, would have kept the assertion byte-identical under shared decision 8. QA owns that judgment.
  - The visual evidence is one Daily screenshot and one Ongoing card. Shared decision 9 asks for both themes at desktop and 600px, and the moved `max-width(600)` rule for `.daily-header-tools` is checked only by the e2e "renders at phone width without horizontal overflow".
- **Not performed:**
  - `npm test` and the build were not rerun, to avoid colliding with QA's concurrent runs; I relied on the developer evidence.
  - No performance measurement was made; the `TicketList` per-row cost is a hypothesis with a plan in the table.
  - No browser probe was run.
- **Writes:**
  - My single attempt to write this report to the reserved path was refused by the client. Per the role, I did not retry, and the report is returned inline for the orchestrator to save.
  - No other writes. The `tsc --noEmit` run writes nothing.

---

```
status: done
role / client / model: code-analyzer / Claude Code 2.1.325 (subagent, auto mode) / claude-opus-5-5
task / finding IDs: AN-R1 (tasks 1.1-4.2); new ANALYSIS-201, 202, 203, 204, 205 (all suggestions); re-verified ANALYSIS-025, 101, 102, 103(a), 106
changed or report paths: none written. Intended report path `openspec/changes/extract-dashboard-daily-view/reports/analysis-001.md`; the report text is inline above
checks: ./scripts/review-identity.ps1 (before and after) -> passed (target unchanged); npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals --noUnusedParameters -> 2 pre-existing hits only (RevisionSnapshot, searchRevision; both present at 11f87d3), none introduced; npm test / build / e2e -> not run (QA running concurrently on the same outputs; developer evidence: 454 unit, 61 e2e, c06 repeat 10 passed)
target identity: before `head=11f87d3 baseline=11f87d3 files=41 diff=0b7ab0d2c9fa untracked=23/03d85e3b0454`; after `head=11f87d3 baseline=11f87d3 files=46 diff=0b7ab0d2c9fa untracked=28/6e52ccc27c8d` (tracked diff and all 23 original hashes identical; the 5 additions are QA's evidence/qa-001-*.log, excluded)
limitations / decisions needed: the report write was refused by the client (exact message recorded in the header above), so the orchestrator must save the text above. Decisions: choose the view lookup rule (ANALYSIS-202 a or b); decide whether design.md decision 2 is reconciled with deviations 1 and 3 (ANALYSIS-205); decide whether ANALYSIS-201 and 204 are fixed in this change or at the start of step 3
next: orchestrator saves the report, triages ANALYSIS-201 to 205 with QA-R1's report, then marks tasks and step 2 done
```
