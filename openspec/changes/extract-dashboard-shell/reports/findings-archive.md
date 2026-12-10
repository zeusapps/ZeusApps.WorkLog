# Closed and deferred finding history

## ANALYSIS-041: Narrow reader task-reference label changes visibility

- Analysis003/QA006 identified shared responsive hiding incorrectly narrowed to the shell component.
- DEV013 restored the global shared rule; analysis004 independently verified compiled selector coverage and current source identity.
- QA008 actual baseline/final measurements all match: display:block/12px at851, display:none/0px at850 and390 in both themes;12checks passed at target0dfddab203aa.
- Orchestrator marks verified. Broader shell visual acceptance remains a separate open gate.

## QA-081: Required baseline capture cannot enter its first view state

- 2026-12-09 QA005 observed an exact accessible-name lookup that omitted navigation icon/count content, failing before the first image.
- DEV012 corrected setup and verified the complete canonical baseline005 matrix with positive actual-application state assertions.
- QA007 independently validates222unique cases, every PNG hash/dimension, subject/seed identity and compiled inventory; initial-view setup is verified at harness19424044802e.
- Orchestrator closes the exact-navigation defect. A later final-run timeout is separately recorded as QA121, with no established shared cause.

## ANALYSIS-042: Unused shell remnants remain

- 2026-12-09 analysis003 and QA006 identified unused trackChange/loadOngoing plus the loadHistory wrapper left after extraction.
- DEV013 removed the methods/unused import and changed focusHistoryDay to the same store intent, with a focus-before-one-load regression.
- Analysis004 independently verifies caller search, compiled target identity0dfddab203aa and92focused tests; source identity unchanged before/after.
- Orchestrator marks verified; no behavioral or scheduling change and no scope deferral.

## QA-062: Timeout skips disposable fixture cleanup

- 2026-12-06 QA004 identified hard-exit bypass of fixture cleanup; DEV007 prepared but did not integrate the helper.
- 2026-12-09 DEV010 integrated the deadline with the common idempotent browser/server/fixture cleanup path, at harness identity9bc5c15dcff3.
- QA005 independently ran the scheduled-deadline regression with actual temporary-fixture removal and inspected the integration. No full15minute timeout was induced.
- Orchestrator verified this bounded correction from QA005; later collector changes retain regression coverage. Prior reports remain unchanged.

## ANALYSIS-001: Late saved-History restore publication

- 2026-12-06 analysis001 reproduced actual coordinator/History source under synthetic DI/HTTP: saved-zone validation wrote timezone/history after disposal; task2.6/design2 acceptance was incomplete.
- DEV005 added actual-store before-fail/after-pass regression and a restore epoch/session guard before publication, preserving saved-zone and configured fallback order.
- QA003 and analysis002 independently verify on7e3fa53dd147 /2/afea60c4084f; current553full and90focused units pass with explicit unaffected coverage mapping. Orchestrator marks verified; no scope deferral.

## QA-021: Startup regressions through temporary App wrappers

- 2026-12-06 QA002 found startup/token/retry tests still using App forwarding; task2.7/design6 require the actual coordinator owner.
- DEV005 retargeted startup calls, added standalone typed-browser-adapter owner tests without App, and removed private App.start; one rendered lifecycle assertion remains.
- QA003 independently verifies on7e3fa53dd147 /2/afea60c4084f. Orchestrator marks verified; no scope deferral.

## QA-063: Clipboard matrix overstates permission coverage

- 2026-12-06 QA004 suggestion: matrix describes browser permission grants/denials, while implementation overrides clipboard API success/failure.
- Nonblocking: design requires actual shell copy toast/fallback states, not native permission coverage. Actual harness classification is synthetic clipboard API behavior, not a permission probe.
- Deferred per severity gate, with no fix/recheck assigned. Reconsider during a user-requested capture documentation change or permission-specific coverage extension; no required acceptance waived.

## 2026-12-10: QA-061 and QA-161 verified

- QA-061: Earlier modal setup lost the reader on navigation. DEV010/012 preserved the real History document route and simultaneous dialogs; QA010 verifies both dialogs and exact reader identity in all ten full-pair modal cases. New notice mismatch is independently tracked as QA-181.
- QA-161: QA009 identified loading expiring during theme persistence. DEV015 held the catalog response through capture and skipped readiness-dependent startup theme persistence waits; QA010 independently passes helper regressions, twelve paired edge cases and the complete loading cases in baseline008/final005. Normal settled-state waits remain intact. Finding verified; no product code change.

## 2026-12-10: QA-181 and QA-121 verified

- QA-181: QA010 found a persistent notice only in baseline modal600dark because the setup restored an invalid unasserted anchor. DEV016 selects the real seeded prose match, derives its line and checks focused rendered target, exact Back identity and no unavailable notice. QA011 independently verifies all ten corrected modal cases: same pinned subjects and common seed, valid assets/APIs, identical DOM/styles and zero changed pixels. No product defect established.
- QA-121: Earlier incomplete or mismatched captures were rejected as documented in QA007/009/010. QA010 verifies completed baseline008/final005 with all222case IDs, shared seed, valid assets and zero API failures. QA011 accepts212unaffected pairs plus ten correctedmodal pairs with explicit provenance; the only residual changes are32thin-border pixels across ten images with identical computed styles, and generated framework attributes account for raw selector differences. All503normalized selectors match. Historical manifests remain untouched; supplement is not represented as a newfullrun.
