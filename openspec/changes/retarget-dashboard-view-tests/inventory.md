# Inventory: dashboard unit tests (tasks 1.1 to 1.3)

Code baseline `81086ac`; work base `185f672`. All paths in this file are under `dashboard/src/` unless they say otherwise.

## 1. Baseline

- Runner total: **575 tests in 45 files**, no failed test in any run.
- `node_modules` was present, so `npm ci` was not run.

| Run | Wall time of `npm test --prefix dashboard` | Vitest duration | Result |
|---|---|---|---|
| 1 | 39.0 s | 18.28 s | 575 passed |
| 2 | 24.7 s | 14.88 s | 575 passed |
| 3 | 21.0 s | 12.84 s | 575 passed |

Logs: `artifacts/retarget-tests/run1.log` to `run3.log`, times in `times.txt`. Each run had a 15-minute limit.

Ten slowest files. The times come from three more runs with the JSON reporter (`report1.json` to `report3.json`). A file time is its test execution only, without import and environment setup.

| File | Tests | Median ms | Three runs ms |
|---|---|---|---|
| `app.reliability.spec.ts` | 78 | 7023 | 7023 / 7104 / 6231 |
| `app.board.spec.ts` | 30 | 3470 | 3470 / 3505 / 2929 |
| `app.daily.spec.ts` | 39 | 3110 | 3110 / 3469 / 3031 |
| `app.reviews.spec.ts` | 31 | 3099 | 3304 / 3099 / 2869 |
| `app.live-status.spec.ts` | 22 | 1900 | 1900 / 1987 / 1692 |
| `app.links.spec.ts` | 12 | 1750 | 1750 / 2027 / 1713 |
| `app.archive.spec.ts` | 6 | 1328 | 1121 / 1839 / 1328 |
| `app.spec.ts` | 7 | 1073 | 1073 / 1499 / 869 |
| `app.reader-position.spec.ts` | 3 | 977 | 977 / 1482 / 920 |
| `live-connection.spec.ts` | 13 | 284 | 1079 / 902 / 923 |

The tests that `docs/follow-ups.md` lists as failing now and then are .NET and Playwright tests. None of them is a dashboard unit test.

## 2. Root tests and their owners

The 11 root files hold **237 tests**. 225 move and 12 leave through the duplicate list (3 removed, 9 merged). No test is marked "cannot move": I found none that needs a product code change. The move is done and confirms this.

| Source file | Runner tests | Rows | Move | Leave |
|---|---|---|---|---|
| `app.archive.spec.ts` | 6 | 6 | 6 | 0 |
| `app.board.spec.ts` | 30 | 30 | 30 | 0 |
| `app.daily.spec.ts` | 39 | 39 | 35 | 4 |
| `app.detail-drawer.spec.ts` | 2 | 2 | 2 | 0 |
| `app.history.spec.ts` | 7 | 7 | 7 | 0 |
| `app.links.spec.ts` | 12 | 12 | 10 | 2 |
| `app.live-status.spec.ts` | 22 | 22 | 22 | 0 |
| `app.reader-position.spec.ts` | 3 | 3 | 3 | 0 |
| `app.reliability.spec.ts` | 78 | 78 | 72 | 6 |
| `app.reviews.spec.ts` | 31 | 31 | 31 | 0 |
| `app.spec.ts` | 7 | 7 | 7 | 0 |
| **Total** | **237** | **237** | **225** | **12** |

Rules that apply to many rows, so the rows do not repeat them:

- Test names do not change, except the one under "Reworded titles".
- Setup that reaches the store or the coordinator through the shell (`app.store`, `app["store"]`, `app.coordinator`) injects `AppStore` or `DashboardCoordinator` instead. The assertions stay.
- A slice or view setup that checks a save, or checks that there is no save, must register a ready preferences adapter. Without one, nothing is saved and a "no save" check passes for the wrong reason.
- Mount "coordinator" means the coordinator, the store and the services, with a fake browser adapter and no component.

### app.archive.spec.ts (6)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | Archive view and Open in editor > lists archived changes of the selected repositories newest first and applies the name filter | ArchiveView list and filter | `views/archive-view.spec.ts` | view ArchiveView |  |
| 2 | Archive view and Open in editor > keeps the name filter and the filtered list when the view switches away and back | shell view switch keeps the filter | `components/dashboard-shell.spec.ts` | shell |  |
| 3 | Archive view and Open in editor > renders the entries with their test IDs and emits the chosen change or document | ArchiveView rendering and outputs | `views/archive-view.spec.ts` | view ArchiveView |  |
| 4 | Archive view and Open in editor > posts only the document identity, line and preset, and reports a launch failure | coordinator openInEditor | `dashboard-coordinator.spec.ts` | coordinator | `app.unauthorized()` becomes `LiveSyncService.unauthorized()` |
| 5 | Archive view and Open in editor > remembers the editor preset in the preferences and ignores unknown values | shell `setEditor` | `components/dashboard-shell.spec.ts` | shell |  |
| 6 | Archive view and Open in editor > opens the reader's document at the first block at or below the top edge, in read and source views | reader `readerLine` and open in editor | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |

### app.board.spec.ts (30)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | loading and saving > loads a 7-day window and the unlinked observations under the timeline's snapshot | ongoing data load | `state/with-ongoing-data.spec.ts` | slice |  |
| 2 | loading and saving > performs no preference save when the board renders, refreshes, or the journal moves | shell save wiring (no save) | `components/dashboard-shell.spec.ts` | shell | a view mounted alone has no save wiring, so the check would be empty |
| 3 | loading and saving > saves nothing about the board for preferences that never had one | preference saving | `state/with-preferences.spec.ts` | slice | register a ready preferences adapter |
| 4 | loading and saving > drops the lowest ranks before a save that would exceed 64 KiB | preference saving | `state/with-preferences.spec.ts` | slice | register a ready preferences adapter |
| 5 | loading and saving > keeps the saved preferences within the server's byte count, which escapes some characters to 6 bytes | preference saving | `state/with-preferences.spec.ts` | slice | register a ready preferences adapter |
| 6 | loading and saving > offers only the copies that contain the requested document | OngoingView openCard and ReaderOverlay trackCopy | `components/dashboard-shell.spec.ts` | shell |  |
| 7 | loading and saving > sets a route-driven chooser target and clears it when the chooser closes | route, chooser and its close button | `components/dashboard-shell.spec.ts` | shell |  |
| 8 | loading and saving > loads a saved order and keeps it in later saves | preference saving | `state/with-preferences.spec.ts` | slice | register a ready preferences adapter |
| 9 | board rendering > lays out columns with counts, change cards in their stage, and the latest activity of each card | board rendering | `components/dashboard-shell.spec.ts` | shell | the "not contain Pick up where you left off" check stays over the whole shell (user decision in the ledger) |
| 10 | board rendering > shows both facts when task progress and recorded status disagree | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 11 | board rendering > shows ticket, follow-up, and ad-hoc cards with their labels and dates | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 12 | board rendering > uses stable shared palette cues for sidebar and distinct repository labels across card kinds | sidebar and cards share colours | `components/dashboard-shell.spec.ts` | shell |  |
| 13 | board rendering > expands an ad-hoc card in place and opens the drill-down for a ticket card | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 14 | board rendering > shows the quiet indication only on In-progress change cards, and the no-activity note on Proposed ones | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 15 | board rendering > notes truncated unlinked work and hides the note otherwise | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 16 | board rendering > shows the board's empty state without cards and a short line in an empty column | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 17 | board rendering > filters every column, shows that the filter is active, and clears it | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 18 | board rendering > does not remember the filter in preferences | preference content | `state/with-preferences.spec.ts` | slice | register a ready preferences adapter |
| 19 | board rendering > shows no change cards until the activity of the selection is loaded | board rendering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 20 | reordering > saves the whole column's order when a card moves with the keyboard actions | board order saved through the shell output | `components/dashboard-shell.spec.ts` | shell |  |
| 21 | reordering > keeps the order across a reload of the saved preferences | board order saved through the shell output | `components/dashboard-shell.spec.ts` | shell |  |
| 22 | reordering > keeps focus on the moved card's action and announces the new position | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 23 | reordering > moves past cards hidden by the filter and ranks every card of the column | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 24 | reordering > does not steal focus when navigation happens before the keyboard focus restore | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 25 | reordering > drops queued focus restoration when the Ongoing view is destroyed | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 26 | reordering > retains board and review scope controls when the routed view is recreated | controls survive a routed view change | `components/dashboard-shell.spec.ts` | shell |  |
| 27 | reordering > rejects a drop from another column and accepts one inside the column | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 28 | reordering > drops after a card when the pointer is in its lower half and ignores a drop onto itself | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 29 | reordering > drops ranks of archived changes and expired cards on the next save | reordering | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 30 | reordering > keeps the rank of an active change that the repository selection hides, also in the saved preferences | reordering and saved order | `components/dashboard-shell.spec.ts` | shell | changed in group 3: the saved order comes from the shell's `rememberBoardOrder`, so a view mounted alone saves no order |

