<!-- Saved by the orchestrator. Reviewer: AN-R2 / code-analyzer; client: Claude Code 2.1.325, subagent, auto permission mode; model: claude-opus-5-5. Case: the client refused the reviewer's write. Exact refusal message as reported by the reviewer: "Subagents should return findings as text, not write report files. Include this content in your final response instead." (wrapped in a tool_use_error tag). The text below is the reviewer's report as returned. -->

# Analysis report: extract-dashboard-daily-view / AN-R2 (fix-tier recheck of DEV-2)

## Review target

- Reviewer / role: AN-R2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.325 (`claude --version`), subagent mode, auto permission mode; model `claude-opus-5-5`
- Date: 2026-11-15T16:33Z
- Change root / assignment: `openspec/changes/extract-dashboard-daily-view` / AN-R2, a fix-tier recheck (assigned IDs plus a regression scan of the DEV-2 delta)
- Task and requirement references: tasks 2.2, 3.2-3.4 and 4.2 ([tasks.md](../tasks.md)); design decisions 2, 4, 6 and 8 ([design.md](../design.md)); [change notes](../evidence/change-notes.md), deviations 5 and 6 and "Review follow-ups (DEV-2)"; roadmap shared decisions 3, 7 and 9 and "Carried into step 3"
- Scope and relevant neighboring paths:
  - `dashboard/src/state/app-store.ts`, `with-live-refresh.ts`, `with-daily.ts`
  - `dashboard/src/views/daily-view.{ts,html}`, `views/archive-view.{ts,html}`
  - `dashboard/src/external-link.ts`, `components/ticket-list.{ts,html}`, `app.ts` (`openExternal`, `followLink`), `app.html` (repository and branch links)
  - `docs/roadmaps/dashboard-modernization.md`; `design.md` (decisions 2-8)
  - Evidence: `evidence/change-notes.md`, `evidence/dev-2-*.log`
- Reading limits and paths read outside scope: the assignment names the prior reports ([analysis-001](analysis-001.md), [qa-001](qa-001.md)) for the original findings; I read only their findings 201-205 and QA-201/202 and the analysis-001 header. Also read: `git show 11f87d3:docs/roadmaps/dashboard-modernization.md` and `git show 11f87d3:dashboard/src/app.html` (grep only), and `dashboard/tsconfig.json` (`strictTemplates`). No other paths.
- Baseline commit: `11f87d3`
- Implementation identity (before), `./scripts/review-identity.ps1 -Baseline 11f87d3 -Paths dashboard docs/roadmaps/dashboard-modernization.md openspec/changes/extract-dashboard-daily-view/evidence`:
  - `Summary: head=11f87d3 baseline=11f87d3 files=55 diff=f489d2458f44 untracked=35/53a24fdaae20`. This matches the assignment.
- Before/after identity:
  - After: `Summary: head=11f87d3 baseline=11f87d3 files=55 diff=f489d2458f44 untracked=35/53a24fdaae20`. Identical.
  - `design.md` is untracked and not covered by the identity paths. I checked it by inspection only, at the time of this review.
  - My `npm test` and `npm run build` runs wrote only ignored outputs (`dashboard/dist/`). The Markdown probe script is in the session scratchpad, outside the repository. No unexpected mutation.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md) ANALYSIS-201 to 205; [qa-001](qa-001.md) QA-201 and QA-202.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Store-self lookup (201) | `grep -rn "APP_STORE_SELF\|injectStoreSelf" dashboard/src`; read `app-store.ts`, `with-live-refresh.ts` and `with-daily.ts` and their diff | The token is a module-private `const`, referenced only in `state/app-store.ts:29`, `37` (JSDoc) and `41`. `injectStoreSelf<T>()` calls `inject(Injector)` and returns `() => injector.get(APP_STORE_SELF) as T`. Both call sites pass it as a factory default parameter (`with-daily.ts:38` in `withMethods`, `with-live-refresh.ts:45` in `withHooks`), so it runs in injection context and resolves on each call. The `with-daily.ts` closure is called only inside `guardedDaily` and the 400 reload. | Resolved. The `app-store` import cycle is unchanged in shape: `withDaily()` and `withLiveRefresh()` run at module evaluation, but `injectStoreSelf` is a hoisted function declaration called only when the store is created. |
