# QA-REV-010 capture checks

## Harness helper checks

Frozen review identity: `head=93eb3a6 baseline=93eb3a6 files=12 diff=e3b0c44298fc untracked=12/a135bc5d7da8`.

- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-readiness.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-cleanup.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-paths.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-shell-seed.test.mjs` — passed.
- `node openspec/changes/extract-dashboard-shell/evidence/capture-comparison.test.mjs` — passed.
- `node --check openspec/changes/extract-dashboard-shell/evidence/capture-shell.mjs` — passed.

The readiness regression covers a held required response, the 400ms idle window, exclusion of live negotiation, startup theme application without a readiness-dependent save, and persistence waiting for settled states.

## Diagnostic and full pair integrity

`edge-baseline-002` and `edge-final-001` are diagnostic subsets. Each has 12 cases and the same seed fingerprint `47A338512E7F81C33F0AFE0F7CE09BCACED15FDABF762442F72250F1E909A4CA`. The full pair uses seed `shell-ready-003`, fingerprint `EBDC3BEFBD1C315A54837571591E5858BF892531A4EBCB353AEBD34E4D4959D4`, pinned baseline hash `76F6C89D8213A66BC6EEE19E7D77B5D3A40174EE58EFF65FD6F710D3A419612F` and explicit final Release fixture hash `B3FF4C179591D27891C3E9697720B63AEEB48303C62BC31AB110C445152E588E`.

Independent checks over baseline-008 and final-005 found:

- both manifests declare a full matrix with 222 unique case IDs;
- all 444 screenshot files exist and match their manifest SHA-256, PNG signature and dimensions;
- zero missing expected API paths and zero API lifecycle failures;
- zero DOM readiness differences across all 222 paired cases;
- three computed-style groups, all in `modal-coexistence/dark/600`;
- ten small-difference images total 32 pixels, with DOM/computed styles equal;
- one modal image with 42,296 different pixels in bounds `(57,866)-(574,949)`.

Small pixel differences outside the modal case:

| Case | Changed pixels | Bounds (left,top)-(right,bottom) |
| --- | ---: | --- |
| `general-notice/dark/850` | 2 | `(402,339)-(402,367)` |
| `general-notice/light/1440` | 2 | `(779,354)-(779,382)` |
| `live-connecting/dark/1440` | 3 | `(279,278)-(279,435)` |
| `live-connecting/light/390` | 2 | `(94,577)-(94,612)` |
| `live-connecting/light/600` | 2 | `(94,558)-(94,593)` |
| `live-connecting/light/850` | 1 | `(106,541)-(106,541)` |
| `ongoing/dark/1440` | 3 | `(279,278)-(279,435)` |
| `ready-error/dark/1100` | 6 | `(228,276)-(244,526)` |
| `ready-error/dark/850` | 8 | `(98,271)-(106,653)` |
| `ready-error/light/600` | 3 | `(94,521)-(94,670)` |

These are narrow shell/sidebar separator or border pixels. The sampled Ongoing and ready-error screen pairs show no content/layout change; their computed styles and DOM snapshots are equal. The only reported computed-style changes are:

| Case / selector | Difference |
| --- | --- |
| `modal-coexistence/dark/600` `.app-shell` | height 5228.95px → 5152.16px |
| `modal-coexistence/dark/600` `.workspace` | height 5228.95px → 5152.16px |
| `modal-coexistence/dark/600` `.message` | present in baseline (56.7969px high), absent in final |

Raw compiled selector inventories are 509 baseline and 512 final. Removing generated Angular content/host scope attributes yields the same 503-selector set in each. The selector provenance/consumer-vector differences reflect component scoping; the normalized inventory has no additions or removals.

## QA-181 source trace

The frozen modal setup opens a real search result and uses browser Back to restore its reader URL, but it does not record/assert the result-line anchor or notice state. Reader anchor restoration calls `notify` if no rendered target covers the route anchor. `withFeedback.notify` stores that message until dismissed or cleared. Thus baseline-008's green unavailable-anchor notice remains visible in its modal screenshot; final-005 has no such notice. The readiness DOM projection omits the reader and notice state, so equal projected DOM does not establish equal modal presentation.

The fix should choose a valid result-line anchor and assert it resolves, or assert the same notice outcome for both subjects. Rerunning the ten modal cases on the same seed and pinned subjects is adequate supplemental coverage if no other capture behavior changes; keep the original full manifests and explicitly map the supplemental cases to the replaced modal coverage.
