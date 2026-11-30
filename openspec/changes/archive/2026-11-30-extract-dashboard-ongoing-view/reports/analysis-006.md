# Analysis report: extract-dashboard-ongoing-view / 006

## Review target

- Reviewer / role: Codex / code-analyzer.
- Client / version / mode / model (resolved ID): Codex CLI 0.172.0 / Default / gpt-6.1-sol.
- Date: 2026-11-30 (UTC).
- Change root / assignment: `<repo>/openspec/changes/extract-dashboard-ongoing-view` / ANALYSIS-REV-006.
- Task and requirement references: tasks 5.4-5.5 and final coherence in 6.4; [proposal](../proposal.md), [design](../design.md), [tasks](../tasks.md).
- Scope: the stable 11-file target below, with focused rechecks of ANALYSIS-081/082/083 and regression inspection of their shared consumers. QA-141/142/143 are the corresponding duplicates. ORCH-002/003 remain subject to full QA acceptance.
- Relevant neighboring paths: Archive, History and Daily templates/styles, shared style partials, root Ongoing/time state, shell review and preference adapters, and `docs/architecture.md`.
- Reading limits and paths read outside target: required role/project facts/template; the change's proposal, design, tasks, [DEV-009](../evidence/dev-009.md), [analysis-005](analysis-005.md), [QA-008](qa-008.md), and prior probe; repository-installed Playwright and ignored compiled assets. No personal client settings, real journal or running dashboard was accessed.
- Baseline commit: `44b26d898cdfc2356c4c7818f9921d7e46778cb5`.
- Prior coverage: analysis-005's ownership, typed boundary, navigation/preferences, drag/focus and assertion-preservation review is carried forward for the unchanged TypeScript/templates/tests. DEV-009 changes only global/Ongoing styles and one obsolete roadmap follow-up. The new view HTML/TypeScript hashes remain identical to analysis-005. Current source inventory and targeted shell/spec diff inspection found no change requiring broader repeat analysis; full functional execution belongs to QA-009.

Implementation identity before analysis:

```text
HEAD: 44b26d898cdfc2356c4c7818f9921d7e46778cb5
Baseline: 44b26d898cdfc2356c4c7818f9921d7e46778cb5
Paths: dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md
Manifest:
  ? dashboard/src/views/ongoing-view.html
  ? dashboard/src/views/ongoing-view.scss
  ? dashboard/src/views/ongoing-view.ts
  M dashboard/src/app.board.spec.ts
  M dashboard/src/app.html
  M dashboard/src/app.reliability.spec.ts
  M dashboard/src/app.reviews.spec.ts
  M dashboard/src/app.spec.ts
  M dashboard/src/app.ts
  M dashboard/src/styles.scss
  M docs/roadmaps/dashboard-modernization.md
Tracked diff SHA-256: 20e130770898fa31df3c934ae8404c9d10d2d476dbff8c8c2fccbbc122a10520
Untracked file SHA-256:
  c7c58866376784efc9c8d96126f16438a58c1ab7252df0cd17b806b7b2bbe4e9  dashboard/src/views/ongoing-view.html
  fb0d70fabed0a7a16b10c049ed17e1340644d9460b1f31a7398d172d6bcdd2c1  dashboard/src/views/ongoing-view.scss
  92372bfafb8f587dc93f9659b66bfc326f11a484a0a42b7b82abda65e8857556  dashboard/src/views/ongoing-view.ts
Summary: head=44b26d8 baseline=44b26d8 files=11 diff=20e130770898 untracked=3/a227afec2a97
```