### app.daily.spec.ts (39)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | Daily view rendering and loading > requests the digest with the start of today, the zone, the selection, and no day by default | request body (D8) | leaves; check kept in `state/with-daily.spec.ts` | - | done in group 3 |
| 2 | Daily view rendering and loading > shows a loading state and does not copy until the Ongoing rows for the selection have loaded | loading state | `views/daily-view.spec.ts` | view DailyView |  |
| 3 | Daily view rendering and loading > sends the selected day and the repository selection | request body (D7) | leaves; check kept in `state/with-daily.spec.ts` | - | done in group 3 |
| 4 | Daily view rendering and loading > renders Today from the board first, then Yesterday in the server order, then Blockers | rendering | `views/daily-view.spec.ts` | view DailyView |  |
| 5 | Daily view rendering and loading > shows today's status and summary on a Today line, the others collapsed, and only the title for a card with nothing today | rendering | `views/daily-view.spec.ts` | view DailyView |  |
| 6 | Daily view rendering and loading > collapses other observations of a Yesterday line and shows an unlinked line by its summary only | rendering | `views/daily-view.spec.ts` | view DailyView |  |
| 7 | Daily view rendering and loading > states that no earlier work exists and still shows Today | rendering | `views/daily-view.spec.ts` | view DailyView |  |
| 8 | Daily view rendering and loading > lists Today in the saved priority order | rendering | `views/daily-view.spec.ts` | view DailyView |  |
| 9 | Daily view rendering and loading > identifies the repository of each line | rendering | `views/daily-view.spec.ts` | view DailyView |  |
| 10 | Daily view navigation > steps to the previous and next recorded days through the URL | day stepping | `views/daily-view.spec.ts` | view DailyView |  |
| 11 | Daily view navigation > disables stepping where no neighbouring recorded day exists | day stepping | `views/daily-view.spec.ts` | view DailyView |  |
| 12 | Daily view navigation > reads the day from the URL when the route changes and loads when it changes | route reading | `dashboard-coordinator.spec.ts` | coordinator |  |
| 13 | Daily view navigation > ignores an invalid day in the URL | route reading | `dashboard-coordinator.spec.ts` | coordinator |  |
| 14 | Daily view navigation > falls back to the last recorded day when the server rejects the selected day | server rejects the day (D9) | leaves; check kept in `state/with-daily.spec.ts` | - | done in group 3 |
| 15 | Daily view navigation > refreshes with the data refresh while the Daily view is open, and not otherwise | data refresh and digest revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 16 | Daily view navigation > reloads Daily when only the digest revision moved, and not for an unchanged vector | data refresh and digest revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 17 | Daily view navigation > asks for the new day's digest after the date rolls over | date rollover | `state/with-daily.spec.ts` | slice |  |
| 18 | Daily view preferences > performs no preference save when it renders, refreshes, or steps through days, and never saves the board order | shell save wiring of Daily | `components/dashboard-shell.spec.ts` | shell |  |
| 19 | Daily view preferences > remembers the copy format and the links choice, and never remembers the day | shell save wiring of Daily | `components/dashboard-shell.spec.ts` | shell |  |
| 20 | Daily view preferences > ignores an unknown format and defaults to text without links | format normalization (D10) | leaves; check kept in `state/with-daily.spec.ts` | - | done in group 3 |
| 21 | Copy for daily > copies the plain-text block without links by default | copy | `views/daily-view.spec.ts` | view DailyView |  |
| 22 | Copy for daily > copies Markdown with ticket links when chosen | copy | `views/daily-view.spec.ts` | view DailyView |  |
| 23 | Copy for daily > copies Markdown without links as plain IDs | copy | `views/daily-view.spec.ts` | view DailyView |  |
| 24 | Copy for daily > offers the text for manual copying when the clipboard is unavailable | copy | `views/daily-view.spec.ts` | view DailyView |  |
| 25 | Copy for daily > copies nothing before the digest and the board are loaded | copy | `views/daily-view.spec.ts` | view DailyView |  |
| 26 | Daily agent digests > shows a matching structured digest as Done and Next lists with the mark, status and collapsed observations unchanged | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 27 | Daily agent digests > shows an earlier single-text digest without lists under Done with the mark | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 28 | Daily agent digests > shows an earlier single-text digest with the server's single Done bullet under Done with the mark | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 29 | Daily agent digests > shows the latest summary as one Done bullet when no digest matches, with no mark | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 30 | Daily agent digests > keeps one digest issue across repeated failure and clears it after an absent or null successful response | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 31 | Daily agent digests > shows a matching digest on a Today line | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 32 | Daily agent digests > falls back to the latest summary when a later observation made the digest stale | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 33 | Daily agent digests > shows the latest summary when the digest covers observations of another day split | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 34 | Daily agent digests > uses the no-summary label when a line has neither digest nor summary | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 35 | Daily agent digests > blockers > lists the blockers of a Today digest with the line's ticket | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 36 | Daily agent digests > blockers > says that no blockers are recorded when no Today line has blocker bullets | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 37 | Daily agent digests > blockers > does not list a Yesterday digest's blockers | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 38 | Daily agent digests > copy > copies labelled bullets in plain text, with the derived Blockers and no mark | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |
| 39 | Daily agent digests > copy > copies Markdown with links as - lists | digests and blockers | `views/daily-view.spec.ts` | view DailyView |  |

### app.detail-drawer.spec.ts (2)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | DetailDrawer preparation > keeps backdrop and close-button events connected to the close intent | close intent | `components/detail-drawer.spec.ts` | component DetailDrawer |  |
| 2 | DetailDrawer preparation > uses DashboardShell's one document keyboard dispatcher and preserves detail-first Escape handling | shell keyboard dispatcher | `components/dashboard-shell.spec.ts` | shell |  |

