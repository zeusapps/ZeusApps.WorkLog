# Proposal

## Why

Eleven test files in `dashboard/src` (`app.spec.ts` and ten `app.*.spec.ts`, about 230 tests and 6,000 lines) still test through the root `App`, although the split of the dashboard moved the behavior to views, components and store slices. No view and no component has a test file of its own, so a file name does not say what it mounts, a failure does not point to its owner, and some behavior is checked twice, which makes the test run longer.

This is roadmap step 8 of `docs/roadmaps/dashboard-modernization.md`. It follows step 7, which is merged.

## What Changes

- Each root-level test moves next to the view, component, slice, shell or coordinator that owns the behavior, and mounts only that part where it can.
- Tests that truly cross parts move to test files named after their owner, the shell or the coordinator. No `app.spec.ts` and no `app.*.spec.ts` file stays.
- Duplicates across all dashboard unit tests are merged or removed. A test is removed only when a written list names the test that still covers its behavior.
- Shared helpers for mounting one part with a seeded store are added to the existing test helpers.
- Test-only aliases in product files that no test uses any more are removed. This is the only edit of a product file, and it changes no behavior.
- No other change to product code, markup or styles. Both browser suites stay unchanged. The .NET tests are not part of this change.
- A test that cannot move without a change to product code stays where it is, under a name that says what it mounts, and goes on a list for the owner.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement changes; the change sets `skip_specs: true`.

## Impact

- `dashboard/src/**/*.spec.ts` and the test helpers `dashboard/src/state/app-store.testing.ts`, `dashboard/src/app-live-test-helpers.ts`, `dashboard/src/app-window.testing.ts`.
- Product files under `dashboard/src` only for the removal of unused test-only aliases.
- `docs/architecture.md` and `docs/dashboard-validation.md` where they describe where the dashboard tests live.
- No API, dependency, package or runtime change.
