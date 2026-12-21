# QA-REV-009 evidence

## Harness helper checks

Commands run from the repository root:

- `node --check openspec/changes/extract-dashboard-shell/evidence/capture-shell-readiness.mjs` — passed.
- `node --check openspec/changes/extract-dashboard-shell/evidence/capture-shell.mjs` — passed.
- `node --check openspec/changes/extract-dashboard-shell/evidence/capture-comparison.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-readiness.test.mjs` — passed; a visible heading with a pending required request stays unready, a completed request must satisfy the 400 ms quiet window, and live negotiation is excluded.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-paths.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-cleanup.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-seed.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-comparison.test.mjs` — passed; format-5/full-matrix gate, readiness DOM changes, computed-style/selector deltas, RGBA pixel bounds, and dimension rejection are covered.

No full capture or browser suite was launched by this reviewer.

## Baseline-006 / final-004 diagnostic subset

Both format-5 manifests correctly identify `captureScope: diagnostic subset`, contain the same three selected cases, use the same seed fingerprint `C4724D64263DF39E2530D8DC0B0A412FF1F24F5F2CA1DB62CC905C5623282CA9`, and identify distinct pinned-baseline and explicit final Release DLL subjects. Screenshot hashes/signatures/dimensions validated for all six assets. Each case had all expected initial API paths observed, no failed requests, and identical response-status counts across subjects.

Independent comparison results:

| Case | DOM identity | Computed styles | Changed RGBA pixels |
| --- | --- | --- | ---: |
| `ongoing/dark/1440` | equal | equal | 3, at x=279 and y=278–435 |
| `daily/dark/1440` | equal | equal | 0 |
| `breakpoint/light/850` | equal | equal | 0 |

The three changed pixels are confined to the same thin vertical border strip; whole-frame inspection showed no geometry change. The computed-style evidence is equal. Compiled selector inventories have 441 versus 444 entries, but after stripping Angular's generated `_ngcontent`/`_nghost` scope attributes both normalize to the same 436-selector set. This sample supports an encapsulation rewrite with no selector loss; it is not the full matrix. The tool-generated summary is `artifacts/shell-resume/readiness-sample-comparison.json`.

## Parent-owned baseline-007 attempt

`evidence/baseline-007/capture-failure.txt` records the failure at `startup-loading/light/1440`; 30 screenshots exist and there is no manifest. The failure snapshot showed the ready Ongoing shell rather than the intended startup-loading state, with no page errors or failed requests. The server termination was recorded as `SIGTERM`; the log contains no cleanup error. Parent source review established that `setTheme` waits for a `/api/state` PUT before `assertState` checks the startup-loading state. This is a harness setup/ordering defect; it does not establish a product defect.