The same `scripts/review-identity.ps1 -Baseline 44b26d8 -Paths dashboard/src docs/roadmaps/dashboard-modernization.md docs/architecture.md` command returned the identical manifest, complete hashes and summary after execution. There was no unexpected implementation write. Only this report and its reserved evidence were written in committable paths.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Shared selector ownership | Inventoried production template consumers and both global/component styles | Shared stats/typography, tiny/status dots, live-announcer hiding, change titles, repository labels, document controls and footer-child rules are global again | Passed by source inspection; no shared family remains restricted to Ongoing scope. |
| Scoped interaction precedence | Inspected colocated menu bases and open/hover/focus states; executed independent compiled fixture | `ongoing-view.scss` retains each menu state with its base and uses `.board-card.change-card:hover`; global states remain available to any other consumers | Passed: open summary, hovered summary, focused/hovered action and hovered card properties equal baseline. No general specificity escalation was added. |
| Responsive shared family | Executed compiled fixture at 1440, 1100, 850 and 600 pixels | Stat padding/min-height, small typography, glyph visibility, stats grid tracks/gaps and representative History stats all match the checkpoint | Passed. The 1100px small text is 8px; shared 1200/850/600 breakpoints remain effective. |
| Cross-scope shared consumers | Executed representative DOM with separate Ongoing, shell, History, Archive and Daily scope attributes | Announcer position/size/clip, History stats and tiny dot, Archive title/repository/document layout and Daily status dot match baseline at all four widths | Passed as an isolated compiled-CSS fixture. Actual application view checks remain QA-owned. |
| Neutral/palette footer precedence | Executed both themes for neutral plus all eight palette colors | [Recorded results](../evidence/analysis-006/cascade-results.json) preserve exact baseline foreground/background values and ratios | Passed. Neutral light is 5.3517:1; neutral dark is 9.4710:1; all palette cases exceed 10.75:1. The neutral selector excludes palette attributes, so it cannot override palette text. |
| Style duplication and boundary regression | Checked global rules, view rules, shared partials and `TicketList` consumers | Shared emitting partials are not imported by Ongoing; repository palette/dots and `TicketList` internals remain global; local interaction overrides have a concrete encapsulation purpose | Passed by source inspection. No new style/data owner, dependency or polling behavior was introduced. |
| Final source coherence and assertions | Carried analysis-005's unaffected coverage; inspected view root-store use, keyed decorations, shell binding, same-column guard, deferred focus, preference fitting and retargeted spec excerpts | One production `buildBoard` invocation remains in `withOngoingData`; view has no live registration or production test setter; shell still requests reviews with `scope: all`; fitting updates root order | Passed by source inspection. Existing browser assertion files have no diff. This is structural coverage, not a claim of new full functional execution. |
| Architecture and roadmap | Compared delivered ownership and carried adapters with design and `docs/architecture.md` | Reader/read/review/preferences/global reporting remain assigned to step 5; the separate shell question remains; stale step-4 palette follow-up is removed | Passed for coherence. Roadmap status still correctly awaits final visual/runtime acceptance. No architecture correction is required by these CSS changes. |
| Independent probe and build isolation | `node openspec/changes/extract-dashboard-ongoing-view/evidence/analysis-006/cascade-recheck.mjs` | [Probe](../evidence/analysis-006/cascade-recheck.mjs), [results](../evidence/analysis-006/cascade-results.json) | Passed after outside-sandbox retry. Initial sandbox Edge launch failed before page creation. No server or user data was used. |
| Whitespace and identity | `git diff --check -- dashboard/src docs/roadmaps/dashboard-modernization.md docs/architecture.md`; before/after identity command | Diff check passed with ordinary line-ending notices; target hashes identical | Passed. |
| Committable hygiene | Searched this report and reserved source/result evidence for credentials, personal/machine data and test residue | Only repository-relative paths, synthetic fixture labels, computed colors and opaque hashes are recorded | Passed; no actual hit. Full change-root hygiene and screenshot review remain QA-owned. |
| Full application acceptance | Full unit/.NET/browser suites, all 36 matched captures and one-pixel expanded-card analysis | Assigned independently to QA-009 | Not performed by this role. No claim is made from the earlier wrong capture directory or the unresolved one-pixel image. |

### Independent fixture method

The frozen production `main-OKBGPN5I.js` and `styles-LMYDHPBN.css` were copied to ignored `artifacts/analysis-006/compiled` before QA's rebuilds. The recorded SHA-256 values are respectively `0961c54e967abeb80247179c61a66659d3aefefbe072b17e08fb69553e0f4ca4` and `d2cf89a03683f28e73bebe07e22d47d755c1cecc0833abe0d699bc548b37ba7b`.

The fixture extracts only Ongoing's compiled component styles and gives them their own probe scope; shell/History/Archive/Daily nodes have distinct attributes. It compares current computed properties with the accepted checkpoint's global stylesheet, expanding the same numeric media wrappers. Tokens/base partials and repository-palette mixin are unchanged in the target. The unchanged palette mixin's compiled custom-property rules are reused in the baseline fixture; the prior global board-footer foreground declaration is preserved. Assertions require exact computed-property equality and a minimum 4.5 contrast ratio for every tested footer.

This specifically measures shared primitive and Ongoing cascade behavior. It does not instantiate Angular, replace QA's actual-view checks, establish full-page screenshot equality or explain the prior one-pixel image difference.

### Selector and consumer mapping

