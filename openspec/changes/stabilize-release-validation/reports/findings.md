# Findings: stabilize-release-validation

Orchestrator-owned ledger.

## Current orchestrator

- Client: Claude Code (Opus 5.5). Session: this session. Since 2026-11-13T07:30Z. Previous owner: none.

## Current state (resume here)

- **Authorization:** apply requested by the user on 2026-11-13. Branch `change/stabilize-release-validation` off `main` at `afbef7e`. Harness, CI and docs, plus the History pagination fix in the dashboard.
- **Tier:** milestone (QA + code analysis). User decision 2026-11-13: fold the ORCH-001 product fix into this change (option 2).
- **Evidence for the change:** CI failures 41601418849 (diff.timeout unit test), 41606688850 and 41685683969 (`dashboard.spec.ts:1029` stale ticket rows), 43322406493 (packaged Daily teardown EPERM). Logs in the session scratchpad.
- **Soak baseline (task 1.1, done):** packaged 4/5 (fail ORCH-001), fixture 2/3 (fail ORCH-003). No stale-rows helper sites found.
- **Next:** DEV-001 (tasks 2.1–4.2, 3A, 3B) → QA `qa-001` + analysis `analysis-001` → orchestrator 3.3 check → checkpoint commit (needs the user's OK) → 5.1 push (needs the user's OK).

