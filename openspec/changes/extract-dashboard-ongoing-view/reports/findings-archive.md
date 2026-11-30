# Resolved finding history: extract-dashboard-ongoing-view

## ORCH-001: Baseline Escape/comment-field case did not reach its input

- 2026-11-28: At unchanged baseline `6af1ab0`, browser run timed out at `dashboard.spec.ts:904` while waiting for `Review comment`; result 22 passed, one failed, 38 not run. Recorded in ignored escalated-run log and contemporaneous DEV-001 summary; no app/server crash was recorded.
- One complete fresh-fixture retry passed 61/61 in 4.7 minutes, including the same case; no product or browser assertion changes. The original screenshot/trace/error-context attachments were inspected at the time but not copied before retry and are unavailable; the first run log survives.
- Independent `reports/qa-001.md` reconciled both outcomes and the attachment limitation. No baseline defect established; resolved without a product fix, with intermittent failure retained honestly in the baseline record.

## QA-001: Capture replay rebuilt the selected subject

- 2026-11-28: Initial QA replay followed the seeder's WorkLog ProjectReference into npm compilation and failed on concurrently edited source. This blocked independent capture reproducibility, without invalidating original captures taken while product source was frozen.
- DEV-003 replaced the reference with a standalone SQLite-only seeder, used existing Smoke commands for Daily, and added explicit prebuilt-app/hash selection and immutable output guards. Earlier exploratory BuildProjectReferences=false still invoked npm; only the final standalone build/replay is passing correction evidence.
- A handoff identity mismatch was explained by scope: the earlier summary included dev-003.md rather than packages.lock.json. Confirmed no post-handoff edit; the reviewed four-file helper scope includes the lock file.
- Independent QA-003 replay preserved the selected DLL hash before/after seeder build and after capture. Initial state assertion failed before any PNG; one fresh-output retry passed all 36 named states. No cause claimed for that first assertion failure.
- All original/replay dimensions match; 31 images are byte-identical, four differ only in fixture capture-time glyphs and one by three raster pixels. QA-003 verified the correction and recorded limitations; task 1.2 accepted.

## ANALYSIS-001 / duplicate QA-021: Fresh Ongoing load after teardown

- 2026-11-28: Both analysis-001 and QA-002 source-traced a startup continuation beginning a fresh Ongoing epoch after teardown, bypassing the old destroyed guard. QA-021 is a duplicate of canonical ANALYSIS-001; exact runtime reproduction was initially not performed.
- DEV-004 added normal-scope startup and root-disposal regressions. Before correction, two cases failed: late startup published an after-destroy row, and a post-root-stop load issued timeline/unlinked requests. Raw output is retained ignored; sanitized evidence is dev-004.md.
- Terminal disposal now blocks new loads and pending publication, called by shell and root teardown; view switches and supersession remain active, including stale/pending 401 reporting. Final developer checks: 480 units and production build pass.
- QA-004 independently reran 480 units and production compilation on the unchanged corrected target, verified startup/query/readiness, post-root-stop and pending disposal, navigation and 401 cases, and passed hygiene. Canonical finding verified; duplicate retained.
- Initial QA-002 / analysis-001 structural and behavior coverage is carried only for unchanged areas; QA-004 covers the four changed lifecycle source/spec paths. This is the functional-fix tier, not a claim that historical report identities equal the corrected target.

## Groups 3-4 scheduler correction

### ANALYSIS-041
- 2026-11-29: reported by analysis-003 and independently source-confirmed by QA-006; blocking task 4.4. Delayed startup can restart timer after shell teardown.
- Assigned DEV-007: regression-first terminal shell disposal, with startup retry/navigation/root cleanup retained.

### ANALYSIS-042
- 2026-11-29: analysis-003 demonstrated final-instance spies bypassed and startup boolean assertion weakened; blocks required task 4.2 assertion preservation.
- QA regards current guards as correct; gate is retained coverage and shared self-routing contract, not a claimed wrong request today.
- Assigned DEV-007: store-self cross-feature routing, positive/negative History and Daily interception, startup true. QA-103 duplicates startup subcase.