### app.history.spec.ts (7)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | History pagination across refreshes > focuses the selected day before loading that History range through the store owner | shell `focusHistoryDay` | `components/dashboard-shell.spec.ts` | shell |  |
| 2 | History pagination across refreshes > keeps every loaded row when a refresh follows Load more | History pagination | `state/with-history.spec.ts` | slice |  |
| 3 | History pagination across refreshes > never mixes snapshots in a refreshed result | History pagination | `state/with-history.spec.ts` | slice |  |
| 4 | History pagination across refreshes > re-issues a Load more that a refresh superseded from the refreshed snapshot | History pagination | `state/with-history.spec.ts` | slice |  |
| 5 | History pagination across refreshes > resolves a refresh as applied even when the reissued Load more fails, and reports that failure itself | History pagination | `state/with-history.spec.ts` | slice |  |
| 6 | History pagination across refreshes > resets to the first page when the scope changes | History pagination | `state/with-history.spec.ts` | slice |  |
| 7 | History pagination across refreshes > does not re-issue a superseded Load more after the scope changed | History pagination | `state/with-history.spec.ts` | slice |  |

### app.links.spec.ts (12)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | ticket and repository links > renders a link for a linkable ticket and no anchor for an unlinkable one, with a copy action for both | ticket links and copy action | `views/ongoing-view.spec.ts` | view OngoingView | changed in group 2: the board is mounted, not `TicketList` alone, so the selectors stay and the test still checks that board cards use the list |
| 2 | ticket and repository links > opens a ticket link only through the explicit external navigation handler | external navigation | `views/ongoing-view.spec.ts` | view OngoingView | changed in group 2: the board is mounted, not `TicketList` alone, so the selectors stay and the test still checks that board cards use the list |
| 3 | ticket and repository links > shows repository and branch links in the drill-down, and none for a local repository | drill-down links | `components/detail-drawer.spec.ts` | component DetailDrawer | `app.store.associatedChanges()` becomes `AppStore.associatedChanges()` |
| 4 | ticket and repository links > copies a ticket ID and falls back to a manual copy field when the clipboard is unavailable | copy fallback | `views/ongoing-view.spec.ts` | view OngoingView | changed in group 2: the board is mounted, not `TicketList` alone, so the selectors stay and the test still checks that board cards use the list |
| 5 | History ticket filter > sends the trimmed filter only when set, shows an indicator, and clears it | ticket filter indicator | `views/history-view.spec.ts` | view HistoryView |  |
| 6 | History ticket filter > remembers the filter with the other History controls | saved History ticket | `state/with-history.spec.ts` | slice | register a ready preferences adapter |
| 7 | quiet active changes > marks a 15-day change quiet with its latest date, leaves a 13-day change alone, and flags a change without activity | quiet chips (D12) | leaves; check kept in `views/ongoing-view.spec.ts` | - | done in group 2 |
| 8 | quiet active changes > claims nothing until the activity of the current selection is loaded | quiet chips | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 9 | quiet active changes > loads the activity on Ongoing work and not on History, and reloads when the journal snapshot moves | activity loading (D11) | leaves; check kept in `state/with-activity.spec.ts` | - | done in group 2 |
| 10 | links in the application window > opens a ticket link through the server, once, and opens no window | shell link guard in the app window | `components/dashboard-shell.spec.ts` | shell |  |
| 11 | links in the application window > opens a reader link the right way, in the window: true | reader link | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 12 | links in the application window > opens a reader link the right way, in the window: false | reader link | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |

### app.live-status.spec.ts (22)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | first launch before the first live revision (ORCH-023) > loads the ongoing view on activation without waiting for a live revision | activation before the first revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 2 | first launch before the first live revision (ORCH-023) > loads the history view on activation without waiting for a live revision | activation before the first revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 3 | first launch before the first live revision (ORCH-023) > loads the archive view on activation without waiting for a live revision | activation before the first revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 4 | first launch before the first live revision (ORCH-023) > loads the daily view on activation without waiting for a live revision | activation before the first revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 5 | first launch before the first live revision (ORCH-023) > shows Live only after the first revision has reconciled the visible data | activation before the first revision | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 6 | connecting and hidden-tab states (DEV-044, DEV-045) > starts in a neutral connecting state with no bar, even after the grace period | header, bar and announcer | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 7 | connecting and hidden-tab states (DEV-044, DEV-045) > keeps a first snapshot that arrives while the tab is hidden pending without pausing, then reconciles to Live | hidden tab and focus | `state/live-sync.spec.ts` | slice (service and store) | checked in group 4: no refresh part needs the coordinator |
| 8 | connecting and hidden-tab states (DEV-044, DEV-045) > is not Live while a newer revision waits for a hidden tab, and reconciles after it becomes visible (ANALYSIS-781) | hidden tab and focus | `state/live-sync.spec.ts` | slice (service and store) | checked in group 4: no refresh part needs the coordinator |
| 9 | connecting and hidden-tab states (DEV-044, DEV-045) > does not pause when window focus resumes before the visibility change (ANALYSIS-781) | hidden tab and focus | `state/live-sync.spec.ts` | slice (service and store) | checked in group 4: no refresh part needs the coordinator |
| 10 | reader status follows the grace period (ANALYSIS-782, QA-650) > never shows or announces Reconnecting in the open reader for a reconcile shorter than the grace period | reader status strip | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 11 | reader status follows the grace period (ANALYSIS-782, QA-650) > shows the connecting state on the reader dot and strip, not Live | reader status strip | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 12 | presented status details > shows Reconnecting on the header only after the grace period | header indicator | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 13 | presented status details > shows paused, not Live, when paused and reconnecting happen with no rendering between (ANALYSIS-800) | reader status strip | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 14 | presented status details > retries a failed refresh on the first visible apply after a deferral, whichever event comes first | retry after deferral | `state/live-sync.spec.ts` | slice (service and store) |  |
| 15 | live status presentation > shows no page-level bar while Live and exposes the state on the header indicator | page bar, header, announcer | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 16 | live status presentation > does not show a Reconnecting bar for a reconciliation shorter than the grace period | page bar, header, announcer | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 17 | live status presentation > shows the Reconnecting bar once the grace period has passed and removes it when Live returns | page bar, header, announcer | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 18 | live status presentation > shows the paused bar with Retry immediately and announces it politely | page bar, header, announcer | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 19 | keyboard focus during Retry updates (ANALYSIS-705) > keeps focus in the reader when the reader Retry is activated while focused | focus on reader Retry | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 20 | keyboard focus during Retry updates (ANALYSIS-705) > moves focus to a focusable page element when the page Retry is activated while focused | focus on page Retry | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |
| 21 | keyboard focus during Retry updates (ANALYSIS-705) > leaves focus in a draft when Retry is triggered by pointer (reader) | focus on reader Retry | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 22 | keyboard focus during Retry updates (ANALYSIS-705) > leaves focus in a draft when Retry is triggered by pointer (page) | focus on page Retry | `components/dashboard-shell.live-status.spec.ts` | shell | topic file, the owner's first file would pass 600 lines |

### app.reader-position.spec.ts (3)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | reader position across a live read-baseline refresh > keeps the saved position of a document when a baseline refresh lands before the position is restored | reading position | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 2 | reader position across a live read-baseline refresh > still keeps the reading position when a baseline refresh renders a document that was already restored | reading position | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 3 | reader position across a live read-baseline refresh > restores the saved position at once, so a baseline refresh during the restore cannot cancel a smooth scroll | reading position | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |

