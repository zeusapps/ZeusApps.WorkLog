# Baseline and SCSS conversion evidence (tasks 1.1, 2.1, 2.2)

Baseline commit `8e00906`, branch `change/extract-dashboard-shell-and-archive`.

## Baseline (before any edit)

| Command | Result |
| --- | --- |
| `npm test --prefix dashboard` | passed: 25 files, 386 tests |
| `dotnet build -c Release` (builds the dashboard) | passed: 0 warnings, 0 errors; initial total 913.81 kB in the unit-test build, 672 kB in the production build, within the 1 MB / 2 MB budgets |
| `npm run test:e2e --prefix dashboard` (both spec files) | passed: 61 of 61, no rerun needed (3.3 min) |

Compiled global stylesheet: `baseline-styles.css` (51578 bytes, 587 rule entries).
Screenshots: `baseline-archive-{dark,light}-{desktop,600}.png` (1440 and 600 px wide, full page, fixture on port 47942, three extra fixed archived changes added to the fixture, theme set through `data-theme`). They were captured by a throwaway script kept outside the repository.

## After 2.1 (rename to `styles.scss`, `inlineStyleLanguage` and schematics default `scss`)

`after-2.1-styles.css` (51564 bytes). `compare-css.mjs` flattens each file into ordered `context | selector { declarations }` entries, ignoring whitespace and comments, and compares them by position.

Result: 587 vs 587 entries, same order, 3 declaration values differ. All three are Sass simplifying `calc()`, and are equivalent:

1. `.live-indicator:focus-visible:after` `max-width`: `min(280px,calc(100vw - 32px))` becomes `min(280px,100vw - 32px)`.
2. `.timeline-track` `background-size`: `calc(100% / 30) 100%` becomes `3.3333333333% 100%` (10 digits).
3. `.reader` `width`: `min(1170px,calc(100vw - 270px))` becomes `min(1170px,100vw - 270px)`.

## After 2.2 (partials with `@use`, no `@import`)

`after-2.2-styles.css` is byte-identical to `after-2.1-styles.css` (same content hash, `cmp` clean). Compared with the baseline it shows only the same 3 `calc()` differences above.

Layout (partials under `dashboard/src/styles/`):

- `_tokens.scss`: the dark `:root` block and `:root[data-theme="light"]` block, unchanged.
- `_base.scss`: the global element rules that lead the file (`*`, `body`, form controls, `button`, focus-visible, `a`).
- `_mixins.scss`: `$bp-*` variables, `max-width` and `min-width` mixins for 600, 760, 850, 1000, 1100, 1200 and 1650 px, and `repository-footer-rules`, an `@each` over a color map that emits the 16 footer rules in the original order.
- `styles.scss`: `@use`s the three partials, includes `repository-footer-rules` where the 16 rules stood, and keeps every other section in its original order. All 8 `@media` blocks became `@include mixins.max-width/min-width`, with identical compiled queries.

Not moved to `_base.scss`: `.panel`, `.section-heading`, `.badge`, `.chip`, `.card-documents`, `.card-repository`, `.status-dot`, `.compact-empty`. They sit between view sections (lines about 588 to 3121), and a partial's CSS is emitted at the top of the file, so moving them would reorder them against rules they compete with. Moving them is better done with their view's step.

Verification after 2.2:

| Check | Result |
| --- | --- |
| `npm test --prefix dashboard` | passed: 25 files, 386 tests (equal to baseline) |
| `dotnet build -c Release` | passed, 0 warnings, 0 errors, budgets unchanged |
| `npm run test:e2e --prefix dashboard` | run 1: 1 failed, 21 passed, 39 did not run. `copies section and task links...` failed with `EBUSY` (Windows file lock while the test rewrote `tasks.md`), not a style failure. Whole-run rerun from a fresh fixture: 61 of 61 passed (3.5 min) |
| Archive screenshots dark/light at 1440 and 600 px | byte-identical to the baseline for all 4 pairs (`cmp`) |

Logs are under `artifacts/logs/` (ignored by Git).
