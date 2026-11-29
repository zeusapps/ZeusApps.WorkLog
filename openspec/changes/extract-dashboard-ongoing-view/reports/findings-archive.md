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

