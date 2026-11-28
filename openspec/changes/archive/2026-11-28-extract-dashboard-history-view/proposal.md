# Proposal

## Why

History still keeps its controls, timeline loading and presentation inside `App`, alongside the reader and Ongoing board. Roadmap step 3 moves it onto the app store pattern established by Daily, so History changes can be made and tested at their own boundary.

This follows [dashboard modernization](../../../../docs/roadmaps/dashboard-modernization.md), after `extract-dashboard-daily-view`.

## What Changes

- Add `withHistory` to the existing root `AppStore`: range and input drafts, timezone selection and validation, grouping, scale, ticket filtering, temporary day focus, effective bounds, timeline data, loading and snapshot-safe pagination.
- Add a separate `withSearch` slice for dashboard-wide document search: query, scope, debounce, results, loading, supersession and its existing live-refresh registration. Search remains available across views, with its UI and document-opening actions in the shell.
- Extract `HistoryView` with its controls, statistics, timeline, activity-day chart and insights, plus view-only SCSS. Root state survives component recreation.
- Retain shell coordination for preference writes, startup, clock scheduling, timezone-driven cross-view refreshes and the shared History/Ongoing refresh dispatcher. The reader and activity-detail drawer stay in `App`, reached through narrow History outputs.
- Move shared date formatting into `withDisplay` where appropriate, retarget tests to the moved owners, remove obsolete aliases and record the remaining boundaries in the roadmap.
- Preserve behavior, rendered content, routes, preferences, API requests, refresh guards, pagination and authorization handling.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This pure refactor declares `skip_specs: true`. Existing `work-dashboard` requirements and scenarios remain the acceptance contract, especially History ranges and filters, consistent pagination, live updates, time-driven freshness and preference semantics. The `openspec-browser` scoped-search and reading-context requirements also remain unchanged.

## Impact

- Client: `dashboard/src/app.ts`, `app.html`, `styles.scss`, `state/app-store.ts`, `state/app-store.testing.ts`, `state/with-display.ts`; new History/search slices and History view files; relevant unit specs.
- Documentation: `docs/roadmaps/dashboard-modernization.md` and any directly affected architecture explanation.
- No server, database, MCP, integration, dependency or public API changes. The dashboard remains client-neutral.
- Acceptance uses existing browser suites unchanged, retargeted unit coverage, and before/after History screenshots in both themes at desktop and 600px widths. Implementation and reviews belong to a later apply request.
