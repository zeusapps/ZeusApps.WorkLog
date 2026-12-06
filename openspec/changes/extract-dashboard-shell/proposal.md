# Proposal

## Why

After the completed reader extraction, `App` still combines the dashboard shell with startup, route handling and cross-view coordination. Complete the separate shell follow-up in the [dashboard modernization roadmap](../../../docs/roadmaps/dashboard-modernization.md) so presentation and application coordination can change and be tested independently.

## What Changes

- Extract one persistent `DashboardShell` for the sidebar, topbar, page heading, repository menu, startup and live-status surfaces, search, source notices, footer and shared copy feedback.
- Introduce a focused application coordinator for the startup sequence, route interpretation, repository-scope refresh sequence and existing cross-view actions. Keep domain data in the existing root `AppStore` and connection machinery in `LiveSyncService`.
- Keep the shell, `ReaderOverlay` and `DetailDrawer` mounted across view switches. Move browser event and DOM adapters to the shell, including the single detail-first keyboard dispatcher and page Retry focus handling.
- Reduce `App` to root composition with the existing router outlet; preserve the current route-anchor configuration and conditional view switch.
- Move only shell-owned styles and their responsive overrides into adjacent SCSS. Retain shared primitives, repository colors and generated-content rules globally.
- Retarget existing tests to the new owners and remove obsolete root aliases, delegates and unused extraction remnants. Preserve observable behavior, routes, preference format, request scheduling and live job declarations.

## Capabilities

### New Capabilities

None. This is a behavior-preserving refactor with `skip_specs: true`.

### Modified Capabilities

None. Existing `work-dashboard`, `openspec-browser`, `document-feedback` and `daily-preparation` requirements remain the acceptance contract. No delta specs are created.

## Impact

- Dashboard: `dashboard/src/app.ts`, `app.html`, new shell/coordinator files, shell-owned rules in `styles.scss`, and directly affected store adapters and test helpers.
- Validation: existing unit assertions move with their owners; both browser suites remain unchanged; deterministic actual-application comparisons cover shell states in both themes and responsive widths.
- Documentation: update architecture and roadmap ownership/status after implementation is accepted.
- No server/API, MCP integration, dependency-version, preference-schema, URL or installation changes. Routed views, lazy loading, PWA behavior and new interaction designs remain separate.