### app.reliability.spec.ts (78)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | history range > starts through the DashboardShell view lifecycle adapter exactly once | shell start lifecycle | `components/dashboard-shell.startup.spec.ts` | shell |  |
| 2 | history range > recreates History from store state and routes selected work into the shell detail and reader | History recreation, detail and reader routing | `components/dashboard-shell.spec.ts` | shell |  |
| 3 | history range > does not steal focus from a connected reader input used while a document navigation is pending | reader focus | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 4 | history range > uses the default relative range for a saved range without a kind and rolls it forward | startup restores the range | `dashboard-coordinator.spec.ts` | coordinator |  |
| 5 | history range > shows the server's version label in the footer | footer version | `components/dashboard-shell.startup.spec.ts` | shell |  |
| 6 | history range > shows no version label when the server sends none | footer version | `components/dashboard-shell.startup.spec.ts` | shell |  |
| 7 | history range > accepts an existing protected session after a spent launch token | real browser adapter clears the launch fragment | `components/dashboard-shell.startup.spec.ts` | shell |  |
| 8 | history range > does not enter the workspace when a spent launch token cannot prove the existing session | spent token rejected (D1) | leaves; check kept in `dashboard-coordinator.spec.ts` | - | done in group 5 |
| 9 | history range > shows a retry after startup failure and keeps startup retries single-flight | startup retry UI | `components/dashboard-shell.startup.spec.ts` | shell |  |
| 10 | history range > retries a network-failed launch token from memory without starting a browser interval | startup retry (D2) | leaves; check kept in `dashboard-coordinator.spec.ts` | - | done in group 5 |
| 11 | history range > does not write dates when History loads and saves the timezone only after the user chose it | History load and timezone choice through `acceptedHistoryTimezone` | `components/dashboard-shell.spec.ts` | shell |  |
| 12 | history range > rejects an invalid timezone inline without querying or remembering it | timezone rejection | `state/with-history.spec.ts` | slice | register a ready preferences adapter |
| 13 | history range > keeps the previous zone, results and saved preferences when the server rejects a zone the browser accepts | timezone rejection | `state/with-history.spec.ts` | slice | register a ready preferences adapter |
| 14 | history range > invalidates a delayed History response when the application shell is destroyed | shell destroy | `components/dashboard-shell.teardown.spec.ts` | shell |  |
| 15 | history range > ignores a saved zone the server rejects and starts in the server zone | startup timezone probe | `dashboard-coordinator.spec.ts` | coordinator |  |
| 16 | history range > keeps a saved zone and starts normally when the start-up probe fails for another reason | startup timezone probe | `dashboard-coordinator.spec.ts` | coordinator |  |
| 17 | history range > does not treat a 400 with another message as a rejected zone | startup timezone probe | `dashboard-coordinator.spec.ts` | coordinator |  |
| 18 | history range > rejects a range whose start follows its end before querying | invalid date range (D6) | leaves; check kept in `state/with-history.spec.ts` | - | done in group 5 |
| 19 | history range > keeps a focused day transient so the remembered range survives | focused day is transient | `state/with-history.spec.ts` | slice | register a ready preferences adapter |
| 20 | coordinator teardown boundaries > ignores a delayed bootstrap completion after session disposal | coordinator disposal | `dashboard-coordinator.spec.ts` | coordinator |  |
| 21 | coordinator teardown boundaries > does not publish catalog, preferences, or startup completion after parallel loads finish post-disposal | coordinator disposal | `dashboard-coordinator.spec.ts` | coordinator |  |
| 22 | coordinator teardown boundaries > does not activate a live scope when visibility resume completes after disposal | coordinator disposal | `dashboard-coordinator.spec.ts` | coordinator |  |
| 23 | coordinator teardown boundaries > unsubscribes the sole router listener so late navigation events cannot start work | coordinator disposal | `dashboard-coordinator.spec.ts` | coordinator |  |
| 24 | bounded preferences > keeps the most recent 100 reading positions and 200 remembered documents | reader scroll saves bounded positions | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 25 | bounded preferences > reports repeated save failures once, without the global error | save failure notice (D4) | leaves; check kept in `state/with-preferences.spec.ts` | - | done in group 5 |
| 26 | shared Search shell teardown > cancels the debounce and prevents a delayed result from publishing after DashboardShell destruction | shell destroy | `components/dashboard-shell.teardown.spec.ts` | shell |  |
| 27 | revision-driven updates > a load superseded by a foreground call of the same loader (ANALYSIS-702) > ends Live with no new revision when a scope change reloads the reviews during a live reconcile | superseded load during reconcile | `components/dashboard-shell.live-status.spec.ts` | shell | the scope change goes through the shell `selectAll` |
| 28 | revision-driven updates > a load superseded by a foreground call of the same loader (ANALYSIS-702) > still fails the reconcile when the newer call genuinely fails | superseded load during reconcile | `components/dashboard-shell.live-status.spec.ts` | shell | the scope change goes through the shell `selectAll` |
| 29 | revision-driven updates > a load superseded by a foreground call of the same loader (ANALYSIS-702) > sets DashboardShell authorization state for a superseded search when the replacement is unauthorized | superseded search | `state/with-search.spec.ts` | slice | title reworded. Old: "sets DashboardShell authorization state for a superseded search when the replacement is unauthorized". New: "sets the authorization state for a superseded search when the replacement is unauthorized". `app.unauthorized()` becomes `LiveSyncService.unauthorized()` |
| 30 | revision-driven updates > a load superseded by a foreground call of the same loader (ANALYSIS-702) > sets DashboardShell authorization state for a search superseded by a cleared query | superseded search (D5) | leaves; check kept in `state/with-search.spec.ts` | - | done in group 5 |
| 31 | revision-driven updates > a load superseded by a foreground call of the same loader (ANALYSIS-702) > keeps the journal revision pending when a live History reload is superseded by Load more (ANALYSIS-740) | superseded History reload | `state/with-history.spec.ts` | slice |  |
| 32 | revision-driven updates > attaches task anchors again after the rendered document is replaced by a read-baseline refresh | task anchors | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 33 | revision-driven updates > does no REST work for identical vectors and has no periodic catalog poll | no periodic poll; reads `DashboardShell` | `components/dashboard-shell.startup.spec.ts` | shell |  |
| 34 | revision-driven updates > settles the startup Snapshot and keeps duplicate checkpoints Live | startup snapshot | `dashboard-coordinator.live.spec.ts` | coordinator |  |
| 35 | revision-driven updates > uses one Daily read for the initial Snapshot, overlapping activation, and journal or digest revisions | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 36 | revision-driven updates > keeps Daily journal and digest revisions pending when the single Daily read fails | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 37 | revision-driven updates > does not publish a superseded Daily response while the latest selected day is pending | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 38 | revision-driven updates > keeps reconciliation pending until the latest Daily timezone scope succeeds | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 39 | revision-driven updates > keeps reconciliation pending until the latest Daily repositories scope succeeds | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 40 | revision-driven updates > keeps reconciliation pending until the latest Daily local-day scope succeeds | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 41 | revision-driven updates > drains the latest Daily scope after a stale error and keeps a current authorization failure real | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 42 | revision-driven updates > loads Daily once when the active view changes after journal and digest updates | Daily revision handling | `dashboard-coordinator.daily-refresh.spec.ts` | coordinator |  |
| 43 | revision-driven updates > refreshes document-scoped data once on a document revision and leaves journal views alone | document revision refresh | `state/with-reader.live.spec.ts` | slice |  |
| 44 | revision-driven updates > does not lose the reads revision when a same-document baseline response overlaps a document refresh | document revision refresh | `state/with-reader.live.spec.ts` | slice |  |
| 45 | revision-driven updates > keeps a comment draft and pending revisions when the baseline retry fails | document revision refresh | `state/with-reader.live.spec.ts` | slice |  |
| 46 | revision-driven updates > releases reader focus captures after failed document and baseline requests | focus captures and presentation bridge | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 47 | revision-driven updates > releases a captured navigation element when its queued render restore becomes stale | focus captures and presentation bridge | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 48 | revision-driven updates > does not schedule through a detached document host or cancel the newer host capture | focus captures and presentation bridge | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 49 | revision-driven updates > does not revive the same adapter object for a baseline read started in its old attachment | focus captures and presentation bridge | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 50 | revision-driven updates > does not publish an initial baseline response after its document is closed | baseline loading | `state/with-reader.live.spec.ts` | slice |  |
| 51 | revision-driven updates > does not let an older initial baseline overwrite the document opened after it | baseline loading | `state/with-reader.live.spec.ts` | slice |  |
| 52 | revision-driven updates > does not publish or auto-mark an initial baseline after authorization loss | baseline loading | `state/with-reader.live.spec.ts` | slice and coordinator | changed in group 5: attaches the coordinator, whose session adapter handles the lost authorization; a slice alone publishes the document |
| 53 | revision-driven updates > rejects an old selection baseline and follows up for the newer logical document | baseline loading | `state/with-reader.live.spec.ts` | slice |  |
| 54 | revision-driven updates > reconciles a newer selected document after an overlapped baseline is superseded | baseline loading | `state/with-reader.live.spec.ts` | slice |  |
| 55 | revision-driven updates > reconciles a documents-only revision after navigation and an identical checkpoint | baseline loading | `state/with-reader.live.spec.ts` | slice |  |
| 56 | revision-driven updates > does not steal focus or scroll changed while a read baseline is loading | focus and scroll during a baseline load | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 57 | revision-driven updates > keeps a newer connected input focused when the delayed reader-focus restore runs | focus and scroll during a baseline load | `components/reader-overlay.focus.spec.ts` | component ReaderOverlay |  |
| 58 | revision-driven updates > releases foreground revision waiters and ignores a catalog response after destruction | shell destroy | `components/dashboard-shell.teardown.spec.ts` | shell |  |
| 59 | revision-driven updates > does not start or publish Ongoing work when startup resumes after shell destruction | shell destroy | `components/dashboard-shell.teardown.spec.ts` | shell |  |
| 60 | revision-driven updates > does not request an Ongoing next page or unlinked entries after destruction during page one | shell destroy | `components/dashboard-shell.teardown.spec.ts` | shell |  |
| 61 | revision-driven updates > does not paginate or read unlinked entries after destruction during a later Ongoing page | shell destroy | `components/dashboard-shell.teardown.spec.ts` | shell |  |
| 62 | revision-driven updates > stops revision follow-up after a protected reconciliation request returns 401 | 401 stops follow-up | `state/with-reader.live.spec.ts` | slice and coordinator | attaches the coordinator, so the lost authorization has its session adapter as before |
| 63 | revision-driven updates > refreshes only the active History snapshot on journal changes | journal revision refresh | `state/with-history.spec.ts` | slice |  |
| 64 | revision-driven updates > reloads full document metadata after a documents-only archive change without retransmitting unchanged text | document validation | `state/with-reader.live.spec.ts` | slice |  |
| 65 | revision-driven updates > keeps unchanged document validation conditional when its archive metadata is stable | document validation | `state/with-reader.live.spec.ts` | slice |  |
| 66 | revision-driven updates > retains document invalidation during comment saving and reads it after the save settles | document validation | `state/with-reader.live.spec.ts` | slice |  |
| 67 | revision-driven updates > shows an accessible paused status and preserves the last successful refresh | paused status (D3) | leaves; check kept in `components/dashboard-shell.live-status.spec.ts` | - | done in group 5 |
| 68 | revision-driven updates > connection status inside the open reader > shows live truthfully, with one live region and a state-bound dot | reader strip, header and announcer together | `components/dashboard-shell.live-status.spec.ts` | shell |  |
| 69 | revision-driven updates > connection status inside the open reader > shows reconnecting truthfully, with one live region and a state-bound dot | reader strip, header and announcer together | `components/dashboard-shell.live-status.spec.ts` | shell |  |
| 70 | revision-driven updates > connection status inside the open reader > shows paused truthfully, with one live region and a state-bound dot | reader strip, header and announcer together | `components/dashboard-shell.live-status.spec.ts` | shell |  |
| 71 | revision-driven updates > connection status inside the open reader > retries once from the reader without closing it or touching the document | reader Retry | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 72 | revision-driven updates > connection status inside the open reader > restores the header status live region when the reader closes | header live region returns | `components/dashboard-shell.live-status.spec.ts` | shell |  |
| 73 | revision-driven updates > expires an Ongoing card exactly seven days after its last recorded instant without REST reads | board expiry and quiet by time | `state/with-ongoing-data.spec.ts` | slice |  |
| 74 | revision-driven updates > schedules quiet state by selected-zone calendar day and keeps explicit History dates unchanged | board expiry and quiet by time | `state/with-ongoing-data.spec.ts` | slice |  |
| 75 | revision-driven updates > reevaluates relative History at Warsaw midnight after the 23-hour DST day without unrelated reads or writes | time rollover | `state/with-time-refresh.spec.ts` | slice | registers a ready preferences adapter |
| 76 | revision-driven updates > routes History rollovers through the final loader instance and keeps custom and focused ranges guarded | time rollover | `state/with-time-refresh.spec.ts` | slice | registers a ready preferences adapter |
| 77 | revision-driven updates > loads Daily for the new Warsaw day while retaining an explicitly selected past day | time rollover | `state/with-time-refresh.spec.ts` | slice | registers a ready preferences adapter |
| 78 | revision-driven updates > reevaluates a long-hidden Ongoing view before one authoritative resume while preserving its route and draft | resume after a long hidden time | `components/dashboard-shell.live-status.spec.ts` | shell | the hidden check comes from the shell's browser adapter |

