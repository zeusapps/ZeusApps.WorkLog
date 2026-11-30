# Design

## Context

See [proposal.md](proposal.md) for motivation and scope, and the [roadmap](../../../../docs/roadmaps/dashboard-modernization.md) for shared decisions. This design is needed because Ongoing data also drives Daily, the mixed journal refresh and the application timer.

`AppStore` already composes display, catalog, clock, navigation, feedback, activity, Daily, History and search features. `App` still owns Ongoing rows, board controls, review/read data and preference persistence. `board.ts`, `daily.ts`, `quiet.ts`, `reviews.ts` and `repository-colors.ts` already contain the domain calculations; preserve those algorithms.

The current Ongoing loader follows every timeline page and then reads unlinked observations under the same snapshot. `journal-view` starts its `view`, `activity` and `detail` parts in declared order, concurrently; registration order must not introduce sequencing. Daily receives the unfiltered board and saved order as inputs. The application timer handles expiry, quiet boundaries and local midnight, while the shell also handles live visibility recovery.

## Goals / Non-Goals

**Goals:** establish one owner for each moved state and projection, preserve page-lifetime controls across component recreation, remove the clock-armer adapter, and make the remaining shell boundaries explicit and testable.

**Non-Goals:** change board membership/ranking, review semantics, routes, preference format, API requests or timing policy; introduce a second store, new dependency or polling; move reader, shared review/read loading, persistence or global authorization/reporting before step 5; resolve the separate shell-extraction question.

## Decisions

### 1. Move Ongoing data and board state into `withOngoingData`

Add `state/with-ongoing-data.ts` to the existing root store after the catalog, activity, clock, navigation and History dependencies. It owns rows, unlinked entries/truncation, applied query, repository readiness, load epoch/disposal and the board controls: text filter, order, announcement, expansion, inbox scope and plain drag/drop metadata. Protected state changes only through intents. DOM events, elements and deferred focus work stay in `OngoingView`.

`fullBoard`, filtered board, counts, active-change summary, quiet lookup and per-card repository presentation become store projections/lookups using the existing pure functions. Keep the readiness rules distinct: change cards wait for activity for the selection; Daily additionally waits for Ongoing data for that selection. Do not silently replace the current stale/loading presentation while changing ownership. Preserve the current `now()`/tick and timezone dependency behavior.

Keep board filtering separate from Daily: Daily consumes `fullBoard`, never the text-filtered board. Page-lifetime filter, expansion and inbox scope survive navigation; they are not added to saved preferences. Rank changes preserve hidden cards, other columns and active changes outside the repository selection, retaining current pruning and entry limits. Dragging between columns remains rejected. Announcements and keyboard move results retain their current text and position calculations.

**Alternative:** keep controls in the component. Rejected because recreation would reset fields that currently live for the entire page lifetime. A separate store per view would also duplicate the board needed by Daily.

### 2. Preserve Ongoing loading and transfer exactly one refresh slot

Move `loadOngoing` without changing its `NewestLoads` key (`ongoing`), seven-day instant bounds, ticket grouping, repository serialization, error policy or snapshot paging. Only publish rows, unlinked results, applied query and scope after all reads succeed for the current epoch. An obsolete call follows `newest()`; superseded authorization failures remain session-wide errors. Retain previous readable results on failure and preserve existing error-clearing policy rather than adding History's policy to Ongoing.

Expose explicit load invalidation for shell destruction, and invalidate on root-store destruction too. View destruction does neither. Keep the one `NewestLoads.configure` host in `App`; no new reporter or authorization implementation is introduced.

Register `journal-view/view` through `withLiveRefresh` in `withOngoingData`, whose declared inputs include the already-composed History methods/projections. Its scope remains `view + ':' + JSON.stringify(selectedRepos) + ':' + historyRangeKey`. Dispatch remains History -> `loadHistory`, Archive -> successful no-op, and Ongoing/Daily -> `loadOngoing`. Preserve `view>activity>detail` start order and concurrent execution. `withActivity` retains `activity`; `App` retains `detail`. Remove only the transferred shell registration and its `registerShellParts()` placeholder. Keep `daily-digest`'s guarded and ordinary runs distinct and unchanged.

Adapt startup, repository changes, timezone acceptance, explicit refresh and detail loading to store intents/query projections. Detail and copy navigation keep their current query/snapshot and source identities.

**Alternative:** register separate refresh jobs per view. Rejected because it changes existing dispatch, scope reconciliation and completion semantics.

### 3. Compose Daily presentation after its inputs

Add `state/with-daily-presentation.ts` after `withDaily` and `withOngoingData`. It owns the current `todayView`, digest index, line-presentation lookup and blocker groups, using the existing `daily.ts` calculations. Require Daily data, Ongoing readiness and activity readiness before exposing Today and enabling copy. Preserve Today ordering, quiet exclusion, exact observation-set digest matching and the existing timezone read behavior.

`DailyView` reads these projections directly and loses its board/order inputs. It keeps URL navigation, copy interactions and its preference-change output; `withDaily` keeps data loading and remembered format/link choices. Do not consolidate the two Daily load entry points or duplicate board construction.

**Alternative:** move the board loader before `withDaily` and place everything in that slice. A late presentation feature expresses the cross-feature dependencies without coupling the established Daily loader to Ongoing internals.

### 4. Give time-driven refresh an application lifetime

Add a late `state/with-time-refresh.ts` after the required data and presentation features. Keep `withClock` as the time source and tick counter. The late feature owns the single timer, boundary calculation, reevaluation and cleanup; remove `arm`, `installArm` and the armer input/call from `withActivity`.

