# Resolved and duplicate finding history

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

- 2026-11-30: Redacted a machine-specific absolute repository path from the failed capture log under `evidence/baseline/`. The underlying failure and earlier evidence remain intact; no implementation was changed.
