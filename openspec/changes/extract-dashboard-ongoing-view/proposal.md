# Proposal

## Why

Ongoing still keeps its loading, board state, interactions and presentation inside `App`, and Daily depends on that shell-owned board. Roadmap step 4 gives these behaviors store and view owners, including the shared time-driven coordination left by the History extraction.

This follows [dashboard modernization](../../../docs/roadmaps/dashboard-modernization.md), after [History extraction](../archive/2026-11-28-extract-dashboard-history-view/proposal.md).

## What Changes

- Add `withOngoingData` to the existing root `AppStore`, owning snapshot-consistent recent rows and unlinked observations, applied query and repository readiness, board projections, filtering, priority order, announcements and page-lifetime board controls.
- Move the shared `journal-view/view` refresh registration into the store, preserving the History/Ongoing/Daily dispatch, Archive guard, scope and declared part order.
- Move Daily's board-dependent Today, digest presentation and blocker selectors into the store and remove its board inputs.
- Move the boundary timer into a late store feature. Preserve seven-day expiry, quiet indications, timezone/day transitions, visibility resume and teardown; remove the temporary clock-armer adapter.
- Extract `OngoingView` with its overview, Review inbox, board, view styles and DOM interactions. Keep board filter, card expansion and inbox scope across view recreation.
- Keep shared review loading, read indicators, editor preferences, reader/detail navigation, bounded preference saving and global reporting in `App` until step 5. The extracted view uses typed inputs and outputs for these boundaries. Board-order trimming during saving must update the store's order too.
- Compute shared board/repository presentation lookups once per relevant input change and remove obsolete shell fields and adapters.
- Preserve rendered content, accessible controls, routes, preferences, APIs, loading and refresh semantics, and both themes at existing breakpoints.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a pure refactor with `skip_specs: true`. Existing `work-dashboard`, `daily-preparation` and `openspec-browser` requirements and scenarios remain the acceptance contract; no delta specs are needed.

## Impact

- Client: `dashboard/src/app.ts`, `app.html`, `styles.scss`, existing state/test helpers, `DailyView`, and new Ongoing, Daily-presentation and time-refresh feature files plus `views/ongoing-view.*`.
- Tests: retarget moved board, Daily and time behavior to their new owners; retain shell integration checks and run both existing browser suites unchanged.
- Documentation: update the delivered ownership map and remaining step 5 boundaries in the modernization roadmap after acceptance; update architecture only where its explanation becomes inaccurate.
- No server, database, MCP, integration, dependency, public API or user-visible behavior change. Shell extraction remains a separate roadmap question.
