# Archive extraction and acceptance evidence (tasks 5.1, 5.2, 6.1)

Baseline commit `35efb23` plus the uncommitted store and `ArchiveView` work, branch `change/extract-dashboard-shell-and-archive`.

## 5.1 ArchiveView

`dashboard/src/views/archive-view.{ts,html,scss}`, selector `archive-view`. It injects `CatalogStore`, `ActivityStore` and `DisplayFormat`, takes the `commentCounts` input and emits `open` with `{ change, path? }`. The filter is local state. The template is the former archive section moved unchanged (dedented only); `App` renders `<archive-view [commentCounts]="changeComments()" (open)="openChange($event.change,$event.path)" />`. `archiveFilter`, `archiveList` and the `archiveEntries` import were removed from `App`.

## 5.2 archive-view.scss

Cascade check: no global rule after the archive block, including inside media blocks, targets the moved selectors; the only other rules that match archive markup (`.panel`, `.section-heading`, `.change-title`, `.card-documents`, `.badge.archived`, `.card-chips + .card-documents`) sit earlier, so the scoped (higher specificity, later-injected) rules still win exactly as before. No breakpoints, so no `@use`. Partial header comments added to `_tokens`, `_base` and `_mixins`.

Global CSS: `after-5.2-styles.css` (50961 bytes, 579 entries) against `after-2.2-styles.css` (587 entries): after removing the 8 `.archive-*` entries from the latter, the ordered entries are identical (checked with the `compare-css.mjs` flattening).

Screenshots `after-archive-{light,dark}-{desktop,600}.png` (fixture on port 47942, three extra archived changes as in the baseline, theme switched through the header button): dark desktop and dark 600 are byte-identical to the baseline. Light desktop and light 600 differ in 531 pixels, all inside the header theme button (1143..1199 x 18..52 at desktop). The baseline set `data-theme` directly, leaving the button at its dark-mode label ("Light"); the real button switch shows "Dark". Everything else is pixel-identical. The capture script is kept outside the repository.

## 6.1 Acceptance

| Command | Result |
| --- | --- |
| `npm test --prefix dashboard` | passed: 29 files, 413 tests (includes one new DOM spec for ArchiveView) |
| `dotnet build -c Release` | passed: 0 warnings, 0 errors; initial total 677.93 kB (main 626.97 kB, styles 50.96 kB) in the production build, within the 1 MB / 2 MB budgets |
| `npm run test:e2e --prefix dashboard` (both spec files, unchanged) | passed: 61 of 61 on the first run (4.6 min), no EBUSY in the log, no rerun |
| `npx playwright test e2e/c06-realtime.spec.ts` (repeat run) | passed: 10 of 10 |

Logs: `artifacts/logs/after52-build.log`, `after52-e2e.log`, `after52-e2e-c06-repeat.log` (ignored by Git).
