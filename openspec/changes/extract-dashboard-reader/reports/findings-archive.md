# Resolved and duplicate finding history

## QA-121

- 2026-11-30: QA-007 visually identified an absolute fixture path in a historical untracked chooser PNG; the value was not repeated in reports.
- Orchestrator preserved the exact bytes under confirmed ignored local artifacts and replaced the committable slot with a redaction note under the hygiene exception. No PNG pixels were altered.
- QA-008 independently verified original-slot absence, preserved SHA-256, ignore status, safe note and the four remaining historical PNGs. The issue is resolved; failed partial captures remain excluded from valid visual-baseline acceptance.

## ORCH-001

- 2026-11-30: Initial capture script reused mutated documents and shared read state across matrix pairs.
- DEV-005 isolates each pair with a fresh fixture/server/data directory and asserts original state. QA-006 independently verifies the correction by inspection; full visual-matrix execution remains separate acceptance.

## ORCH-002

- 2026-11-30: Capture script used a detail-drawer selector absent from baseline markup.
- DEV-005 uses activity-detail for readiness and capture. QA-006 independently verifies the selector against baseline markup by inspection.

## ORCH-003

- 2026-11-30: Baseline-002 stopped after one PNG because a manual visibility assertion did not wait for Source view.
- DEV-007 adds awaited locator/route/content readiness. Baseline-003 produced the source screenshot before stopping on a distinct heading ambiguity; QA-006 independently verifies the readiness correction by inspection.

## ANALYSIS-001

- 2026-11-30: Analysis-001 and QA-004 establish the missing controller authorization transition; QA-041 and QA-061 are duplicates.
- DEV-004 first correction adds a service-owned idempotent transition and real-controller proof-flow regression; the test failed before and passed after.
- QA-005 and analysis-002 independently verified the corrected fd8e8c2c866f / 4/390ccf901a28 target; resolved with no further cycle.

## ANALYSIS-002

- 2026-11-30: Analysis-001 and QA-004 establish root/explicit disposal divergence; QA-062 is a duplicate. Existing preference/time cleanup was not claimed broken.
- DEV-004 first correction routes the root hook through common disposal; injector teardown regression failed before and passed after.
- QA-005 and analysis-002 independently verified root callback/waiter release, consistent disposed readings and repeat no-op behavior on the corrected target; resolved.

## QA-041

- 2026-11-30: Early QA-REV-003 message independently identified the missing controller authorization transition. The turn later hit a usage limit before writing its report.
- Disposition: duplicate of ANALYSIS-001; preserved in the summary table and covered by its correction/recheck.

## QA-061

- 2026-11-30: QA-004 independently traced the REST 401 path and confirmed the controller remains eligible for recovery.
- Disposition: duplicate of ANALYSIS-001; covered by its correction/recheck.

## QA-062

- 2026-11-30: QA-004 independently confirmed root destruction bypasses the common session/shell disposal path.
- Disposition: duplicate of ANALYSIS-002; covered by its correction/recheck.

## Evidence hygiene correction

- 2026-12-01: ANALYSIS081 from analysis-005 was corrected by DEV-016 attachment-generation checks around saved-owner reads/scheduling/callbacks. Two held-response regressions failed before; QA-015/analysis-006 independently verify133 affected units on ae30c449aa2b /2/017419e9e3c0. Data loads remain valid across DOM-host detach; B captures and same-object new attachments are protected.

- 2026-12-01: ANALYSIS061 DOM capture retention is corrected by DEV-014 per-token release on terminal/invalidated work and stale callback completion. QA-014/analysis-005 independently verify current131 focused units and exact target3cec83498eef /2/e395eef3d830. Distinct introduced detached-adapter scheduling regression is tracked as ANALYSIS081.
- 2026-12-01: ANALYSIS062 delayed initial-baseline publication is corrected by DEV-014 origin-epoch guards before state/automatic marks and after async responses. Close, A-after-B and authorization-loss regressions failed before; QA-014/analysis-005 independently verify the correction, preserving best-effort readable documents and existing reporting rules.

- 2026-12-01: QA-201 from QA-011/baseline007 is corrected by DEV-013's close-before-navigation order and independently verified by QA-013 against the complete baseline013 matrix.
- 2026-12-01: ORCH-005 explains baseline008's title timeout: the first source row could be the alternate fixture, and screenshot redaction removes visible identity text. DEV-013 resolves the intended primary source before redaction; QA-013 verifies exact-title capture for the complete120-state matrix without relaxing content assertions.

- 2026-12-01: ORCH-004 was corrected in the second cycle by DEV-012 after QA-010/baseline-006 exposed stale visible headings in the first correction. QA-011 independently verifies exact-title readiness through baseline-007's completed source-copy/navigation state; QA-101 remains a duplicate.
- 2026-12-01: QA-102 physical output containment is verified by QA-011's independent outside-sandbox probes for both redirected output parents, plus QA-010's ordinary output/refusal checks. Both sentinels remained untouched.

- 2026-11-30: Redacted a machine-specific absolute repository path from the failed capture log under `evidence/baseline/`. The underlying failure and earlier evidence remain intact; no implementation was changed.

- 2026-12-02: ANALYSIS141 from analysis-008 is deferred as a nonblocking suggestion: captureLoad enumerates scoped ID-bearing nodes per heading. No measured latency or accepted behavior failure is established. Reconsider during reader profiling or a future heading-lookup change; preserve exact IDs, host scoping, first-match DOM order and transient lookup lifetime.

- 2026-12-02: ANALYSIS161 (duplicate QA-341) from analysis-009/qa-018 was corrected by DEV029 busy release when live refresh invalidates a copy. Corrected regression fixtures fail four copy/page/clipboard cases on the verified old source, then pass all27 after correction. QA019 and analysis010 independently verify old completions cannot clear a newer copy; source f0010af67fd9 /9/4ffd4fa1730a and full541 units pass.
- 2026-12-02: ANALYSIS162 (duplicate QA-342) from analysis-009/qa-018 was corrected by DEV029 separate session liveness and detail currentness for error reporting. Seven actual superseded401 cases fail before and pass after, covering initial/page/live/copy paths; stale non401/state and disposal remain suppressed. QA019 and analysis010 independently verify the same corrected target. No required behavior was deferred.