| Lookup rule (202) | Diff of `views/archive-view.{ts,html}`; read `daily-view.ts` and grep `daily-view.html` for `store.` and `bind` | Both views have `protected readonly store`; no `return this.store.` delegate remains in `views/*.ts`. Templates call `store.statusLabel`, `store.repositoryLabel`, `store.formatTime`, `store.formatDate` and `store.sourceShort`. The `board` JSDoc (`daily-view.ts:27`) now reads "null until the Ongoing rows for the selection have loaded; the view also waits for the activity". | Resolved. `App`'s own delegates (`app.ts:805-835`) stay, as shared decision 5 allows while `App`'s template calls them. ANALYSIS-202 named only the views. |
| DOM after the template edits | Signature check, `strictTemplates` build, unit tests, DEV-2 e2e log | `store.repositoryLabel` is `repositoryLabel(id: string)` (`with-catalog.ts:27`), a closure that does not use `this`. With `.map(...)`, the extra index and array arguments are ignored, as they were by the old one-parameter delegate. `.bind(store)` is redundant but harmless. Each interpolation evaluates the same function on the same value as before. `npm run build` passes with `strictTemplates: true`, so the `protected` member is visible to the templates. | No DOM change by inspection. The screenshots (`final-*.png` and the QA ones) predate DEV-2; I took none. `evidence/dev-2-e2e.log` (61 passed, including the "Daily view" group) covers the Daily and Archive DOM. |
| Spy assertions | `npm test --prefix dashboard` | 33 files and 454 tests passed (the same count as `dev-2-unit.log`), including `app.live-status.spec.ts` with the `loadDaily` spy on the store and `app.reliability.spec.ts`. | Passed |
| External navigation (204) | `grep -rn "window.open\|openExternal" dashboard/src`; read `external-link.ts`, `ticket-list.ts:28` and `app.ts:1955-1970` | There is one `openExternal` (`external-link.ts:2-5`: `preventDefault()`, then `window.open(url, "_blank", "noopener,noreferrer")`). `TicketList` and `App` alias it, and `app.html:1142` and `1210` still call `openExternal($event, …)`. The only other `window.open` outside specs is `App.followLink` (`app.ts:1965`), which is unchanged from the baseline. | Resolved; see the `followLink` judgment under Assessment. |
| Roadmap text (203, 205, QA-201) | `git diff 11f87d3 -- docs/roadmaps/dashboard-modernization.md`; `grep -n … \| cat -A` for indentation; rendered with `dashboard/node_modules/markdown-it` (probe outside the repository) | The decision 3 bullets at lines 51-52 have 3 spaces and render inside item 3. The timer sentence ("It reacts to the data it depends on … go away then.") is identical to the baseline. The scope-method rule is at line 52. The decision 9 bullet is at line 68. "Two runs of `daily-digest`" and "A second copy pipeline (step 5)" are in "Carried into step 3". Line 69 ("Moving a shared primitive") now has 2 spaces; at the baseline (line 66) it had 3. | 203, 205 and QA-201 are resolved. A regression in decision 9 is reported as ANALYSIS-206. |
| Design revision notes (QA-202) | Read `design.md` decisions 2-8 against the code | Decision 2: `dailyScope()` is marked as a plain method with the reason, and `dailyRouted(day, previous): boolean` matches `with-daily.ts`. Decision 4: the `board` null rule and deviation 2 match the binding and the view, and the lookup note matches ANALYSIS-202(a). Decision 6: one shared function in `external-link.ts`, used by `TicketList` and `App`, matches. Decision 8: the `injectStoreSelf` note matches `app-store.ts`. | Resolved |
| Change notes | Read deviations 5 and 6 and "Review follow-ups (DEV-2)" | They agree with the code: the token is not exported, `followLink` is described as keeping its own `window.open`, and `App.openExternal` is listed as an alias. | Consistent |