### app.reviews.spec.ts (31)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | read baselines in the reader > records the displayed revision on the first open and highlights nothing | read baselines | `state/with-reader.spec.ts` | slice | `ReaderOverlay` delegating calls (`markRead`, `saveComment`, ...) become the same store calls |
| 2 | read baselines in the reader > highlights what an agent changed after the last read, and Mark as read clears it | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 3 | read baselines in the reader > shows a live agent edit of the open document against the last read without moving the baseline | read baselines | `state/with-reader.spec.ts` | slice | `ReaderOverlay` delegating calls (`markRead`, `saveComment`, ...) become the same store calls |
| 4 | read baselines in the reader > does not highlight the user's own comment when the document was read just before saving it | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 5 | read baselines in the reader > keeps an unread agent edit highlighted when the user saves a comment after it | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 6 | read baselines in the reader > treats a stale mark as a conflict and keeps the baseline | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 7 | read baselines in the reader > marks every document of the open change read | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 8 | read baselines in the reader > reports a deleted document without claiming the dashboard connection failed | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 9 | read baselines in the reader > reports a read-state storage failure with one aggregate retry hint | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 10 | read baselines in the reader > summarizes mixed mark outcomes while retaining successful fingerprints | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 11 | read baselines in the reader > stops a change-wide mark on authorization loss and reports other failures separately | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 12 | read baselines in the reader > gives a fresh dashboard launch action when marking one document loses authorization | read baselines | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | calls the reader, as before |
| 13 | read baselines in the reader > shows nothing to compare when the baseline cannot be read, and still renders the document | read baselines | `state/with-reader.spec.ts` | slice | `ReaderOverlay` delegating calls (`markRead`, `saveComment`, ...) become the same store calls |
| 14 | removed since last read > lists the comments that were in the last read and are gone, with their quote | removed since last read | `state/with-reader.spec.ts` | slice |  |
| 15 | removed since last read > keeps a comment that is still present, even when its text was edited | removed since last read | `state/with-reader.spec.ts` | slice |  |
| 16 | updated since read > compares stored fingerprints with the catalog and clears the hint when the opened content is unchanged | updated since read | `state/with-review-state.spec.ts` | slice |  |
| 17 | updated since read > keeps the hint, and shows the differences, when the content really changed | updated since read | `state/with-review-state.spec.ts` | slice |  |
| 18 | updated since read > shows the chips on change cards | comment and updated chips | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 19 | open review comments panel > requests every scope for the selected repositories and groups the active ones by change | review panel | `views/ongoing-view.spec.ts` | view OngoingView |  |
| 20 | open review comments panel > opens a listed comment at its note | coordinator openReview | `dashboard-coordinator.spec.ts` | coordinator |  |
| 21 | open review comments panel > scrolls the reader to the note of the listed comment | scroll to note or heading | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines; the selector starts at `.markdown`, because the fixture element is the reader; the selector starts at `.markdown`, because the fixture element is the reader |
| 22 | open review comments panel > still resolves a heading whose slug starts with review- | scroll to note or heading | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines; the note is appended to the fixture element, which is the reader; the note is appended to the fixture element, which is the reader |
| 23 | open review comments panel > refreshes the overview only when the document revision moves | overview refresh | `state/with-review-state.spec.ts` | slice |  |
| 24 | open review comments panel > drops the comment from the overview after the agent removes its marker | overview refresh | `views/ongoing-view.spec.ts` | view OngoingView | changed in group 3: the test reads `commentCount` and `reviewTotal`, which the view derives, so a slice mount cannot keep the assertions |
| 25 | open review comments panel > shows the open comments of the change in the reader | reader comment menu | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines |
| 26 | navigating between changes > steps through the changes with the buttons and wraps around | change navigation | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines |
| 27 | navigating between changes > answers [ and ] unless the user is typing | shell keyboard dispatcher for [ and ] | `components/dashboard-shell.spec.ts` | shell |  |
| 28 | navigating between changes > highlights the changed lines of the source view and offers the same stops | change navigation and scroll | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines |
| 29 | navigating between changes > keeps the post-render work of an explicit load when a live poll that renders nothing starts right after it (ANALYSIS-701) | change navigation and scroll | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines |
| 30 | navigating between changes > still cancels the post-render work when the document is closed before the timer runs | change navigation and scroll | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines |
| 31 | navigating between changes > uses a focusable document-level stop when a large comparison is incomplete, including an empty current document | change navigation and scroll | `components/reader-overlay.reviews.spec.ts` | component ReaderOverlay | topic file, the owner's first file would pass 600 lines |

