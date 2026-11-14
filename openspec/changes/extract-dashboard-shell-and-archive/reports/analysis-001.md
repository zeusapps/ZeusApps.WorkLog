<!-- Saved by the orchestrator under the fallback rule (.agents/workflows/openspec-delegation.md, Reports and evidence).
     Reviewer: code-analyzer subagent. Client: Claude Code 2.1.325, subagent in auto mode. Model: claude-opus-5-5.
     Case: the client refused the reviewer's write of this file. The reviewer quoted the refusal as "Subagents should return findings as text".
     The text below is the reviewer's returned report, verbatim. -->

# Analysis report: extract-dashboard-shell-and-archive / analysis-001 (M1)

## Review target

- Reviewer / role: independent analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.325, subagent (auto mode), `claude-opus-5-5`
- Date: 2026-11-14T12:36Z to 12:42Z
- Change root / assignment: `openspec/changes/extract-dashboard-shell-and-archive`, assignment `analysis-001` (milestone M1)
- Task and requirement references:
  - tasks 2.1 and 2.2 ([tasks.md](../tasks.md))
  - [design.md](../design.md) decision 4
  - roadmap `docs/roadmaps/dashboard-modernization.md`: shared decisions 6 to 8 and the target state "styles"
- Scope and relevant neighboring paths:
  - In scope: `dashboard/angular.json`, `dashboard/src/styles.scss`, `dashboard/src/styles/_tokens.scss`, `_base.scss`, `_mixins.scss`.
  - Neighbors read:
    - `dashboard/src/app.html`: the archive section (lines 642 to 690) and the `data-repository-color` uses.
    - `dashboard/src/repository-colors.ts`: the palette keys.
    - [evidence/baseline.md](../evidence/baseline.md), [evidence/compare-css.mjs](../evidence/compare-css.mjs) and [reports/findings.md](findings.md).
- Reading limits and paths read outside scope:
  - No limits were set.
  - `src/WorkLog/WorkLog.csproj` line 22: the dashboard build inputs.
  - `docs/architecture.md`: grep for style references.
  - `dashboard/node_modules/@angular/compiler` and `@angular/build/node_modules/sass`: used as tools in the probes.
- Baseline commit: `8e00906`
- Implementation identity (before):
  - HEAD `8e00906212be96b5725214f9a1903443e5f4a448`; the baseline is the same commit.
  - Manifest:
    - `? dashboard/src/styles/_base.scss`
    - `? dashboard/src/styles/_mixins.scss`
    - `? dashboard/src/styles/_tokens.scss`
    - `A dashboard/src/styles.scss`
    - `D dashboard/src/styles.css`
    - `M dashboard/angular.json`
  - Tracked diff SHA-256: `c429319a8ecbbde83c9ff8ef2affc4caa47feca77f392927f93580f11398f8cb`.
  - Untracked file hashes:
    - `_base.scss`: `76758cee6f0b095029c3f2381520dda14e13f235c1e2ea5a5316bddb03b5bade`
    - `_mixins.scss`: `25b5c74c75fdf902445b860b57132eb1b4ff0035f6ed6f1758b34c9b9facc971`
    - `_tokens.scss`: `44b2bdc83e87e94ade2112dd6f98363f894791ffd1a9d4da222340724c873404`
  - Summary: `head=8e00906 baseline=8e00906 files=6 diff=c429319a8ecb untracked=3/d24ceb4ad187`
