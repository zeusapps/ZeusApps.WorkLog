# Proposal

**Roadmap step 1b** of [dashboard modernization](../../../../docs/roadmaps/dashboard-modernization.md). It comes between step 1 (done) and step 2 (Daily). The goal, target state and shared decisions live in the roadmap and are not repeated here, except for decision 3, which this change replaces.

## Why

Step 1 gave state owners outside `App`, but as separate services holding public writable signals. Selectors are methods, and the stores and live sync still call back into `App` through `attach(host)` hooks. No rule enforces who may write state or where derived data lives. In practice, specs and `App` write store signals directly in about 70 places. The final review of step 1 also left three structural items (ANALYSIS-021, 022 and 024) that step 2 must resolve before Daily registers its own refresh.

The dashboard is moving to a single application store: one state tree, with each feature adding its own slice, intent methods as the only writers, and computed selectors projecting the tree for views. Doing this on the three small existing stores, before any further view moves, proves the pattern where it is cheapest to correct. It also leaves steps 2-5 adding slices to an established structure instead of designing one under load.

## What Changes

- Add `@ngrx/signals`, pinned to 21.x to match Angular 21. This is the first state-library dependency.
- Add a root `AppStore`: one `signalStore` built from feature slices, with protected state, intent methods and computed selectors, and no actions or reducers.
- Convert `CatalogStore`, `ActivityStore` and `DisplayFormat` into the `withCatalog`, `withActivity` and `withDisplay` slices. The old injectable classes are removed.
- Add a `withViewState` slice: the current view and the navigation epoch, written only by route handling (ANALYSIS-024). `App.selectionEpoch` and the `historyOpen` / `selectionEpoch` host hooks go away.
- Add a `withClock` slice: the clock tick that time-dependent selectors read, and the replaceable time source specs set. The boundary timer itself stays in `App` until the data it depends on moves.
- `LiveSyncService` stays a service. It gets a declared refresh-job table (names, domains and order defined once, parts attached to declared names, and per-part scope segments; ANALYSIS-021). It also gets the intent methods `refresh(name)` and `activate(names)` (ANALYSIS-022). Slices attach their jobs through a reusable `withLiveRefresh` feature.
- Extract the newest-load supersession helper (`joined`) from `App` into a shared helper, so slices stop borrowing it through a host (ANALYSIS-023).
- `App` keeps every view except Archive, and reads the moved state through same-instance aliases (`catalog = inject(AppStore).catalog`).
- Update the roadmap:
  - replace shared decision 3;
  - add step 1b;
  - record that step 2 takes the board as an input, and that the board becomes a selector in step 4.
- No user-visible behavior change. URLs, preferences, live updates, keyboard behavior and APIs stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a pure refactor, so the change sets `skip_specs: true`, following the roadmap's shared decision 1.

## Impact

- **Code:**
  - `dashboard/src/state/` gets a new `app-store.ts` plus feature files, replacing `catalog-store.ts`, `activity-store.ts` and `display-format.ts`.
  - `live-sync.ts` is reshaped.
  - `app.ts` changes, and so does `views/archive-view.ts` (which injects the moved state).
- **Dependencies:** `@ngrx/signals` 21.x is added to `dashboard/package.json`. It is a runtime dependency of the dashboard bundle only. The server and CLI are unaffected.
- **Tests:**
  - Store and live-sync specs are retargeted to the new owners.
  - Specs that wrote store signals or overrode `App.now` move to a shared test helper. These are retargeting-only edits, under shared decision 8.
  - The Playwright suites must pass unchanged.
- **No changes to:** server APIs, MCP tools, packaging or the install flow.
- **Roadmap:** `docs/roadmaps/dashboard-modernization.md` is updated as listed above, and step 1b is set to done when the change completes.