### app.spec.ts (7)

| # | Test (describe path > title) | Owner of the behavior | Target | Mounts | Note |
|---|---|---|---|---|---|
| 1 | Angular workspace behavior > keeps reader and detail instances under the real root shell across presentation states | whole root composition | `components/dashboard-shell.spec.ts` | whole App |  |
| 2 | Angular workspace behavior > retains an existing-note edit across document navigation and a conflict reload | note edit and conflict | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 3 | Angular workspace behavior > keeps a document switch when an earlier catalog notification finishes during loading | document switch during a catalog refresh | `state/with-reader.spec.ts` | slice |  |
| 4 | Angular workspace behavior > defaults to design and honors the remembered task document | coordinator openChange | `dashboard-coordinator.spec.ts` | coordinator |  |
| 5 | Angular workspace behavior > shows full relative paths, explicit current state, local filtering and source-reference context | document picker and source context | `components/reader-overlay.spec.ts` | component ReaderOverlay |  |
| 6 | Angular workspace behavior > dismisses the mobile selector without closing the reader | mobile selector Escape | `components/reader-overlay.spec.ts` | component ReaderOverlay | `app.keyboard(event)` becomes `ReaderOverlay.handleKeyboard(event)` |
| 7 | Angular workspace behavior > scopes active changes without manufacturing journal activity | `activeChanges` | `state/with-ongoing-data.spec.ts` | slice |  |

## 3. Target files

One test file per owner (user decision in the ledger). A second file by topic, `<owner>.<topic>.spec.ts`, is made only when the first passes about 600 lines with its setup. Final state of the files that received a test of a root file. No file passes 600 lines.

| Target file | Tests | Lines |
|---|---|---|
| `components/dashboard-shell.live-status.spec.ts` | 15 | 369 |
| `components/dashboard-shell.spec.ts` | 20 | 600 |
| `components/dashboard-shell.startup.spec.ts` | 6 | 102 |
| `components/dashboard-shell.teardown.spec.ts` | 6 | 189 |
| `components/detail-drawer.spec.ts` | 2 | 60 |
| `components/reader-overlay.focus.spec.ts` | 7 | 256 |
| `components/reader-overlay.reviews.spec.ts` | 18 | 478 |
| `components/reader-overlay.spec.ts` | 17 | 488 |
| `dashboard-coordinator.daily-refresh.spec.ts` | 8 | 330 |
| `dashboard-coordinator.live.spec.ts` | 8 | 176 |
| `dashboard-coordinator.spec.ts` | 17 | 397 |
| `state/live-sync.spec.ts` | 26 | 507 |
| `state/with-activity.spec.ts` | 7 | 129 |
| `state/with-daily.spec.ts` | 11 | 187 |
| `state/with-history.spec.ts` | 20 | 416 |
| `state/with-ongoing-data.spec.ts` | 12 | 262 |
| `state/with-preferences.spec.ts` | 9 | 202 |
| `state/with-reader.live.spec.ts` | 13 | 381 |
| `state/with-reader.spec.ts` | 10 | 211 |
| `state/with-review-state.spec.ts` | 10 | 207 |
| `state/with-search.spec.ts` | 10 | 181 |
| `state/with-time-refresh.spec.ts` | 6 | 244 |
| `views/archive-view.spec.ts` | 2 | 50 |
| `views/daily-view.spec.ts` | 28 | 461 |
| `views/history-view.spec.ts` | 1 | 50 |
| `views/ongoing-view.spec.ts` | 22 | 407 |

Topic files:

- `components/dashboard-shell.live-status.spec.ts`: the live status of the shell and of the open reader in it, and the scope change and resume during live updates.
- `components/dashboard-shell.startup.spec.ts`: the start of the shell.
- `components/dashboard-shell.teardown.spec.ts`: the destruction of the shell.
- `components/reader-overlay.focus.spec.ts`: the reader's focus and scroll across document loads.
- `components/reader-overlay.reviews.spec.ts`: the reader's review comments and change navigation.
- `dashboard-coordinator.live.spec.ts`: the live refresh of the coordinator.
- `dashboard-coordinator.daily-refresh.spec.ts`: the live refresh of Daily.
- `state/with-reader.live.spec.ts`: the open document under live revisions.

Shared test helpers (`app-live-test-helpers.ts` and `state/app-store.testing.ts` existed before):

- `mount.testing.ts`: `mount`, `routerStub`, `registerPreferencesStub`, `attachCoordinator`.
- `fixtures.testing.ts`: the change, catalog and ticket data that more than one file uses.
- `board-fixtures.testing.ts`, `daily-fixtures.testing.ts`: the data, router and fake server of the board and of Daily.
- `reviews-server.testing.ts`: the fake server of documents, baselines and reviews.
- `journal-server.testing.ts`: the fake server of the former reliability tests, the store and shell mounts over it, and the stubs that hold a request.
- `live-fixtures.testing.ts`: the catalog and stubs of the live status tests.
- `app-window.testing.ts`: `enterAppWindow` and `enterRecordingAppWindow`.

## 4. Duplicate list

Compared: the root tests against each other and against the other unit tests under `dashboard/src`, by test name and then by assertions for each candidate. Pairs of tests that are both outside the root files were compared by name only; I propose none of them.