## Steady-state cost and bounds

The DEV-2 delta changes no timer, poll, cache or collection. Each row is answered for the delta only.

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | `daily-digest` part, `withLiveRefresh` | source observation | Unchanged. The helper replaces an inline `injector.get` with the same lookup per call, so there is no added request or work per interval. |
| Cache lifetime versus interval and refresh duration | none in the delta | source observation | Not applicable: the delta adds no cache. `dailyScope` stays uncached by design (shared decision 3, new bullet). |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | none in the delta | source observation | Not applicable: no new collection. |
| Repeated full reads where a change check would do | none in the delta | source observation | Not applicable: no new request path. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | none | source observation | Not applicable: the dashboard client spawns no tools. |

## Findings

### ANALYSIS-206: The DEV-2 roadmap edit moved two decision 9 rules out of the decision ("Moving a shared primitive" lost one space of indentation)

- Severity: suggestion (documentation regression introduced by the delta)
- Related task / requirement: 4.2; ANALYSIS-203 and ANALYSIS-205 (the same defect class)
- Locations: `docs/roadmaps/dashboard-modernization.md:69` (working tree). At `11f87d3` the same line (66) started with 3 spaces.
- Observation:
  - DEV-2 inserted the ANALYSIS-203 bullet at line 68 with 3 spaces. The next line, `  - **Moving a shared primitive** …`, was changed to 2 spaces.
  - Under CommonMark, item `9. ` has its content at column 3. When markdown-it renders lines 58-71, decision 9's list ends after the new "Rules for a shared component's internal markup" bullet. "Moving a shared primitive" and "Cascade check per view" then form a separate top-level list after decision 9.
  - Both rules are what steps 3-5 apply when they move styles. Shared decision 9 is also the decision the ANALYSIS-203 bullet joins. So the two style-move safeguards now appear outside the decision that later changes inherit. This is the same defect ANALYSIS-205 fixed in decision 3.
- Proposed improvement and benefit: restore the third leading space on line 69. This is a one-character change, and both rules render under decision 9 again.
- Behavior-preservation risks: none; documentation only.
- Evidence type: measured result (markdown-it render of lines 58-71; `cat -A` and `git show 11f87d3:…` for the indentation)
- Verification / measurement plan: `sed -n 68,70p docs/roadmaps/dashboard-modernization.md | cat -A` shows 3 spaces on each line, or a Markdown preview shows decision 9 with all its bullets.
- Relationship: regression of the DEV-2 fix for ANALYSIS-203

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-201 | `f489d2458f44` / `35/53a24fdaae20` | The grep finds `APP_STORE_SELF` only in `state/app-store.ts` (not exported). Both sites use `injectStoreSelf` from a factory default parameter and resolve it lazily. The `withLiveRefresh` JSDoc and the roadmap decision 3 bullet state the rule. `npm test` passed (454 tests), including the spy specs. | verified |
| ANALYSIS-202 | same | Both views have `protected readonly store`, with no lookup delegates left in `views/*.ts`. The templates call the store directly. `repositoryLabel` takes a single parameter, so `.bind(store)` with `.map` gives the same output. `npm run build` passed with `strictTemplates`. The `board` JSDoc was corrected. | verified |
| ANALYSIS-203 | same | The bullet is at roadmap line 68, and its own text is correct. Its insertion broke the indentation of the next line (ANALYSIS-206). | verified (regression tracked as ANALYSIS-206) |
| ANALYSIS-204 | same | There is one `openExternal`, in `external-link.ts`, aliased by `TicketList` and `App`, and the JSDoc is no longer false for that function. The step 5 carry bullet for `copyFallback` is present. The only other `window.open`, in `followLink`, is a separate, unchanged path (see Assessment). | verified |
| ANALYSIS-205 | same | The timer sentence is identical to the baseline. The contract bullet and the new scope-method bullet render inside decision 3 (markdown-it). The rule is the line 52 bullet. | verified |
| QA-201 | same | "Two runs of `daily-digest`" is in "Carried into step 3" and names `loadDaily` and `guardedDaily`, which matches `with-daily.ts`. | verified |
| QA-202 | `design.md` as read at 2026-11-15T16:33Z (untracked, outside the identity paths) | The revision notes on decisions 2, 4, 6 and 8 match the code (Analysis performed row). | verified |