The shell starts the scheduler at the existing ready/startup boundary and stops it during shell teardown; root destruction also stops it. The shell's visibility/focus listeners delegate time reevaluation/pause to the feature and retain the current live-resume/activation sequence. Those listeners remain shell adapters until step 5 rather than creating a second set of browser subscriptions.

Rearm when successful Ongoing/activity data or accepted timezone changes alter the boundaries. The late feature observes those inputs so earlier slices need no callback into a later feature. Keep one timer, clear the previous handle before rearming, and preserve the existing maximum 60-second wake interval and hidden/not-ready guards. Test the concrete scheduling behavior; moving ownership must not introduce extra network or preference work.

Use the existing boundaries: ticket/ad-hoc expiry at seven elapsed days, quiet thresholds in the reporting timezone, and the next local day boundary. On reevaluation preserve the History evaluated-date check, relative-range/focused-day/custom-range guards, Daily refresh guard, then tick and rearm. A hidden/resumed page reevaluates elapsed time before live recovery can claim current state. Startup retry and repeated focus/visibility events must not create multiple timers. Component recreation never disposes application scheduling.

**Alternative:** move timer logic into early `withClock`. Rejected because it would make the basic clock depend on later History/Ongoing/Daily features or retain another temporary callback bridge.

### 5. Keep preference persistence as a shell boundary

Provide intents to restore the saved board order and apply the fitted order, plus a read-only board preference projection. A successful user reorder notifies the shell through an `OngoingView` output; the shell copies the projected order into its existing preferences and invokes the existing debounced save. Rendering, selector evaluation, refresh and time passing never save preferences.

Keep `persist()`'s whole-document byte fitting, document retention, failure notice and `lastSaved` policy in `App`. When fitting drops ranks, update the store through the fitted-order intent before later renders or saves can resurrect them. Do not use an automatic persistence effect: it would risk saves at restore/render time. Existing board-less preferences remain board-less until the same user action that creates board preferences today.

**Alternative:** add `withPreferences` now. Rejected because it crosses the agreed step 5 boundary and couples this refactor to reader retention and reporting policy.

### 6. Extract Ongoing presentation with narrow shared-data adapters

Create `views/ongoing-view.ts`, `.html` and `.scss` within the existing view switch. Include workspace overview, Review inbox and board. The view injects `AppStore` for moved state; typed inputs provide the shell-owned review list, read/comment decorations and editor selection. Typed outputs carry change/card/document selection, work-item drill-down, review selection, editor actions/changes, navigation and preference-save requests. Preserve multi-source copy selection and explicit document paths in shell handlers.

The agreed Review inbox boundary is presentation only. `App.loadReviews()` continues requesting `scope: 'all'` because the reader and card/archive badges also use those comments. `readSummary`, review/read refresh registrations, counts used by the reader, editor persistence and document mutations remain shell-owned. The view groups the input review list by the store-owned inbox scope without storing a second copy of the shared list. Changing scope does not fetch a different dataset.

Keep shared reader actions and global error handling in the shell. Compute any temporary per-card comment/updated-document decorations from the existing shared data once per input change, passing a keyed read-only projection rather than many per-card callbacks. Existing shared consumers keep narrow adapters until step 5.

Move DOM drag adapters and deferred keyboard-focus restoration to the view. Root state stores keys/stages/edges only; pending focus must not target a removed view or steal focus after navigation. Retain aria labels, live region, DOM classes, test IDs and visible content.

Move only Ongoing-specific styles and their responsive overrides. Shared review-entry markup also appears in the reader; keep those rules global. Keep repository dots, theme-level footer color rules, tokens, shared primitives and `TicketList` internals in their current valid scopes. Check later global rules and compiled cascade before accepting the extraction.

**Alternative:** move review/read loading with the inbox. Rejected because it would divide data and error ownership shared with the reader, ahead of step 5.

### 7. Share repository presentation lookups

Extend the catalog feature with a computed repository lookup containing existing labels and palette keys; retain fallback labels and the existing identity hash/palette algorithm. Ongoing's computed card presentation deduplicates usable repository identities once and derives the single-repository footer key. Sidebar and cards read the same lookup/fallback, so grouping, filtering and ranking cannot change colors. This satisfies the carried board/palette follow-up without changing color assignment or introducing caching outside the reactive inputs.

**Alternative:** retain repeated catalog scans and distinct-repository calculations in templates. That preserves output but leaves the roadmap follow-up and unnecessary rendering work behind.

## Risks / Trade-offs

- Shared review inputs can produce a large component boundary -> use typed keyed decorations and outputs, and preserve one owner for the raw shared data.
- Moved scheduling can double-load at midnight or leak timers -> test boundary advances, accepted timezone changes, repeated resume and both shell/root teardown with a controlled clock.
- Ongoing rows and unlinked entries can diverge during concurrent logging -> preserve one timeline snapshot across every page and the final unlinked read, and publish atomically.
- Preference trimming can leave an obsolete store order -> route fitted values back through an intent and assert later saves retain the fitted value.
- Component encapsulation can change review/card styles -> compare compiled cascade and deterministic desktop/narrow screenshots in both themes, including empty, filtered and expanded states.
- Test retargeting can weaken coverage -> preserve assertions in substance, keep shell integration coverage and run the existing browser suites unchanged.

## Migration Plan

No data migration or installation is required. Capture baseline behavior and screenshots, move Ongoing state/refresh ownership, then shared selectors/timing, then view/styles and remaining adapters. Each implementation milestone and completion requires the delegated reviews and acceptance evidence specified by the repository workflow. Keep local checkpoints after accepted milestones.

Rollback is a scoped revert of the refactor checkpoints; APIs and preference schema stay compatible. Installation, publication, archive and implementation require their respective later authorization. The final roadmap update records delivered ownership and retains the step 5 boundaries and separate shell question.
