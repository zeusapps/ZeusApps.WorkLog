# Design

The shared decisions are in the [roadmap](../../../../docs/roadmaps/dashboard-modernization.md#shared-decisions): frozen behavior, state before views, signal services, child components, aliases, the boundary rule, tests moving with behavior, and the SCSS rules. This document covers only step 1.

## Context

- `main.ts` maps `/ongoing`, `/history`, `/archive` and `/daily` to an empty `RouteAnchor`. `App` watches `NavigationEnd`, parses the URL in `routeChanged` (about `app.ts:1845`), and sets the `view()` signal the template switches on.
- `reconcileDomains` (about `app.ts:802`) turns a revision snapshot into named jobs: catalog-and-reader, reviews, read-summary, open-read-baseline, search, journal-view and daily-digest. Each job lists the domains it depends on, gets a token (`revisionToken` plus a scope) and goes into a `RefreshQueue`. Shared guards decide whether a job's result still applies: `selectionEpoch`, `authorizationEpoch`, the foreground-idle wait and `pendingRevision` supersession.
- Archive depends on:
  - catalog changes filtered by repository selection;
  - `activity/changes`, which Ongoing also uses through `latestActivity`, the board and the clock boundaries;
  - comment counts (reviews, which stay in `App`);
  - `openChange` (the reader, which stays in `App`);
  - `formatDate` and `statusLabel`, which read the History timezone.
- `styles.css` is a single global file with 40 custom properties for the dark and light themes, 8 `@media` blocks, and 16 hand-written repository-color rules at about lines 247-262. The archive rules start at about line 2997.
- Unit specs use `TestBed.createComponent(App)` with a stub `Router` and drive the component directly. There are about 580 direct calls into `App` across `app.*.spec.ts`.

## Goals / Non-Goals

**Goals:**
- Stores and live sync whose API later steps can use without reshaping them.
- An `ArchiveView` that follows the full pattern, as the template for steps 2-5.
- SCSS in place, with compiled output equivalent to today's CSS.

**Non-Goals:**
- Moving reviews, read summary, search, the reader, History, Daily or Ongoing state beyond the shared pieces named below.
- Restyling anything, or cleaning up selectors beyond what the move requires.
- Routing, the PWA, and any API or preference change.

## Decisions

1. **Stores introduced in this step.**
   - `CatalogStore` owns `catalog`, `selectedRepos`, `inScope()`, `repositoryLabel()`, `sourceLabel()` and `sourceShort()`.
   - `ActivityStore` owns `activity`, its scope, key and epoch, `load()` (the former `loadActivity` / `loadActivityNow`) and `activityFor()`.
   - `DisplayFormat` owns a `timezone` signal, `formatDate()`, `formatTime()` and `statusLabel()`. `App` keeps writing the timezone until History moves (step 3).

   Nothing else moves. Alternative considered: one combined dashboard store. Rejected, because it would recreate the monolith in a service.

2. **`LiveSyncService` registration API.** The service owns:
   - the `LiveConnectionController` lifecycle;
   - live status, the steady state and the announcer;
   - `RefreshQueue`, the pending-revision merge and the drain loop.

   An owner registers `{ name, depends, scope(), run() }`. `reconcileDomains` becomes a loop over the registrations, in registration order, with unchanged names, tokens and `retryFailed` handling. Conditional jobs, such as daily-digest that only runs on the Daily view, express their condition inside `scope()` and `run()` so that registration order stays fixed.

   Guards stay with their owners. As implemented (DEV-002):
   - `App` supplies a `LiveSyncHost` with a `selectionEpoch()` hook. The service compares epoch values itself, because the supersession follow-up is de-duplicated per epoch value, which a boolean `isSuperseded()` cannot express.
   - `waitForForegroundIdle()` is not a hook. Only `App`'s own job closures call it, so it stays in `App`.
   - `run(context)` receives `{ changes, selectionEpoch, authorizationEpoch }`, the values the catalog-and-reader and open-read-baseline jobs captured.
   - Several registrations may share a name. They run as parts of one job, in registration order. Journal-view is three parts: `App`'s view load, the `ActivityStore` activity part, and `App`'s open-detail refresh. That keeps the order ongoing, then activity, then detail.
   - A `null` scope means the job is not enqueued. Daily-digest uses it outside the Daily view.
   - `journalSnapshot` and `digestRevision` live in `LiveSyncService`.

   Alternative considered: moving only the connection and leaving the queue in `App`. Rejected, because every later view would then still reach into `App` for its refresh.

3. **Archive boundary.** `ArchiveView` injects `CatalogStore`, `ActivityStore` and `DisplayFormat`. What is still in `App` crosses as:
   - an input `commentCounts` (the existing `changeComments()` map);
   - an output `open` with `{ change, path? }`, which `App` routes to `openChange`.

   The filter text becomes local component state. `App`'s template renders `<archive-view>` where the archive section is now.

4. **SCSS conversion order.** First rename `styles.css` to `styles.scss` with no content change. Plain CSS is valid SCSS, so the compiled output is byte-equivalent apart from formatting. Then split the file:
   - `_tokens.scss`: the `:root` and `[data-theme]` custom properties, kept as CSS custom properties.
   - `_mixins.scss`: breakpoint mixins for the values in use (600, 760, 850, 1000, 1100, 1200 and 1650px), and a repository-color map with an `@each` that generates the 16 footer rules.
   - `_base.scss`: the leading global element rules (`*`, `body`, form controls, `button`, focus, `a`, and `.theme-toggle`). The shared primitives (`.panel`, `.section-heading`, `.badge`, `.chip`, `.card-documents`, `.card-repository`, `.status-dot`, `.compact-empty`) stay where they are in `styles.scss`. They sit mid-file, and a partial's CSS is emitted first, so moving them would reorder the cascade (ORCH-001, ANALYSIS-004). Later steps move them under the roadmap's move rule.
   - `styles.scss`: `@use`s the partials and keeps the not-yet-moved view sections in their current order.

   Rule order is preserved throughout, so the cascade does not change. `angular.json` sets `inlineStyleLanguage: "scss"` and the schematics default style to `scss`. The archive-only rules move to `archive-view.scss`, with selectors as written.

   Alternative considered: splitting the views' sections into partials in this step. Rejected, because each later step moves its own section into its component.

## Risks / Trade-offs

- **[Risk]** Moving the queue changes when refresh jobs run or how they supersede each other, which would bring back a race fixed in the last change. → **Mitigation:** identical job names, tokens and order. `app.reliability.spec.ts` and `app.live-status.spec.ts` move with retargeting-only edits. `c06-realtime.spec.ts` must pass, including on a repeat run.
- **[Risk]** The SCSS split reorders rules or the `@each` output differs, which shifts the cascade. → **Mitigation:** compare the compiled global CSS before and after, normalized for whitespace and comments, and require rule order and declarations to match. The only accepted difference is the archive rules leaving the global stylesheet.
- **[Risk]** Emulated encapsulation raises specificity on the archive selectors. → **Mitigation:** compare Archive screenshots in both themes at desktop and 600px widths against the baseline.
- **[Trade-off]** `ArchiveView` keeps an input and an output tied to `App` until reviews and the reader move in step 5.

## Migration Plan

Deploy as a normal dashboard build. There is no data, API or preference migration. Rollback is reverting the change's commits. The roadmap row for step 1 is set to done when the change completes.