## Assessment and limitations

- All seven assigned findings are corrected as intended. The DEV-2 delta introduces one documentation regression (ANALYSIS-206, a one-space fix). I found no code regression: the helper resolves lazily in injection context, and the spy specs pass. The template edits do not change the DOM by inspection, and the build passes with `strictTemplates`.
- **`App.followLink` keeping its own `window.open`:** I judge this correct for this change.
  - `followLink` is the reader's markdown-link dispatcher. It opens http(s) links, refuses other schemes with a notice, and resolves relative document links. Its caller has already called `preventDefault()` (`app.ts:1955`), and the method runs asynchronously without the event. So `openExternal(event, url)` does not fit its signature.
  - It is unchanged from the baseline, uses the same `noopener,noreferrer` flags, and moves with the reader in step 5.
  - The `external-link.ts` JSDoc still says "The one explicit external navigation". That is accurate for the function but not for the module tree. If the orchestrator wants the ANALYSIS-204 grep criterion (one `window.open`) to hold literally, step 5 can have `followLink` call a URL-only variant. I raise no finding, because this is a recheck.
- Not performed:
  - New screenshots after DEV-2: the DEV-2 e2e log is the DOM evidence.
  - The Playwright and .NET runs: I relied on `dev-2-e2e.log`, `dev-2-c06-repeat.log` and `dev-2-dotnet-build.log`, all `exit 0`.
- The orchestrator owns triage of ANALYSIS-206 and the ledger status of the rechecked IDs.

```
status: done
role / client / model: code-analyzer / Claude Code 2.1.325 (subagent, auto permission mode) / claude-opus-5-5
task / finding IDs: rechecked ANALYSIS-201 resolved, ANALYSIS-202 resolved, ANALYSIS-203 resolved (its insertion caused ANALYSIS-206), ANALYSIS-204 resolved, ANALYSIS-205 resolved, QA-201 resolved, QA-202 resolved; new ANALYSIS-206 (suggestion: roadmap line 69 lost one space, so "Moving a shared primitive" and "Cascade check per view" render outside shared decision 9)
changed or report paths: none written. The client refused reports/analysis-002.md; the full report text is inline above for the orchestrator to save at `openspec/changes/extract-dashboard-daily-view/reports/analysis-002.md`
checks: npm test --prefix dashboard -> passed (33 files, 454 tests); npm run build --prefix dashboard -> passed (strictTemplates on); markdown-it render of roadmap decisions 3 and 9 (scratchpad probe) -> decision 3 correct, decision 9 detached (ANALYSIS-206); Playwright / dotnet -> not run (relied on dev-2-e2e.log, dev-2-c06-repeat.log, dev-2-dotnet-build.log, all exit 0)
target identity: before and after: Summary: head=11f87d3 baseline=11f87d3 files=55 diff=f489d2458f44 untracked=35/53a24fdaae20 (identical; design.md is untracked and outside the identity paths, inspected only)
limitations / decisions needed: report write refused (quoted above), text inline. No screenshots taken after DEV-2. Decision: triage ANALYSIS-206 (one-space fix at docs/roadmaps/dashboard-modernization.md:69). Optional, not a finding: in step 5, followLink could use a URL-only external-link variant so that "one window.open" holds literally; I judge followLink correct as is (no event at that point, unchanged from baseline, same noopener flags).
next: orchestrator saves the report as reports/analysis-002.md, then has the developer fix ANALYSIS-206 (or accepts it); after that, a doc-only recheck of line 69 is enough
```