- Before/after identity: the same command after the analysis printed `head=8e00906 baseline=8e00906 files=6 diff=c429319a8ecb untracked=3/d24ceb4ad187`. It matches. Nothing changed unexpectedly. The only attempted write was this report, and the client refused it.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Behavior preservation (2.1, 2.2) | Compiled `git show 8e00906:dashboard/src/styles.css` and the current `dashboard/src/styles.scss` with the same Sass (1.97.3, bundled with `@angular/build`), and compared them with `evidence/compare-css.mjs` | `entries A=588 B=588 differing positions=0` | This independently confirms the split keeps rule order and declarations. Because one compiler built both sides, the three `calc()` differences in the evidence come from Sass, not from the split |
| Does a partial emit CSS when `@use`d (question b) | Compiled each partial on its own with Sass 1.97.3 | `_mixins.scss` 0 bytes, `_tokens.scss` 1191 bytes, `_base.scss` 724 bytes | `_mixins.scss` is safe for component stylesheets. `_tokens` and `_base` are for the global stylesheet only (ANALYSIS-003) |
| Component use of the breakpoint mixins (question b) | Compiled a probe component stylesheet: `@use "mixins"` plus `@include mixins.max-width(mixins.$bp-600) { … }` | The output is only the probe's own rule and an `@media (max-width: 600px)` block | The mixin API works as is for components |
| Emulated encapsulation of the selector shapes in use | Ran `encapsulateStyle` from `@angular/compiler` 21.2.25 on sample rules | `:root .board-card[data-repository-color="teal"]` becomes `[_ngcontent-c1]:root .board-card[…][_ngcontent-c1]`. Archive selectors get one attribute per compound selector, and `@media` blocks are kept | Rules that start with `:root` stop matching inside a component (ANALYSIS-002). Archive selectors are fine |
| Theme-dependent selectors in view sections | `grep data-theme` and `grep ^\s*:root` over `styles.scss` | 0 matches. The only `:root` rules are the 16 that `repository-footer-rules` generates | Themes switch through custom properties, so view sections can move into components without rewriting theme selectors. The repository footer rules are the one exception |
| Half-converted pieces (question c) | Read `styles.scss` lines 1 to 160 and every Sass construct (`@use`, `@include`, `$`, `#{}`), and grepped for `@media` | All 8 `@media` blocks became mixin includes, and no `@import` is left. The 8 `.repo-dot[data-repository-color=…]` rules (lines 132 to 139) are still written by hand | ANALYSIS-001 |
| Placement of primitives (question a) | Line positions of the primitives in `styles.scss`, and a check of the archive markup against later global rules and media-block rules | `.section-heading` 470, `.badge` 736, `.card-repository` 771, `.card-documents` 777, `.status-dot` 813, `.panel` 822, `.compact-empty` 1271, `.chip` 2692 | Leaving them in place is correct. ANALYSIS-004 gives the guidance for later steps |
| Cascade risk of task 5.2 (archive rules into a component) | Looked for global rules after line 2920, and inside the 8 media blocks, that target the archive markup classes (`panel`, `section-heading`, `card-documents`, `change-title`, `badge`, `chip`, `status-dot`, `compact-empty`) and `input` | None found. All archive rules (lines 2879 to 2920) come after the primitives they refine | Low risk. The planned screenshot comparison remains the check |
| Build config (2.1) | Read `angular.json` and grepped for `styles.css` references | `angular.json` sets `styles`, `inlineStyleLanguage: "scss"` and the component schematics default `scss`. The `test` target inherits them from `build`. In `WorkLog.csproj`, `DashboardInput` covers `src/**/*`, so a change to a new partial triggers a rebuild of the embedded dashboard. Outside the roadmap's history line, nothing references `styles.css` any more | Complete |
| Architecture drift | Grepped `docs/architecture.md` | The architecture doc says nothing about stylesheet structure | Not applicable |
| Performance | Sizes from the evidence: 51578 bytes before, 51564 bytes after | No runtime change | Hypothesis only, not measured: later moves into component styles shift bytes from the global CSS into the JS bundles. The total should stay about the same, well within the 1 MB / 2 MB initial budgets |

## Steady-state cost and bounds

