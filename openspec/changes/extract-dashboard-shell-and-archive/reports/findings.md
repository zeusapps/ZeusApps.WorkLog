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
- **User decisions (2026-11-14):**
  - The M1 commit was approved, and the user reviewed the SCSS diff themselves.
  - Proceed with the whole change, with no intermediate reviews. Only the final completion review runs, with both QA and analysis.
  - No push.
- **Checkpoint commit:** `35efb23` (M1, local).
- **DEV-002 result (2026-11-14, done):** tasks 3.1–4.2.
  - Target `files=16 diff=6077bfcb9020 untracked=8/3018700c8f05`, confirmed by the orchestrator.
  - Unit tests: 412 pass (26 new). e2e passed 61/61 in a single run.
  - Assertions: retargeting only, with no `expect` changes.
  - Hook deviations, with semantics unchanged, are recorded in design decision 2.
- **DEV-003 result (2026-11-14, done):** tasks 5.1, 5.2 and 6.1.
  - Target `files=25 diff=a8c47b13b182 untracked=11/8bc46e96f441`, confirmed by the orchestrator.
  - Unit tests: 413 pass. e2e passed 61/61 on the first run, and the c06 repeat passed 10/10.
  - Compiled CSS: only the 8 archive rules were removed.
  - Archive screenshots: dark is byte-identical. Light differs only in the theme button label, because the baseline was captured by setting `data-theme` directly.
- **Active:** the final review, `qa-002` and `analysis-002`, on that target.
- **Reservations for the final review:** `qa-002` (QA-020..039) and `analysis-002` (ANALYSIS-020..039).
- **`qa-002` (2026-11-14, passed):**
  - Unit tests: 413 pass. e2e passed 61/61 on the first run.
  - Global CSS diff: only the archive rules were removed.
  - Archive screenshots against a true `35efb23` build, with the theme switched through the button: 4 of 4 byte-identical.
  - Live-sync equivalence and moved tests: confirmed, retargeting only.
  - Findings QA-020..022 are all suggestions.
- **`analysis-002`** (saved under the fallback rule): ANALYSIS-020 was gated and fixed by DEV-004, then verified by `qa-003`. The other findings are deferred to the roadmap's "Carried into step 2" section, or recorded as roadmap rules.
- **Completion (2026-11-14):**
  - Both current role reports cover the final target: `qa-002` + `qa-003`, and `analysis-002`.
  - Every finding is triaged. The only blocking finding is verified.
  - Tasks 1.1–6.2 are checked off, and roadmap step 1 is done.
  - Final target: `files=26 diff=24242d09a326 untracked=12/c6c83f1f354b`.
  - The user authorized proceeding with the whole change, including commits. No push.
- **Next:** archive when the user asks. Step 2 (`extract-dashboard-daily-view`) starts from the roadmap.

## Left on App after step 1 (task 6.2)

Source: ANALYSIS-027's inventory, updated for DEV-004, which deleted `latestActivity`. Removal steps refer to the roadmap.

| Member | Kind | Remove in |
|---|---|---|
| `liveStatus` | alias (specs only) | step 5, or earlier by retargeting the specs |
| `activity` | alias | step 4 |
| `timezone` | get/set accessor to `DisplayFormat` | setter in step 3; reads in steps 4–5 |
| `repositoryLabel`, `sourceLabel`, `sourceShort`, `statusLabel`, `formatDate`, `formatTime` | template delegates | when the last template that uses each one moves; step 5 at the latest |
| `catalog`, `selectedRepos` | aliases | step 5 |
| `presentedLiveStatus`, `liveBarVisible`, `liveAnnouncement`, `lastSuccessfulRefresh`, `unauthorized` | shell aliases | open question: shell extraction (roadmap) |

`ArchiveView` boundary items that later steps replace:

- input `commentCounts`: replaced when review state moves (step 4 or 5);
- output `open`: replaced when the reader moves (step 5).

## Summary

| ID | Source | Task | Severity | Blocking | Status | Owner | Verified |
|---|---|---|---|---|---|---|---|
| ORCH-001 | DEV-001 handoff | 2.2 | suggestion | no | verified | orchestrator | design.md decision 4 updated 2026-11-14; confirmed by analysis-001 |
| ANALYSIS-001 | analysis-001 | 2.2 | suggestion | no | deferred | — | follow-up: palette in one map; take up in the Ongoing step (roadmap step 4) |
| ANALYSIS-002 | analysis-001 | roadmap step 4 | warning | no (current acceptance not affected) | verified | orchestrator | recorded in roadmap decision 8 ("Repository colors stay global") |
| ANALYSIS-003 | analysis-001 | 2.2 | suggestion | no | verified | orchestrator | rule recorded in roadmap decision 8 ("Partials"); header comments and `includePaths` deferred to the first component step (5.2) |
| ANALYSIS-020 | analysis-002 | 5.1 | warning | yes (breaks the frozen-behavior acceptance) | verified | DEV-004 | qa-003: the mutation test fails before and passes after; 414 unit tests, e2e 61/61 on a build containing the fix (dist 17:21 > source 17:20) | fix (a): keep the filter in a root signal, plus a regression test |
| ANALYSIS-021 | analysis-002 | 4.1 | warning | no (current behavior equivalent) | deferred | — | roadmap step 2 prerequisite: declared job table, owner scope segments, fail on a job without a scope |
| ANALYSIS-022 | analysis-002 | 4.1 | warning | no | deferred | — | step 2: `refresh`/`activate` intent methods; step 5: the remaining reach-ins |
| ANALYSIS-023 | analysis-002 | 3.3 | suggestion | no | deferred | — | step 2: extract `NewestLoads` |
| ANALYSIS-024 | analysis-002 | design 2 | suggestion | no | deferred | — | step 2: root `ViewState` (view, selectionEpoch) |
| ANALYSIS-025 | analysis-002 | 4.1 | suggestion | no | deferred | — | step 2: fail-fast attach/register; only root stores and the shell register. Duplicate of QA-021 |
| ANALYSIS-026 | analysis-002 | 5.1 | suggestion | no | deferred | — | roadmap rule: templates call injected stores for pure lookups |
| ANALYSIS-027 | analysis-002 | 6.2 | suggestion | no | assigned (part) | DEV-004 | delete `latestActivity` now; the inventory feeds 6.2; the shell aliases go to a roadmap open question |
| ANALYSIS-028 | analysis-002 | 3.2 | suggestion | no | deferred | — | move `day()` and last-refresh formatting with their first consumer (step 2 or 3) |
| ANALYSIS-029 | analysis-002 | 3.1, 3.3 | suggestion | no | deferred | — | step 4: read-only activity and scope, a `seed` intent, shared in-scope changes |
| QA-020 | qa-002 | 4.2 | suggestion | no | deferred | — | follow-up: a test that pins App's refresh registrations (names, domains, order); add it in roadmap step 2 when Daily registers its own refresh |
| QA-021 | qa-002 | 4.1 | suggestion | no | duplicate | — | canonical: ANALYSIS-025 |
| QA-022 | qa-002 | ledger | suggestion | no | verified | orchestrator | "Next" line updated 2026-11-14 |
| ANALYSIS-004 | analysis-001 | 2.2, 5.2 | suggestion | no | verified | orchestrator | design.md decision 4 plus the roadmap move and cascade-check rules |
