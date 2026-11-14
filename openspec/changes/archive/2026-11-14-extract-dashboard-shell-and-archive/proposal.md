# Proposal

**Roadmap step 1** of [dashboard modernization](../../../../docs/roadmaps/dashboard-modernization.md). The goal, target state and shared decisions live there and are not repeated here.

## Why

`App` is the only real component, and the live revision pipeline (`reconcileDomains`) refreshes data for every view, so no view can move out until state and live sync have owners outside `App`. This step creates those owners. It proves the pattern (store, registered refresh, view component, scoped SCSS) on Archive, the smallest view with the least live-sync coupling, and moves the stylesheet to SCSS so every later view brings its own `.scss`.

## What Changes

- Move the catalog and repository selection into `CatalogStore`.
- Move the archive activity data and its loading (`activity/changes`) into `ActivityStore`. Ongoing reads the same data.
- Move the timezone-aware date, time and status labels into `DisplayFormat`.
- Move the live-update connection, status presentation and the revision work queue into `LiveSyncService`. Data owners register their refreshes with it.
- Extract Archive into a standalone `ArchiveView` component with its own `archive-view.scss`.
- Rename `styles.css` to `styles.scss`. Split it into `_tokens`, `_base` and `_mixins` partials, and generate the repository-color rules from a map. Component styles default to SCSS.
- `App` keeps the shell, the views that have not moved and the reader, and exposes the moved signals as transition aliases.
- No user-visible behavior changes: URLs, preferences, live updates and keyboard behavior stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a pure refactor, so the change sets `skip_specs: true`, following the roadmap's shared decision 1.

## Impact

- **Code:** `dashboard/src/app.ts`, `app.html`, `styles.css` (becomes `styles.scss` plus partials) and `dashboard/angular.json`, plus new store, service and component files under `dashboard/src/`.
- **Tests:** specs covering moved behavior are retargeted. The rest keep working through the aliases. The Playwright suites must pass unchanged.
- **No changes to:** server APIs, MCP tools, packaging, the install flow or runtime dependencies. Sass support comes from the existing Angular build.
- **Roadmap:** the step 1 status is updated when the change completes.