The target is build-time stylesheets and builder configuration. Nothing in it runs continuously or accumulates state.

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | none | source observation | Not applicable: no timers, polls or loops in scope |
| Cache lifetime versus interval and refresh duration | none | source observation | Not applicable: no caches in scope |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | none | source observation | Not applicable: the Sass maps are fixed at build time |
| Repeated full reads where a change check would do | none | source observation | Not applicable: no request handling in scope |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Sass compiler | source observation | `@angular/build` resolves Sass from its own dependency (1.97.3, locked in `package-lock.json`). No new tool lookup is added |

## Findings

### ANALYSIS-001: Repository dot colors are still written by hand next to the new color map

- Severity: suggestion
- Related task / requirement: 2.2, design decision 4 (repository-color map), question (c)
- Locations: `dashboard/src/styles.scss:132-144`, `dashboard/src/styles/_mixins.scss:26-53`, `dashboard/src/repository-colors.ts:1`
- Observation:
  - `$repository-footer-colors` holds the 8 palette keys and generates the 16 footer rules.
  - Just above them, the 8 `.repo-dot[data-repository-color="…"] { background: … }` rules repeat the same 8 keys by hand.
  - The design asks only for the 16 footer rules, so this is not a defect. But the map should be the one place that lists the palette, and today adding or renaming a color still takes three edits: the map, the dot rules, and `repositoryPaletteKeys` in TypeScript.
  - Each map value is a 3-item list read by position with `list.nth`. Adding a fourth value (the dot color) would make those reads by position easier to get wrong.
- Proposed improvement and benefit:
  - Change each map value to a nested map, for example `"teal": (dot: #72c7b4, dark-background: #203b3a, dark-text: #edf8f4, light-background: #e4f3ee)`, read with `map.get`.
  - Replace lines 132 to 144 with one `@include mixins.repository-color-rules;` that emits, in this order:
    1. the 8 dot rules;
    2. the existing `.board-card[data-repository-color] .card-footer` rule;
    3. the 8 dark footer rules;
    4. the 8 light footer rules.
  - This keeps the compiled order exactly as it is, and the SCSS then lists the palette in one place.
  - A comment that names the TypeScript list is enough. A unit spec that checks the map keys against `repositoryPaletteKeys` is not needed.
- Behavior-preservation risks: keep the color literals exactly as they are written now, so the compiled declarations stay the same. The dot rules are written on single lines in the source, which does not matter once the comparison normalizes whitespace.
- Evidence type: source observation
- Verification / measurement plan: compile before and after, and run `compare-css.mjs` against `evidence/after-2.2-styles.css` or a build from the same compiler. Expect `differing positions=0`.
- Relationship: none

### ANALYSIS-002: The repository color rules must stay global; encapsulated `:root` selectors stop matching

