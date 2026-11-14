# Findings: extract-dashboard-shell-and-archive

Orchestrator-owned ledger. Roadmap step 1 of `docs/roadmaps/dashboard-modernization.md`.

## Current orchestrator

- Client: Claude Code (Opus 5.5). Session: this session. Since 2026-11-14T12:30Z. Previous owner: none.

## Current state (resume here)

- **Authorization:** the user requested apply on 2026-11-14. Branch `change/extract-dashboard-shell-and-archive` off `main` at `8e00906`. The unpushed `stabilize-release-validation` work ships in the same release, by the user's decision.
- **Milestones (planned):** M1 = groups 1–2 (baseline, SCSS); M2 = groups 3–4 (stores, live sync); M3 = groups 5–6 (Archive view, acceptance; final, both reviews).
- **DEV-001 result (2026-11-14, done):** tasks 1.1, 2.1 and 2.2. Target `files=6 diff=c429319a8ecb untracked=3/d24ceb4ad187`, confirmed by the orchestrator.
  - Baseline: 386 unit tests and 61/61 e2e.
  - After 2.2: unit tests equal to baseline. e2e had one `EBUSY` lock flake, and the whole-run rerun passed 61/61.
  - Compiled CSS has the same order. The only differences are three `calc()` simplifications done by Sass.
  - Archive screenshots are byte-identical.
  - `_base.scss` was narrowed to the leading element rules, because moving the shared primitives would reorder the cascade (ORCH-001, a design note to record).
- **M1 review (2026-11-14, passed):**
  - `qa-001`: no findings. 386 unit tests pass, and e2e passed 61/61 on the first run. Archive and History screenshots, 8 pairs, are byte-identical. The `calc()` rewrites were judged equivalent, and the hygiene check passed.
  - `analysis-001` (saved under the fallback rule because the write was refused): ANALYSIS-001..004 triaged in the table.
  - The orchestrator's hygiene rescan of the files written after `qa-001` was clean.
  - Tasks 1.1, 2.1 and 2.2 are checked off.
- **Pending user decision:** a 3-checkpoint review cadence (M1, M2, M3) instead of a review per task group.
- **Next:** triage the M1 reports, then the M1 checkpoint commit (needs the user's OK).

## Summary

| ID | Source | Task | Severity | Blocking | Status | Owner | Verified |
|---|---|---|---|---|---|---|---|
| ORCH-001 | DEV-001 handoff | 2.2 | suggestion | no | verified | orchestrator | design.md decision 4 updated 2026-11-14; confirmed by analysis-001 |
| ANALYSIS-001 | analysis-001 | 2.2 | suggestion | no | deferred | — | follow-up: palette in one map; take up in the Ongoing step (roadmap step 4) |
| ANALYSIS-002 | analysis-001 | roadmap step 4 | warning | no (current acceptance not affected) | verified | orchestrator | recorded in roadmap decision 8 ("Repository colors stay global") |
| ANALYSIS-003 | analysis-001 | 2.2 | suggestion | no | verified | orchestrator | rule recorded in roadmap decision 8 ("Partials"); header comments and `includePaths` deferred to the first component step (5.2) |
| ANALYSIS-004 | analysis-001 | 2.2, 5.2 | suggestion | no | verified | orchestrator | design.md decision 4 plus the roadmap move and cascade-check rules |
