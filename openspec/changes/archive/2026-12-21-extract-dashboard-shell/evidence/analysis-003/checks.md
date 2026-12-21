# ANALYSIS-REV-003 evidence

## Frozen source identity

Baseline and HEAD: `93eb3a6d6e44a493a8fd29f29f77debb5ce0dd5d`.

Scope: `dashboard/src`, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`.

Before and after: `head=93eb3a6 baseline=93eb3a6 files=20 diff=b3f795593f50 untracked=3/4690728ac224`.

Tracked diff SHA-256: `b3f795593f50ca122760de4b5f3e05ed1c237ce8591d411515b78fd4dafeb502`.

| New component | SHA-256 |
| --- | --- |
| `dashboard-shell.html` | `96d651f600965318c1e15f0c9ec3ee1f1d45f580c39b74797443ca3c11b67680` |
| `dashboard-shell.scss` | `29281b8f17a2306c5c526ef071d8bc0a0c21a133399aa461e8190acec2634e0b` |
| `dashboard-shell.ts` | `6df1ff564f2672b3c92fb5682e6d311a3dbe06f1a94f6c0957cb4cc83c6e90b8` |

Manifest: the three new component files; modified `app-live-test-helpers.ts`, `app.archive.spec.ts`, `app.board.spec.ts`, `app.daily.spec.ts`, `app.detail-drawer.spec.ts`, `app.html`, `app.links.spec.ts`, `app.live-status.spec.ts`, `app.reader-position.spec.ts`, `app.reliability.spec.ts`, `app.reviews.spec.ts`, `app.spec.ts`, `app.ts`, `board.spec.ts`, `styles.scss`, and the two scoped documentation files. No identity differences were observed after analysis.

## Executed checks

- `npm test --prefix dashboard -- --include src/app.spec.ts --include src/app.reliability.spec.ts --include src/app.live-status.spec.ts --include src/app.detail-drawer.spec.ts` passed: 109 tests in four files. Raw output is ignored under `artifacts/shell-resume/analysis-003/focused-tests.log`.
- Normalizing line endings and removing only the first `<router-outlet />` line from baseline `app.html` produces an exact trimmed-text match with `components/dashboard-shell.html`.
- The number of `expect(...)` callsites is unchanged in ten modified existing spec files. `app.spec.ts` increases from 23 to 32 because of the actual-root persistence/registration test. This count is supporting evidence, not proof by itself; changed assertion expressions and the focused owner regressions were also inspected.
- `git diff --quiet 93eb3a6 -- dashboard/src/main.ts dashboard/src/dashboard-coordinator.ts dashboard/src/state dashboard/src/components/reader-overlay.ts dashboard/src/components/reader-overlay.scss dashboard/src/components/detail-drawer.ts` returned zero. Router anchors and the accepted coordinator/store/reader/detail owners have no substantive diff.
- Local-link checks over `docs/architecture.md` and `docs/roadmaps/dashboard-modernization.md` found zero unresolved local targets.
- `git diff --check 93eb3a6 -- dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md` failed only for a new blank line at EOF in eleven retargeted spec files. No functional defect is inferred from those whitespace diagnostics.
- Full paired visual/computed-style execution was not performed by this analysis; it remains separate required acceptance work.

## ANALYSIS-041: compiled selector evidence

The saved baseline global stylesheet `artifacts/shell-presentation-prep/recovery-009/global-before.css` has SHA-256 `442CAA30EBB42D68F40E8B3D3BADB08E26627C41B3D80B33995931809123C221`, matching the original asset identity. Its 850px media rule includes the global `.sidebar-label` selector in a `display:none` group.

The current compiled global stylesheet contains only the base `.sidebar-label` typography rule. The hiding selector now appears in the shell component's compiled styles as `.sidebar-label[_ngcontent-%COMP%]`. The reader component's separate compiled `.task-outline-label[_ngcontent-%COMP%]` rule sets only `margin-top:25px!important`; its template uses `class="sidebar-label task-outline-label"`. No reader display override replaces the removed global hide rule.

Angular v21's [style-scoping documentation](https://v21.angular.dev/guide/components/styling), fetched with Context7, confirms that default emulated component selectors target their own template elements while global styles can affect child components. Therefore the shell selector no longer reaches the reader task label. When a task-bearing document's On this page section is expanded at 850px or narrower, its task label changes from hidden to displayed. This is compiled/source evidence, not a separately executed application screenshot probe.

## ANALYSIS-042: remaining member evidence

Searches across `dashboard/src` find `trackChange` only at its declaration in `components/dashboard-shell.ts:125`; no template or test calls it. `loadOngoing` at line 141 likewise has no shell caller; tests now call the store directly. `loadHistory` at line 140 remains a forwarding method used only by the shell's `focusHistoryDay` method at line 152. The design specifically allows that caller to invoke the actual store owner directly, and the ownership inventory maps these data delegates to removal/direct store calls.