- QA-007 independently verified functional correction at 483 units and production build; analysis-004 verified routing and assertions. No blocker remains.


## Final view/style correction history

### ORCH-002
- 2026-11-29: first executed browser acceptance failed light shared footer contrast at dashboard.spec.ts:1880; 43 passed, 17 unrun.
- Captured artifacts/evidence/dev-008/browser-full-escalated.log; failure attachments to be preserved before rerun. DEV-008 owns CSS correction within task 5.4.
- First correction rerun failed neutral dark footer background at unchanged test line 1873; browser-contrast-corrected.log retained. Second correction restores shared footer base globally and preserves palette precedence; no third fix cycle if it fails.
- Required: unchanged browser contrast assertion and 36-state visual acceptance independently verified on corrected target.

### ORCH-003
- 2026-11-29: all36 capture comparison found desktop board stacked rather than three columns; narrow captures include exact matches.
- Initial screenshots/dev-008 preserved. Corrected set dev-008-corrected has three-column desktop board; root direct inspection and PNG dimensions match baseline for empty/filter/inbox.
- Comparison path audit confirmed old set was read. Corrected36: 35 matching dimensions, 19 exact pixels; one expanded dark desktop card differs1px. Probe confirms three columns1440/one600 and correct responsive controls.
- Final QA must explain date/glyph differences and1px capture height; no product edits authorized during final handoff.
- Required: desktop/narrow cascade, all36 matching visual states and unchanged browser checks on corrected target.

### ANALYSIS-081 / ANALYSIS-082 / ANALYSIS-083
- 2026-11-29: analysis-005 executed compiled CSS probe; base specificity defeats interaction/responsive states, shared rules no longer reach other views, neutral light contrast4.3729.
- QA-008 independently confirms source scope/precedence and token contrast. All three break task5.4; gated for correction after frozen reports.
- Next: restore shared families globally, preserve Ongoing overrides and neutral/palette precedence; rerun probe and full remaining runtime/visual acceptance.
- 2026-11-30: explicit continuation after token exhaustion; DEV-009 assigned first correction of these three findings. QA-141/142/143 retained as duplicates; independent QA-009 / analysis-006 reserved.
- 2026-11-30: DEV-009 frozen; 486 units, production build and compiled cascade probe pass. Independent rechecks assigned; one-pixel capture difference remains unexplained. Target identity is in dev-009.md and reviewer assignments.

- 2026-11-30 closure: DEV-009 restored shared global families, coherent scoped interaction states and neutral-only footer foreground. Analysis-006 independently reproduced exact baseline computed styles across four widths, both themes and all palettes.
- QA-013 independently passed486 dashboard units, production build, zero-warning Release,500 .NET tests and unchanged61 browser tests, including both-theme palette/shared/missing footer contrast. ORCH-002 and ANALYSIS-083 are verified; QA-143 retained as duplicate.
- QA-015 independently accepted all36 fresh baseline pairs:36 matching dimensions,17 pixel-identical; remaining pixels are date/time glyphs and negligible antialiasing. Expanded dark/light desktop cards364x245 match baseline; ORCH-003 verified without inventing a cause for the historical one-pixel capture.
- QA-016 independently reviewed parent-executed actual Angular style results on frozen DLL110DFC6359DC37D790A19C78A6D3FB59F15391ECA7CF8452F1764FF06B0C3605. Both themes/four widths and open/hover/focus/shared styles pass. ANALYSIS-081/082 verified; QA-141/142 remain duplicates. Earlier probe failures were selector/lifecycle harness errors, not product changes.
- Standalone realtime repeat passed10/10 in50.6sec under its ten-minute bound; source remained20e130770898 / a227afec2a97. Raw logs remain ignored. Source-only identity59decf624302 / a227afec2a97 carries into the final docs-only status change.

