# QA-REV-007 evidence

## Harness tests

Commands run from the repository root:

- `node --check openspec/changes/extract-dashboard-shell/evidence/capture-shell.mjs` — passed.
- `node --check openspec/changes/extract-dashboard-shell/evidence/capture-comparison.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-paths.test.mjs` — passed (temporary output roots cleaned).
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-cleanup.test.mjs` — passed (ordering, idempotency, bounded deadline, and disposable fixture removal).
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-seed.test.mjs` — passed (seed export/restore fingerprint equality and seed removal).
- `node openspec/changes/extract-dashboard-shell/evidence/capture-comparison.test.mjs` — passed (222-case pairing, selector and computed-style changes, RGBA pixel equality/differences/bounds, and dimension rejection).

## Canonical baseline-005

`verifyCaptureAssets` independently checked every file referenced by `evidence/baseline-005/manifest.json` against `screenshots/baseline-005`: regular PNG file, hash, signature, and declared dimensions. Result: 222 cases, 222 unique `(state, theme, width)` keys, 509 selector-union entries with 509 provenance keys, 45 computed-style selectors, and 25 computed-style properties. Fixture seed is `shell-paired-001`, fingerprint `F1A7D42F1EBF12DA503E1FB5889E4A1FAB53F14D5254D779CC6FB53C2AA8F502`, and the baseline subject hash matches the declared pinned DLL identity.

The 45 computed-style selectors agree across the frozen collector, matrix document, and canonical manifest; the assignment's earlier count of 46 was confirmed by the orchestrator as a copied-count typo.

## Failed final-002 capture

`evidence/final-002/capture-failure.txt` records a failure at `ready-error/light/850`: the common authorization wait timed out after 30 seconds looking for the visible `Ongoing board` heading. The log also records fixture removal exceeding the configured 7-second cleanup bound. The directory contains 119 PNGs and no manifest, so it is not valid final acceptance evidence. The failed run did not reach later required states, including modal coexistence, and no paired comparison can be produced from it.

After the failure record was reviewed, the orchestrator reported that DEV-012's isolated `ready-error/light/850` diagnostic passed on both the original baseline and corrected final subject using the same pristine seed, with the expected 503 and no page errors or failed requests. The diagnostic has not yet been written to a developer handoff, so this is developer-reported context; it does not explain the earlier full-run timeout or prove a product/setup defect.

## Identity

Before and after review, `scripts/review-identity.ps1` returned:

`head=93eb3a6 baseline=93eb3a6 files=10 diff=e3b0c44298fc untracked=10/19424044802e`

The ten frozen harness files retained the same hashes. No scoped mutation occurred.
