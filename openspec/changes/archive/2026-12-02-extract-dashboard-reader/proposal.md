# Proposal

## Why

After the Ongoing extraction, the document reader, review/read state, activity detail and preference persistence still share `App` with startup and shell markup. This is step 5 of the [dashboard modernization roadmap](../../../../docs/roadmaps/dashboard-modernization.md): separate those responsibilities without changing the recently stabilized reading and live-refresh behavior.

## What Changes

- Move document selection/loading, rendered/source presentation data, baselines, read marks, review mutations and drafts into features of the existing root `AppStore`.
- Move shared inbox/read-summary loading and decorations into store ownership, so Ongoing, Archive and the reader consume the same data directly.
- Add preference ownership for theme, editor, bounded recent documents/positions, and the existing debounced whole-document save path.
- Move global reporting/authorization coordination and the remaining live host setup to application-lifetime ownership, retaining one `LiveSyncService` and one `NewestLoads` host.
- Move activity-detail loading, paging, snapshot context and Markdown-copy preparation into the store.
- Extract `ReaderOverlay` and `DetailDrawer`, with component-owned DOM, focus, scrolling and event adapters. Preserve the source-copy chooser and reader-specific copy-link fallback.
- Remove aliases, delegates and child-view inputs/outputs whose final consumer moves. Keep the sidebar/topbar shell in `App`; shell extraction is a separate follow-up, as explicitly chosen for this change. Remaining shell consumers may read injected owners directly.
- Preserve routes, source-qualified identities, default/remembered document selection, preference schema, markup contracts, styles, requests and live job ordering.

## Capabilities

### New Capabilities

None. This is a behavior-preserving refactor with `skip_specs: true`.

### Modified Capabilities

None. Existing `openspec-browser`, `document-feedback` and `work-dashboard` requirements remain the acceptance contract; shared Daily behavior also remains unchanged. No delta specs are created.

## Impact

- Client code: `dashboard/src/app.ts`, `app.html`, the existing `state/` features, new reader/detail features and components, and affected view adapters/styles.
- Validation: retarget existing unit assertions, preserve both browser suites unchanged, and compare deterministic reader/detail captures against the current baseline in both themes and responsive widths.
- Documentation: describe final ownership and record the separate shell follow-up when implementation completes.
- No server/API, MCP/client integration, data-format, dependency-version, route or installation changes. No routed-view or PWA work.

## Non-goals

Shell extraction, redesigned reader interactions, new review semantics, preference merging across tabs, new diff/Markdown algorithms, new polling, performance-target remediation, publication and changes to archived review comments.