- **DEV-001 result (2026-11-13, partial):** 2.x, 3.x, 3A, 4.x done; target `files=10 diff=2fe7fd9f289a untracked=4/ad98dddce629`. Orchestrator re-ran the unit tests (384/384) and confirmed that the final fixture e2e log fails at `dashboard.spec.ts:1575` (ORCH-003 signature). User decisions 2026-11-13: ORCH-002 → CI-only fresh rerun of the packaged step (task 2.5); ORCH-003 → one more bounded round with instrumentation, at most 5 full runs (3B.3), then a known issue if not caught. DEV-002 assigned for both.
- **DEV-002 result (2026-11-13):** 2.5 done, with probes A, B and C passing. 3B.3: not caught in 5 runs, which were CPU-loaded by the developer's own burner processes (since removed; the orchestrator confirmed none remain and CPU is at 6%). Probable cause: `scroll-behavior: smooth` on `.document-scroll` lets a baseline refresh write 0 during the restore animation. Fixed with an instant restore, and the regression fails before and passes after. Final unloaded fixture run passed 61/61. Target `files=11 diff=ed2b7fbfe3b9 untracked=5/1043c1134786`. Open: `.gitignore` lacks `dashboard/playwright-report-first/` (ORCH-004).
- **Milestone review:** `qa-001` passed with QA-001..004 (all suggestions, deferred under the severity gate). The first analyzer attempt ended on a client auth error (HTTP 403) with no report written; `analysis-001` is retired, and `analysis-002` (ANALYSIS-030..059) was relaunched on the same target. `analysis-002` was saved by the orchestrator under the fallback rule, because the client refused the reviewer's write. Findings: ANALYSIS-030 and 032 (warnings) are gated and go to DEV-003; ANALYSIS-031, 033, 034, 035 and 036 are suggestions and are deferred. For ANALYSIS-035, DEV-001 had already assessed the c06 and Daily sites and found no stale-list site. Task 3.3 repeat runs (`soak-20261113-110631`): packaged 2/3 (packaged-2 failed at `c06-realtime.spec.ts:154`, ORCH-005), fixture 3/3. ORCH-001 (`:670`), ORCH-003 (`:1575`) and the Daily `:2140` did not recur.
- **Next:** DEV-003 fixes ANALYSIS-030, ANALYSIS-032 and ORCH-004, then a QA fix review `qa-002` (QA-030..049), then the checkpoint commit (needs the user's OK).
- **DEV-003 and `qa-002` (2026-11-13):** ANALYSIS-030, ANALYSIS-032 and ORCH-004 are verified, with no new findings. Target `files=12 diff=f60920d71d73 untracked=5/9bfd57db6fec`. The orchestrator rebuilt (dashboard at 11:29, Release at 11:36) and ran a final packaged and fixture full run (`soak-20261113-113634`): both 61/61. Task 3.3 evidence on the new code: packaged 3/4, fixture 4/4. The single failure is ORCH-005, which predates this change and is outside the changed code. 3.3 stays unchecked pending the user's decision, because its acceptance says "no test failing". Hygiene re-scan over the 32 committable files is clean (only pattern lists and two pre-existing number false positives).
- **User decisions (2026-11-13):** 3.3 accepted with ORCH-005 as a known issue (deferred). Commit locally only, with no push or PR yet, so 5.1 stays open until the user pushes or authorizes it.
- **Checkpoint commit:** `f291c88` (local only, on `change/stabilize-release-validation`).
- **User decision (2026-11-13):** merge into `main` locally and delete the change branch. Still no push, so 5.1 (CI confirmation) stays open until `main` is pushed.
- **Next:** 5.1: push the branch and open a PR to main, then confirm that Validate passes and shows its flaky summary.

## Reservations

- DEV-001: developer, tasks 2.1–4.2 including 3A and 3B (done, partial).
- DEV-002: developer, tasks 2.5 and 3B.3 (done).
- DEV-003: developer, fixes for ANALYSIS-030, ANALYSIS-032 and ORCH-004.
- `qa-002`: QA-030..049 (fix review).
- `qa-001`: findings QA-001..029. `analysis-001` (retired, never written). `analysis-002`: ANALYSIS-030..059.
- Next free: `qa-003`, `analysis-003`, QA-050+, ANALYSIS-060+, DEV-004+, ORCH-006+.

## Findings

| ID | Source | Task | Severity | Blocking | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORCH-001 | soak packaged-4 | 1.1 / work-dashboard live-update pagination | warning | yes: breaks live-update pagination requirement | verified | DEV-001 | 3 of 5 unit regressions fail on the old code; browser case passes after the fix (not run on the old code) |
| ORCH-002 | soak packaged-4 | 2.2 retry design | warning | yes: retry covers almost nothing | verified ([qa-001](qa-001.md) script probes) | DEV-002 | DEV-001: a rerun of the serial group fails (24 vs 3 cards); the group was opted out |
| ORCH-003 | soak fixture-2 | 3B / openspec-browser reading position on refresh | warning | yes: breaks existing requirement | verified at the unit level; deferred residual: if `:1575` recurs, record it as a known intermittent issue | DEV-002 | the baseline-race fix regression fails before and passes after; full fixture run still fails at `:1575` |

### ORCH-003: reading position lost after a live refresh (hypothesis)

- 2026-11-13, soak fixture run 2: `dashboard.spec.ts:1546`. After rail navigation back to `design.md`, `scrollTop` stayed at 0 for 15 s (the test saved 700). The trace shows a catalog/review refresh and a different-shaped document read (238 B vs 140 B) at 140.80 s, about 1.2 s after the return, plus a `PUT /api/state` at 140.67 s. Request bodies were not captured.
- Hypothesis only: a live refresh re-renders the document after the restore, or a position of 0 is saved before the restore. 3B.1 confirms or rejects it before any fix. Folded in under the user's 2026-11-13 decision to fix product causes in this change.

### ORCH-001: a History refresh discards loaded pages

- 2026-11-13, soak packaged run 4: `dashboard.spec.ts:670` expected 74 rows after "Load more" and got 50. The trace shows a page-2 timeline request (158 B, 57.748 s) followed 18 ms later by a page-1 request (131 B, 57.766 s), about 190 ms after the live connection opened.
- Cause (source): `app.ts:1443` `loadHistoryNow` uses one `historyEpoch` for both "Load more" and refreshes, so the later page-1 refresh discards page 2. A plain refresh also always reloads page 1 only, so pages a user has loaded collapse to 50 rows on any live update. This is source-observed; not reproduced in a browser.
- Breaks the work-dashboard requirement "Cross-process live dashboard updates" ("preserve complete snapshot and pagination semantics"). The fresh-result helper must NOT be applied at `:670`, because it would hide this defect.

### ORCH-002: serial mode makes a retry rerun the whole group

- `dashboard.spec.ts:362` sets `mode: "serial"`. In packaged run 4, one failure left 42 tests not run. With `retries: 1`, Playwright reruns the whole serial group, which takes about 2.5 minutes and repeats every test that writes to the shared fixture. Design decision 3 and task 2.2 must account for this.
| ORCH-004 | DEV-002 handoff | 2.5 | suggestion | yes: hygiene before commit | verified | DEV-003 | [qa-002](qa-002.md): `git check-ignore` covers `dashboard/playwright-report-first/` |
| QA-001..004 | [qa-001](qa-001.md) | 2.5, 3A | suggestion | no | deferred (follow-up: summary-script robustness, extra History edge tests) | — | qa-001 |
| ANALYSIS-030 | [analysis-002](analysis-002.md) | 2.5 / flaky reporting | warning | yes: breaks the spec | verified | DEV-003 | analysis-002 probe; duplicate overlap with QA-001 |
| ANALYSIS-032 | [analysis-002](analysis-002.md) | 3A.1 / truthful stale indication | warning | yes: breaks the spec | verified | DEV-003 | [qa-002](qa-002.md): the regression fails with the chained return restored |
| ANALYSIS-031,033..036 | [analysis-002](analysis-002.md) | various | suggestion | no | deferred (follow-up) | — | analysis-002 |
| ORCH-005 | soak-20261113-110631 packaged-2 | c06 announcer | suggestion | no | deferred: pre-existing, not in the changed code | — | `c06-realtime.spec.ts:154` |

### ORCH-005: the 'Live' announcement is cleared by a short reconnect blip (hypothesis)

- 2026-11-13, packaged-2: after Retry the indicator was live and no status bar was shown, but `live-announcer` stayed empty for 15 s. `app.ts:465-478`: the effect watches the raw `liveStatus`, including `reconnecting` blips that are hidden during the grace period. A second `live` after a `Live` announcement sets the text to empty. The changed code doesn't touch this logic (diff checked). Deferred.
