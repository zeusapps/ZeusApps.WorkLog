# Tasks

## 1. Baseline

- [x] 1.1 Record the baseline before any edit: run `npm test`, `npm run build` and both Playwright suites in `dashboard/`, save the compiled global stylesheet from the build output, and capture Archive screenshots in light and dark at desktop and 600px widths. Verify by saving the results, the stylesheet and the screenshots under the change's evidence paths.

## 2. SCSS

- [x] 2.1 Rename `styles.css` to `styles.scss`, update `angular.json` (`styles`, `inlineStyleLanguage: "scss"`, schematics default style `scss`), and make no content change. Verify that the build passes and the normalized compiled CSS matches the 1.1 baseline.
- [x] 2.2 Split `styles.scss` into `_tokens.scss`, `_base.scss` and `_mixins.scss` using `@use` only, with breakpoint mixins and an `@each` repository-color map, keeping rule order. Verify that the normalized compiled CSS has the same rule order and declarations as the 1.1 baseline.

## 3. Shared stores

- [ ] 3.1 Add `CatalogStore` (catalog, selected repositories, `inScope`, repository and source labels), with `App` using it through same-instance signal aliases. Verify with new store unit tests, and confirm the existing `app.*.spec.ts` files pass without edits.
- [ ] 3.2 Add `DisplayFormat` (timezone signal, `formatDate`, `formatTime`, `statusLabel`), with `App` keeping the timezone written. Verify with unit tests for timezone formatting and the invalid-value fallbacks.
- [ ] 3.3 Add `ActivityStore` (activity data, scope, key, epoch, `load`, `activityFor`) and point Ongoing and the clock boundaries at it. Verify by retargeting the activity specs to the store and confirming the Ongoing specs still pass.

## 4. Live sync

- [ ] 4.1 Add `LiveSyncService`: the connection controller, live status and announcer, the refresh queue, pending-revision merging and draining, refresh registration, and the `isSuperseded` and `waitForForegroundIdle` hooks. Verify with unit tests for registration order, token and scope dedupe, the supersession follow-up and the authorization reset.
- [ ] 4.2 Move `App`'s refresh jobs onto registrations with identical names, domains, tokens and order. `ActivityStore` registers its own activity refresh. Verify by moving the live-status and reliability specs, and require every assertion to pass with retargeting-only edits, with any other edit justified in the change notes.

## 5. Archive view

- [ ] 5.1 Extract `ArchiveView` (template, local filter state, `commentCounts` input, `open` output) and render it in `App`'s archive branch. Verify by retargeting `app.archive.spec.ts` to the component, and confirm the DOM, classes and test IDs match the baseline.
- [ ] 5.2 Move the archive-only rules from the global stylesheet into `archive-view.scss`, keeping shared primitives global. Verify by comparing Archive screenshots against the 1.1 baseline in both themes and at both widths, and confirm the global CSS differs from the baseline only by the removed archive rules.

## 6. Acceptance

- [ ] 6.1 Run `npm test`, `npm run build` (within the existing budgets) and both Playwright suites unchanged, and record the results next to the baseline. Verify that all pass and that `c06-realtime.spec.ts` passes on a repeat run.
- [ ] 6.2 List in the change notes the aliases still on `App` and the `ArchiveView` inputs and outputs that later steps replace. Set roadmap step 1 to done in `docs/roadmaps/dashboard-modernization.md`. Verify that the milestone review accepts the change and that the roadmap row links this change.