| ID | Test that leaves | Test that stays | Assertion in it that covers the other | Action | Group |
|---|---|---|---|---|---|
| D1 | `app.reliability.spec.ts`: "history range > does not enter the workspace when a spent launch token cannot prove the existing session" | `dashboard-coordinator.spec.ts`: "DashboardCoordinator startup ownership > does not accept a spent token when the protected session proof is rejected" | calls are exactly bootstrap then info; `ready()` false; `unauthorized()` true | merge: also assert that the fake location hash is empty | 5 |
| D2 | `app.reliability.spec.ts`: "history range > retries a network-failed launch token from memory without starting a browser interval" | `dashboard-coordinator.spec.ts`: "DashboardCoordinator startup ownership > keeps startup single-flight and retries a network-failed token from coordinator memory" | same token on the retry; not ready and "Failed to fetch" after the first try; two bootstrap calls for two retries; ready at the end | merge: also assert no `setInterval` call and one router event observer | 5 |
| D3 | `app.reliability.spec.ts`: "revision-driven updates > shows an accessible paused status and preserves the last successful refresh" | `components/dashboard-shell.live-status.spec.ts`: "live status presentation > shows the paused bar with Retry immediately and announces it politely" | bar state paused, "Updates paused", "Last successful refresh", "Retry updates" button; announcer role status, polite, "Updates paused" | remove | 5 |
| D4 | `app.reliability.spec.ts`: "bounded preferences > reports repeated save failures once, without the global error" | `state/with-preferences.spec.ts`: "withPreferences > shows one nonblocking failure notice for repeated save errors while preserving preferences" | notice "could not be saved", unchanged by a second failure; `error()` empty | merge: the 413 case with four PUTs over theme changes, and dismiss then a successful save leaves the notice empty | 5 |
| D5 | `app.reliability.spec.ts`: "revision-driven updates > a load superseded by a foreground call of the same loader (ANALYSIS-702) > sets DashboardShell authorization state for a search superseded by a cleared query" | `state/with-search.spec.ts`: "withSearch > reports a 401 from a search superseded by a cleared query" | superseded search returns false and reports the error once | merge: also assert `LiveSyncService.unauthorized()` true | 5 |
| D6 | `app.reliability.spec.ts`: "history range > rejects a range whose start follows its end before querying" | `state/with-history.spec.ts`: "withHistory > retains the accepted range and effective bounds when date drafts are invalid" | "From must not be after Through"; the accepted range stays | merge: no request for the rejected range; a later valid draft gives the custom range, clears the error and sends one timeline request | 5 |
| D7 | `app.daily.spec.ts`: "Daily view rendering and loading > sends the selected day and the repository selection" | `state/with-daily.spec.ts`: "withDaily > requests the digest with the start of today, the zone, the selection and the day" | the whole request body equals before, timezone, repositories, day | remove | 3 |
| D8 | `app.daily.spec.ts`: "Daily view rendering and loading > requests the digest with the start of today, the zone, the selection, and no day by default" | `state/with-daily.spec.ts`: "withDaily > requests the digest with the start of today, the zone, the selection and the day" | same request with a day | merge: assert the whole body without `day` when no day is selected | 3 |
| D9 | `app.daily.spec.ts`: "Daily view navigation > falls back to the last recorded day when the server rejects the selected day" | `state/with-daily.spec.ts`: "withDaily > falls back to the last recorded day in the baseline order: clear the day, notify, navigate, then reload" | day cleared, navigation to `/daily` with `replaceUrl`, the full notice text before navigation | remove | 3 |
| D10 | `app.daily.spec.ts`: "Daily view preferences > ignores an unknown format and defaults to text without links" | `state/with-daily.spec.ts`: "withDaily > normalizes and restores the remembered format and links choice" | an unknown format gives "text" | merge: assert "text" and links false before any call | 3 |
| D11 | `app.links.spec.ts`: "quiet active changes > loads the activity on Ongoing work and not on History, and reloads when the journal snapshot moves" | `state/with-activity.spec.ts`: "withActivity > loads the activity of the selected repositories once per journal snapshot and selection"; and `state/with-activity.spec.ts`: "withActivity > does not load while History is open" | one load per snapshot, reload when it moves; no request while History is open | merge: assert the path `/api/activity/changes` | 2 |
| D12 | `app.links.spec.ts`: "quiet active changes > marks a 15-day change quiet with its latest date, leaves a 13-day change alone, and flags a change without activity" | `views/ongoing-view.spec.ts`: "board rendering > shows the quiet indication only on In-progress change cards, and the no-activity note on Proposed ones" | "No activity recorded in the last 14 days" on a quiet card; "No recorded activity" without activity | merge: a 13-day card with no chip, and the latest date on the quiet chip | 2 |

All are done. "Test that leaves" gives the place before the change. "Test that stays" gives the final place. D3, D7 and D9 are removals (3). The other 9 rows are merges: the named assertion was added to the test that stays.

Order notes: D3 needs the live-status test at its new place (group 4) before group 5 removes the other one. D12 changes a test in `app.board.spec.ts`, which group 3 then moves.

### Kept after doubt

The test names in this table are from before the move. Section 2 gives the final place of each root test.

| Tests | Why they stay |
|---|---|
| `app.reliability.spec.ts`: "history range > accepts an existing protected session after a spent launch token" and `dashboard-coordinator.spec.ts`: "DashboardCoordinator startup ownership > proves a spent launch token through the protected info endpoint using the typed browser adapter" | The root test is the only one left that runs the shell's real browser adapter against `window.location`. The coordinator test uses a fake adapter. |
| `app.reliability.spec.ts`: "history range > keeps a focused day transient so the remembered range survives" and `state/with-history.spec.ts`: "withHistory > keeps focused-day state transient while preserving the remembered custom range" | Different range kind, and the root test checks the body that is sent to the server. |
| `app.reliability.spec.ts`: "history range > ignores a saved zone the server rejects and starts in the server zone" and `state/with-history.spec.ts`: "withHistory > preserves configured-timezone fallback when the server rejects a saved timezone" | Startup through the coordinator and the saved body, against the slice rule. |
| `app.reliability.spec.ts`: "bounded preferences > keeps the most recent 100 reading positions and 200 remembered documents" and `state/with-preferences.spec.ts`: "withPreferences > retains only the newest 200 document choices and 100 positions, moving an existing key to newest" | The root test also checks that reader scroll and load feed the limits. |
| The copy tests of `app.daily.spec.ts` and the `dailyText` tests of `daily.spec.ts` | Text rule and view wiring are two levels. "copies Markdown without links as plain IDs" adds the least, but it is the only view check of that format without links. |
| Live-status 16 and 17, and `state/live-sync.spec.ts` | Rendering and service rule are two levels. |
| Reader status tests of `app.live-status.spec.ts` and reliability 68 to 70 | They overlap in part. Only the reliability tests check that there is exactly one live region. |
| Quiet tests of the board and `quiet.spec.ts` | Rendering and date rule are two levels. |

## 5. Product members that only tests use

Found with the TypeScript language service (references from non-test files), then checked against a text search of the product `.ts` and `.html` files. Line numbers are at the baseline. "Used by" gives the final places.

| File | Member | Used by |
|---|---|---|
| `components/reader-overlay.ts` | getter `retainedFocusCaptureCount` | `components/reader-overlay.focus.spec.ts` |
| `range.ts` | export `rangeLabel` | `range.spec.ts` |
| `state/with-reader.ts` | `readerPresentationAttached`, `readerDisposed` (also declared in an interface in the same file) | `state/with-reader.spec.ts` |
| `state/with-reader.ts` | `readerHasPendingPositionRestore`, `readerForegroundWaiters`, `readerRemovedReviewsMemo` | `state/with-reader.spec.ts`, `components/reader-overlay.focus.spec.ts`, `components/reader-overlay.reviews.spec.ts`, `components/dashboard-shell.teardown.spec.ts` |
| `state/with-time-refresh.ts` | `stopTimeRefresh`, `nextTimeBoundary` | `state/app-store.spec.ts`, `state/with-time-refresh.spec.ts` |