| Family | Consumers | Result |
| --- | --- | --- |
| `.stats-grid`, `.stat-card`, child typography and `.stat-glyph` | Ongoing overview, History statistics | Passed: global family and global responsive variants reach both scopes. |
| `.tiny-dot` variants | Ongoing overview, History legend | Passed: global dimensions/display/colors restored. |
| `.visually-hidden` | Ongoing board announcement, shell live announcer | Passed: global position/clip rules restored. |
| `.change-title`, `.card-repository`, `.card-documents` and button states | Ongoing cards, Archive entries | Passed: shared base is global; Ongoing-specific dimensions/margins remain local; Archive's existing scoped margin adjustments remain valid. |
| `.status-dot` and done variant | Ongoing, Archive, Daily | Passed: global dimensions/background restored. |
| Board/filter/menu/drag/ad-hoc/inbox families | Ongoing | Passed: local ownership retained with coherent interaction and media states. |
| Repository palette/dots, shared review entries and `TicketList` internals | Multiple components | Passed: global scope retained; no view-only selector attempts to style another component's internal markup. |

## Steady-state cost and bounds

| Question | Component(s) | Evidence type | Answer |
| --- | --- | --- | --- |
| Idle work per interval (requests, spawned processes, file reads/hashes, journal reads) | View and accepted root scheduler | Passed by source observation; not benchmarked | CSS correction adds no interval, request, process, file/hash or journal read. Prior accepted scheduler behavior is unchanged. No performance measurement is claimed. |
| Cache lifetime versus interval and refresh duration | View groups and keyed decorations | Passed by source observation | Reactive invalidation still follows current board/inbox/read inputs, with no TTL, new polling or serialized refresh chain. CSS adds no cache. |
| Unbounded state (collections, maps, files growing with use, the limit they hit) | Root order, keyed view maps and focus callback | Passed by source observation | Prior bounded order/preferences behavior and recomputed maps are unchanged; callbacks retain destruction/navigation guards. CSS adds no accumulating state. |
| Repeated full reads where a change check would do | Shared review/read loaders and view recreation | Passed by source observation | Scope changes continue filtering shared data; no additional full read or dataset load was added by this correction. |
| External tool discovery (fixed paths, PATH search, package-manager locations, timeouts) | Product and review fixture | Not applicable to product; passed for review fixture | Product executable discovery did not change. Review uses repository-installed Playwright/Edge, a 60-second overall deadline, 30-second launch and bounded operations; its own browser is closed in `finally`. No dashboard or installation/PATH matrix was exercised. |

## Findings

**No new findings.** No suggestion is raised in this focused recheck. The three assigned CSS findings pass within the source/compiled-style scope below; final task acceptance and ledger status remain with the orchestrator.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-081; duplicate QA-141 | `20e130770898 / a227afec2a97` | Local state selectors and exact baseline equality for open/hover/focus/card feedback; four-width typography/grid fixture | Verified within the assigned cascade scope. |
| ANALYSIS-082; duplicate QA-142 | Same target | Shared consumer source inventory and distinct-scope compiled fixtures for shell/History/Archive/Daily primitives | Verified within source/compiled-style scope; actual application view coverage remains with QA. |
| ANALYSIS-083; duplicate QA-143 | Same target | Exact baseline neutral text/background in both themes; light5.3517/dark9.4710; all eight palettes retain baseline colors and exceed threshold | Verified within the compiled-style scope. |
| ORCH-002 | Same target | Neutral and palette fixture checks pass | Relevant CSS failure is corrected; complete unchanged browser contrast acceptance remains QA-owned, so the entire ledger item is not closed here. |
| ORCH-003 | Same target | Source retains the max-width1000 board wrapper and narrow filter/inbox wrappers | Original media-wrapper correction remains structurally sound. Complete 36-state comparison and one-pixel expanded-card explanation were not performed by this role. |

## Assessment and limitations

The corrected CSS restores shared scope and the intended interaction/responsive precedence without changing the agreed data/view boundaries. All checked computed properties match the accepted checkpoint, and neutral/palette contrast passes in both themes. No new blocking source or coherence issue was found. The stable target's original view/assertion analysis is carried forward only for unchanged areas; new independent evidence specifically covers the CSS correction.

This report does not declare full implementation completion. QA-009 still owns the required runtime suites, actual affected-view checks, full 36-state comparison and explanation or resolution of the one-pixel expanded-card discrepancy. The roadmap completion wording must follow that acceptance. No live installation, packaged build, native client integration or performance benchmark was exercised. Before/after source identities match; no implementation mutation occurred during this review.