- Severity: warning (for the Ongoing step's plan; nothing is broken today)
- Related task / requirement: 2.2; roadmap shared decision 8 ("View-only rules live in the view's component `.scss`"); the later Ongoing step
- Locations: `dashboard/src/styles/_mixins.scss:37-53` (`repository-footer-rules`), `dashboard/src/styles.scss:144` (its only include)
- Observation:
  - The footer rules target `.board-card`, so they look like Ongoing-only rules. A later step would naturally move `@include mixins.repository-footer-rules` into the Ongoing component stylesheet.
  - Probe with `encapsulateStyle` from `@angular/compiler` 21.2.25, the version in use:
    ```
    [_ngcontent-c1]:root   .board-card[data-repository-color="teal"][_ngcontent-c1] { --x: 1; }
    [_ngcontent-c1]:root[data-theme="light"]   .board-card[data-repository-color="teal"][_ngcontent-c1] { --x: 2; }
    ```
  - `<html>` never carries the content attribute, so all 16 rules would stop matching. In both themes, the footers would quietly lose their colors because the custom properties are no longer set.
  - The unit specs check attributes, not computed colors (`app.board.spec.ts:269-285`), so only the screenshot check would catch this.
  - The `.repo-dot` color rules (ANALYSIS-001) are global for a second reason: both the sidebar (Shell, `app.html:56`) and the board (`app.html:436`, `470`, `486`) use them.
- Proposed improvement and benefit:
  - Record in design decision 4, or as a note under roadmap decision 8, that the repository color rules (dots and footers) are global, theme-level rules. They stay in the global stylesheet when Ongoing moves, and no component stylesheet includes the color mixin.
  - They can later move to a global partial such as `_repository-colors.scss`, once the global rules around them have moved out. Their position does not matter for the result:
    - the footer rules set only `--repository-footer-*`, which no other rule sets;
    - the dot rules (specificity 0,2,0) compete only with the lower-specificity `.repo-dot` and `.all-dot` rules.
  - The compiled-CSS comparison would still report that move as a reordering, so make it as a deliberate, separately verified step.
  - Rewriting the rules with `:host-context([data-theme="light"])` would change the selectors and is not needed.
- Behavior-preservation risks: none for the current target. The risk applies to the Ongoing step.
- Evidence type: measured result (compiler probe on the installed Angular version). The rendering consequence is inferred.
- Verification / measurement plan: in the Ongoing step, compare board screenshots in both themes with single-repository cards. Check that the compiled global CSS still contains the 16 `:root … .board-card[data-repository-color=…]` rules.
- Relationship: none

### ANALYSIS-003: Nothing marks which partials component stylesheets may `@use`

- Severity: suggestion
- Related task / requirement: 2.2, question (b), roadmap decision 8
- Locations: `dashboard/src/styles/_tokens.scss:1`, `dashboard/src/styles/_base.scss:1`, `dashboard/src/styles/_mixins.scss:1`, `dashboard/angular.json:21-22`
- Observation:
  - Compiled on its own, `_mixins.scss` emits 0 bytes, so components can use the breakpoint mixins at no cost.
  - `_tokens.scss` (1191 bytes) and `_base.scss` (724 bytes) do emit CSS. A component that `@use`s either one would copy those rules into every such component. The encapsulation shim would also add the component attribute to them (`[_ngcontent-…]:root`, `*[_ngcontent-…]`), so they would no longer match the elements they are meant for.
  - The three files sit side by side, and nothing tells a later step which one components may use.
  - Components will reach `_mixins` by a relative path that depends on how deep the component folder is (for example `@use "../styles/mixins"`).
- Proposed improvement and benefit:
  - Add a one-line header comment to each partial: "global only, emits CSS" for `_tokens` and `_base`, and "emits no CSS, safe to `@use` from components" for `_mixins`.
  - Optionally, add `"stylePreprocessorOptions": { "includePaths": ["src/styles"] }` to the build options, so components can write `@use "mixins"` at any depth. The Angular workspace-config docs (fetched with ctx7) say this option applies to both component and global styles.
  - In later steps, a review grep for `@use .*(tokens|base)` in component `.scss` files is enough. A tooling rule is not needed.
- Behavior-preservation risks: comments do not change the output. `includePaths` changes only how import paths are found. Keep the existing `@use "styles/…"` lines or switch them to bare names, and rerun the CSS comparison either way.
- Evidence type: measured result (sizes emitted by Sass 1.97.3)
- Verification / measurement plan: compile `styles.scss` and compare (expect 0 differences). In the first component step, compile a component that `@use`s `mixins` and check that its output contains only its own rules.
- Relationship: none

### ANALYSIS-004: Answer to question (a): keep the primitives where they are; update the design text and record when they may move

- Severity: suggestion
- Related task / requirement: 2.2, 5.2, design decision 4 (lists `.panel`, `.badge` and others under `_base.scss`), the roadmap target state (`_base.scss (shared primitives…)`), ORCH-001
- Locations: `dashboard/src/styles.scss:470, 736, 771, 777, 813, 822, 1271, 2692`; `dashboard/src/styles/_base.scss:33-40` (`.theme-toggle`)
- Observation:
  - Narrowing `_base.scss` is the right call.
    - Sass emits a used module's CSS before the rules of the file that uses it. Moving `.panel` (line 822) or `.chip` (line 2692) into `_base.scss` would put them ahead of view rules that now come before them and style the same elements at equal specificity. Rules that win today would then lose.
    - `compare-css.mjs` could no longer show that the compiled order is unchanged, which is the split's stated contract.
  - Design decision 4 still says `_base.scss` holds the shared primitives. Only the evidence and ORCH-001 record the change, so later steps would read a plan that no longer matches the code.
  - A related cascade effect applies to every later move.
    - Rules that move into a component gain one attribute per compound selector, and component styles load after the global sheet.
    - So a view rule that today loses to a later global rule of equal specificity would win after the move.
    - For the archive (5.2), no such later or media-block global rule targets the archive markup. All archive rules (lines 2879 to 2920) come after the primitives they refine. Other views need the same check.
  - `_base.scss` also holds `.theme-toggle`, a topbar (Shell) rule that happened to sit among the leading element rules.
- Proposed improvement and benefit:
  - Update design decision 4: `_base.scss` holds the leading element rules for now, and the shared primitives stay where they are in `styles.scss`.
  - Add a rule for later steps: a primitive may move into `_base.scss` once no global rule left between the top of the file and that primitive styles the same elements with equal or lower specificity and conflicting properties. Verify each such move with the CSS comparison; the only accepted differences are the moved rules' positions.
  - In each component step, check whether any global rule after the moved section targets the moved markup.
  - When the Shell moves, move `.theme-toggle` from `_base.scss` to the shell stylesheet. It sets none of the properties that the surrounding `button` and focus rules set, so moving it is safe.
  - This keeps the roadmap's end state and gives each step a check it can follow step by step.
- Behavior-preservation risks: none for the current target (documentation only).
- Evidence type: source observation
- Verification / measurement plan: the planned 5.2 checks cover the archive case: the compiled global CSS may differ only by the removed archive rules, and Archive screenshots in both themes at both widths must match. Use the same two checks in each later step.
- Relationship: ORCH-001 (the design note it asks to record)

## Re-verification

None (first report for this change).

## Assessment and limitations

- Scope covered:
  - tasks 2.1 and 2.2 in full;
  - the partial layout and the mixin and map API;
  - readiness for component stylesheets, including task 5.2.
- Conversion quality: the conversion is clean and keeps behavior unchanged.
  - Compiling the baseline and the current state with the same Sass gives 588 identical entries.
  - All 8 media blocks use the mixins, and no `@import` is used.
  - Theme colors stay CSS custom properties.
  - `angular.json` is complete for 2.1.
- Answers:
  - (a) Keeping the primitives out of `_base.scss` is correct. Record it in design decision 4 and adopt the move rule in ANALYSIS-004.
  - (b) The breakpoint mixins suit component stylesheets, and `_mixins.scss` emits nothing when `@use`d. Keep the repository color rules global (ANALYSIS-002), and never `@use` `_tokens` or `_base` from a component (ANALYSIS-003).
  - (c) The only half-converted piece is the hand-written dot color rules (ANALYSIS-001).
- Not performed: no Angular build, unit tests or Playwright runs; those milestone checks belong to QA and the evidence. Performance points are hypotheses only.
- Probe files: throwaway files in the session's temporary scratch directory, outside the repository. No dashboard or server was started.
- Unexpected writes: none.
- Report write: refused by the client; this text is returned inline for the orchestrator to save at `reports/analysis-001.md`.
- Decisions needed:
  - whether to take ANALYSIS-001 in this change, since it does not change behavior, or defer it;
  - where to record the global-only rule for repository colors (ANALYSIS-002) and the rule for moving primitives (ANALYSIS-004): design decision 4 or roadmap decision 8.