Final check (task 6.1): every member above still has a test user, so nothing is removed and no product file changes. An earlier version of this list named `keyboard` of `components/dashboard-shell.ts` as a test-only getter. That was wrong: it is the `@HostListener` method for `document:keydown`, which the product uses.

Exports that the product uses inside their own file and exports only for tests (not candidates for removal): `changeKey` and `matchesFilter` (`board.ts`); `diffTimeoutMilliseconds`, `diffMaxEditLength`, `normalizeText` (`diff.ts`); `reconnectingGraceMs` (`state/live-sync.ts`); `refreshJobs` (`state/refresh-jobs.ts`); `copyToastMs` (`state/with-feedback.ts`); `positionLimit`, `documentLimit` (`state/with-preferences.ts`).

Also seen: the getter `isPresentationAttached` of `dashboard-coordinator.ts` has no user at all, in product or tests. It is not test-only, so it is outside this change.

## 6. Gaps noticed

No test drives these. I did not fill them. Found by a name search in the spec files.

- Theme button in the header (`toggleTheme`).
- Repository buttons in the sidebar and the repository menu (`toggleRepository`, menu open and close).
- View buttons in the sidebar, and the header refresh button, by click.
- Search results panel: opening a match (`openMatch`), the scope select and the clear button.
- Dismiss buttons of the error, the notice and the manual copy field.
- Startup Retry and Sign-in Retry buttons by click (tests call the coordinator).
- Window focus listener of the shell.
- Tab key focus loop in the reader.
- History view controls by DOM: preset buttons, date, group, ticket and timezone inputs, scale buttons, Load more, day chart, insight rows.
- Reader: text selection that starts a new comment (`selectBlock`), copy of a document link, and links with an unsupported scheme or to another document.

Found by the sweep after the review (`artifacts/retarget-tests/b5-sweep.js`): each method and getter of the shell, the reader, the detail drawer, the ticket list and the four views was emptied in turn, at the baseline and now.

- Reached by a root test, but no test fails without them, at the baseline or now: `ReaderOverlay.ngOnDestroy`, `ReaderOverlay.sourceLabel`, `OngoingView.repositoryLabel`, `OngoingView.sourceShort`, `OngoingView.formatTime`.
- Not reached by any root test:
  - `DashboardShell`: `retryStartup`, `toggleTheme`, `openInEditor`, `openReview`, `toggleRepository`, `changeView`, `rememberHistory`, `openMatch`, `visibilityChanged`, `windowFocused`.
  - `ReaderOverlay`: `liveIndicatorLabel`, `openChange`, `openDocument`, `selectReaderDocument`, `refreshDocument`, `setEditor`, `openReview`, `selectBlock`, `readerKey`, `copyLink`.
  - `DetailDrawer`: `openExternal`.
  - `HistoryView`: `ticketChanged`, `clearTicket`, `controlsChanged`, `selectPreset`, `datesChanged`, `timezoneChanged`, `focusDay`, `clearFocus`.
  - `OngoingView`: `setScope`, `changeEditor`.
- The sweep does not empty arrow functions held in class fields.
- No unit test clicks the reader buttons "Mark as read", "Mark change read" or "Delete review comment", or the "All repositories" button; the tests call the methods, as before. Browser tests cover "Mark as read", "Delete review comment" and "All repositories". "Mark change read" has no browser test.

## Final result (task 6.2)

### Counts

| Group | Before | Moved | Removed | Merged | After |
|---|---|---|---|---|---|
| 2 | 575 | 35 | 0 | 2 | 573 |
| 3 | 573 | 96 | 2 | 2 | 569 |
| 4 | 569 | 22 | 0 | 0 | 569 |
| 5 | 569 | 72 | 1 | 5 | 563 |
| 6 | 563 | 0 | 0 | 0 | 563 |
| **Total** | **575** | **225** | **3** | **9** | **563** |

No `app.spec.ts` and no `app.*.spec.ts` file remains. The runner reports 563 tests in 49 files.

### Could not move

None.

### Reworded titles

| Old | New |
|---|---|
| sets DashboardShell authorization state for a superseded search when the replacement is unauthorized | sets the authorization state for a superseded search when the replacement is unauthorized |

### Wall time of `npm test --prefix dashboard`

| Run | Before | After |
|---|---|---|
| 1 | 39.0 s | 16.6 s |
| 2 | 24.7 s | 16.8 s |
| 3 | 21.0 s | 16.7 s |

## After the review

The reviews found no missing test name, but some moved tests called the store where the old test called the component or the shell. Changes, in test code only:

- The reader tests for mark read, mark change read, save and delete a comment (10 tests) are back on `ReaderOverlay`, in `components/reader-overlay.reviews.spec.ts`.
- The two superseded-load tests call the shell `selectAll` again, and the long-hidden resume test uses the shell's browser adapter. All three are in `components/dashboard-shell.live-status.spec.ts`.
- The shell timezone test checks that the coordinator refreshed once. The Daily helper no longer copies the shell's steps.
- Restored checks: no preference save at time rollover, no board order emitted by the filter, the answer of a rejected timezone.
- Each changed spec restores the timers, spies and browser stubs that it sets.
- One shared `journalReader`; two one-value loops and three unused parameters are gone.

The test count stays 563 in 49 files: tests moved between files, none was added or removed. Sweep result: 83 methods and getters reached by the root tests; 78 failed a test at the baseline and all 78 fail a test now; 5 failed none in either tree (section 6).

Wall time of `npm test --prefix dashboard` after the fixes: 27.7 s, 32.2 s and 29.3 s. This is higher than the table above. In the same session the tree from before the fixes took 31.8 s and 34.0 s, and the fixed tree 29.8 s and 29.8 s, so the machine was slower and the fixes did not add time.

## Progress

### Group 2 (tasks 2.1, 2.2)

- Moved: 35 tests (detail drawer 2, reader position 3, history 7, archive 6, links 10, app 7). Removed: 0. Merged: 2 (D11, D12).
- Runner total: 575 before, 573 after, in 45 files. No test is on a "could not move" list.
- The six source files are deleted.

### Groups 3 and 4 (tasks 3.1, 4.1)

- Group 3: 100 tests (daily 39, board 30, reviews 31). Moved: 96. Removed: 2 (D7, D9). Merged: 2 (D8, D10).
- Group 4: 22 tests of live status. Moved: 22. Removed: 0. Merged: 0.
- Runner total: 573 before, 569 after (573 - 4), in 45 files. No test is on a "could not move" list.
- The four source files are deleted. The test of D3 is in `components/dashboard-shell.live-status.spec.ts`.
- No test title changed.
- Corrections to the rows: board test 30 mounts the shell, and reviews test 24 mounts `OngoingView`. The notes of the other changed rows give the topic file.

### Groups 5 and 6 (tasks 5.1, 6.1 to 6.3)

- Group 5: 78 tests of reliability. Moved: 72. Removed: 1 (D3). Merged: 5 (D1, D2, D4, D5, D6). The file is deleted.
- Group 6: no test-only member lost its last test user, so no product file changes.

## How the counts were verified

A script (`artifacts/retarget-tests/build-inventory.js`) wrote this file. It takes every test name from the runner's JSON report. It stops if a root test has no row or two rows, if the set of root files differs from the report, if the rows that move plus the duplicate list do not equal 237, or if a test named in the duplicate list is not in the report.
