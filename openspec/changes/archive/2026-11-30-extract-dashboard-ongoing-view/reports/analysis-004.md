# Analysis report: extract-dashboard-ongoing-view / 004

## Review target

- Reviewer / role: Codex / code-analyzer
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / Default / gpt-6.1-sol
- Date: 2026-11-29T18:54:05Z
- Change root / assignment: `openspec/changes/extract-dashboard-ongoing-view` / ANALYSIS-REV-004
- Task and requirement references: ANALYSIS-042; task 4.2 assertion preservation and scheduler routing regression.
- Scope and relevant neighboring paths: narrow correction in `dashboard/src/state/with-time-refresh.ts`, `dashboard/src/app.reliability.spec.ts`, `dashboard/src/app.ts`, and unchanged `dashboard/src/state/with-time-refresh.spec.ts`; existing store-self helper for routing context. Full `dashboard/src` identity is recorded to map this correction to the milestone.
- Reading limits and paths read outside scope: [developer handoff](../evidence/dev-007.md), the assigned finding in [analysis-003.md](analysis-003.md), ignored developer routing-red and final-unit logs, and `dashboard/src/state/app-store.ts` helper. No full milestone rediscovery or new suggestions were undertaken. ANALYSIS-041 functional verification belongs to QA-007.
- Baseline commit: `c70f1bb8917bb4927b91e3fbc931b58bdc2e319a`
- Prior reports / rechecked findings: [analysis-003.md](analysis-003.md), ANALYSIS-042 only.

Implementation identity before recheck:

```text
HEAD: c70f1bb8917bb4927b91e3fbc931b58bdc2e319a
Baseline: c70f1bb8917bb4927b91e3fbc931b58bdc2e319a
Paths: dashboard/src
Manifest:
  ? dashboard/src/state/with-daily-presentation.ts
  ? dashboard/src/state/with-time-refresh.spec.ts
  ? dashboard/src/state/with-time-refresh.ts
  M dashboard/src/app.board.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/state/app-store.spec.ts
  M dashboard/src/state/app-store.ts
  M dashboard/src/state/with-activity.spec.ts
  M dashboard/src/state/with-activity.ts
  M dashboard/src/state/with-catalog.ts
  M dashboard/src/state/with-clock.ts
  M dashboard/src/state/with-ongoing-data.ts
  M dashboard/src/views/daily-view.ts
Tracked diff SHA-256: 683e08214c853686c187a51de49d4caf70df449c6c27fe5daa716dfdd8c18bfe
Untracked file SHA-256:
  192cdf746859fa7b183bb661d69d2f85c41c2a8d436908595a13a50be5af1eeb  dashboard/src/state/with-daily-presentation.ts
  4f78019928223ed18aad1907c848336d8ee78dc5489aa56a4525bf4dee32b506  dashboard/src/state/with-time-refresh.spec.ts
  3f4e6d0433222133651b3f78aa48a4991c300d09d879691baef00ce581eab692  dashboard/src/state/with-time-refresh.ts
Summary: head=c70f1bb baseline=c70f1bb files=15 diff=683e08214c85 untracked=3/d89d98af68f6
```

The same identity command after inspection returned identical HEAD, baseline, manifest, tracked digest and untracked hashes. No unexpected product mutation occurred.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Final-instance routing | Inspected `with-time-refresh.ts:7`, `:44`, `:89-93` against the prior finding and existing helper | Factory obtains the existing lazy `injectStoreSelf` resolver; each day-change dispatch resolves the completed injected instance before calling its History evaluation and loader or Daily refresh methods | Passed. Calls no longer use copied construction-object methods. Resolver creation stays inside the feature factory, and resolution happens after store construction. |
| Cross-feature order and guard regression | Compared narrow corrected `timeChanged` body with the prior reviewed body | Still checks disposal/hidden state, compares evaluated local date, captures relative/focused status, evaluates History, dispatches guarded History/Daily, ticks and rearms | Passed by source inspection. No dispatch reordering, new await, extra timer or altered boundary policy. |
| History assertion preservation | Inspected `app.reliability.spec.ts:1826` and retained earlier custom-date assertion | Positive final-instance History replacement sees one relative-rollover call; server call list stays empty; custom and focused rollovers do not increase the spy count and do not escape through HTTP | Passed by structural inspection. The positive case makes the negative assertions meaningful against the original bypass defect. Functional execution is delegated to QA-007. |
| Daily assertion preservation | Inspected existing Warsaw Daily rollover fixture around `app.reliability.spec.ts:1915` | Spy wraps the real final-instance refresh method; one timer-driven invocation is asserted while original one-request, response, selected-day and loading assertions remain | Passed by structural inspection. This retains real Daily acceptance instead of replacing it with an isolated spy-only case. |
| Startup assertion preservation | Inspected `app.reliability.spec.ts:457` | `timeRefreshRunning()` is required to equal true rather than merely being defined | Passed; the false-positive boolean assertion is corrected. Shell teardown's functional defect is not independently closed by this routing recheck. |
| Regression-first record | Read ignored `artifacts/dev-007-routing-red.log` and `artifacts/dev-007-final-units.log` | Pre-fix History and Daily replacement assertions both observed zero calls; final developer log records 483 passing tests in 37 files | Passed as developer-produced evidence, not an independently executed functional test. The temporary separate Daily probe was folded into the existing real rollover fixture in the final target. |
| Proportional checks and identity | `git diff --check -- dashboard/src`; review identity before/after | Diff check passed with existing LF-to-CRLF notices; identities match | Passed. No separate full unit/build/browser run was performed by analysis because QA-007 independently executes the functional recheck. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | Corrected scheduler dispatch | Source observation | Unchanged normal idle interval: no new HTTP, process, file/hash or journal read. Lazy final-store resolution adds one injector lookup only on a local-date change, before the existing guarded refresh dispatch. No performance measurement is claimed. |
| Cache lifetime versus interval and refresh duration | Store-self resolution and existing data selectors | Source observation | No new cache, TTL, poll or refresh sequencing is introduced. The root injector resolves the existing application store; prior milestone cache analysis remains applicable. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Routing correction | Source observation | Adds a resolver closure and a local reference per dispatch, with no accumulating collection or persistent file. No state-growth regression in this correction. |
| Repeated full reads where a change check would do | History/Daily rollover methods | Source observation | Same date/view/range guards and same entry points; no extra full read or duplicate load is added by changing the receiver. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Correction target | Not applicable | No product executable or filesystem discovery changes. No install-method or tool-timeout matrix is warranted for this narrow routing correction. |

## Findings

No new findings.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-042 | `head=c70f1bb baseline=c70f1bb files=15 diff=683e08214c85 untracked=3/d89d98af68f6` | Independent source comparison confirms final-self routing for History evaluation/load and Daily refresh; positive History and Daily spy assertions, negative custom/focused cases, no escaped HTTP and true startup assertion now cover the reported gaps | Verified structurally. Developer red/green logs support the regression record; independent functional execution belongs to QA-007. |

## Assessment and limitations

The correction addresses ANALYSIS-042 using the repository's existing store-self helper, preserves the prior scheduler dispatch order and guards, and restores meaningful retained assertions. No new suggestion or unrelated milestone issue is raised. ANALYSIS-041 remains outside this assigned structural recheck and requires its QA evidence. No independent full product test, browser, packaged or live-client execution is claimed here. The implementation identity remained unchanged; this assigned report is the only repository write.
