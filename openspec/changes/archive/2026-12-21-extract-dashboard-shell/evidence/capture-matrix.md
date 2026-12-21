# Shell capture matrix and paired comparison

## Accepted coverage and provenance

Design decision 6 defines 21 shell states at five viewport widths (1440, 1100, 850, 600 and 390px) in both themes, plus 12 sidebar-transition checks at 1201/1200/1199 and 851/850/849px in both themes: 222 case identities.

Accepted coverage combines two framework-dependent Release DLL fixture pairs. The 212 non-modal pairs are carried forward from [baseline-008](../evidence/baseline-008/manifest.json), [final-005](../evidence/final-005/manifest.json) and [comparison-comparison-002](../evidence/comparison-comparison-002/comparison.json). That pair uses pinned baseline DLL `artifacts/shell-baseline/app/worklog.dll` (SHA-256 `76F6C89D8213A66BC6EEE19E7D77B5D3A40174EE58EFF65FD6F710D3A419612F`) and final DLL `artifacts/shell-final-002/app/worklog.dll` (SHA-256 `B3FF4C179591D27891C3E9697720B63AEEB48303C62BC31AB110C445152E588E`), with fixture seed `shell-ready-003`, fingerprint `EBDC3BEFBD1C315A54837571591E5858BF892531A4EBCB353AEBD34E4D4959D4`.

The original modal cases in that full pair are historical and are not counted as accepted. Their ten case identities are covered by the corrected supplement [modal-baseline-001](../evidence/modal-baseline-001/manifest.json) and [modal-final-001](../evidence/modal-final-001/manifest.json), using the same pinned DLL subjects and a separate shared seed `shell-modal-001`, fingerprint `3233990B274A377880A37B0014BFFE9D140864EE7BCB112C112C8AEABF897D2E`. The supplement covers both themes at all five widths. The combined evidence covers the 212 accepted non-modal cases and ten corrected modal cases; it is not a new 222-case capture run.

QA-010 verified the full pair and QA-011 independently verified the corrected modal supplement and the combined coverage. The 212 non-modal pairs have no DOM-readiness or computed-style differences. Ten images contain 32 changed pixels in total on thin shell separator/border strips; representative images were visually inspected. The selector inventories normalize to the same 503-selector set after removing generated Angular scope attributes. All ten corrected modal image pairs are pixel-identical and have matching DOM snapshots and computed styles. The prior 42,296-pixel modal notice difference came from an unasserted invalid anchor in the capture setup; the corrected capture uses a valid selected line and verifies its rendered target and route after Back. See [QA-010](../reports/qa-010.md) and [QA-011](../reports/qa-011.md) for review evidence.

## Matrix setup and assertions

| Required state | Capture setup and assertion |
| --- | --- |
| Ongoing, Daily, History, Archive | Select each view through the real navigation controls and assert its landmark or content before capture. |
| Repository menu | Open the repository filter and assert `.filter-menu` is visible and expanded. |
| Search result, empty, limited, unavailable | Use controlled synthetic `/api/search` responses and assert the matching result, empty state, limit message or source notice. |
| Startup loading, error, unauthorized | Hold the startup catalog response until the loading surface is asserted and captured. Error and unauthorized use controlled bootstrap/info responses. Apply the requested theme without waiting for readiness-dependent preference persistence; settled states still wait for API completion and theme persistence. |
| General notice | Fail a synthetic document read through the real search-result interaction and assert the reader-load alert. |
| Preference notice | Fail a real `/api/state` PUT, change the Daily copy-format control and assert the save warning. |
| Ready-state error | Fail the startup timeline request and assert its alert after the dashboard becomes ready. |
| Connecting, reconnecting, paused | Hold the real SignalR negotiate request, close the forwarded WebSocket before refusing reconnect, or refuse negotiation; assert the matching status surface. |
| General copy toast/fallback | Click a real Ongoing ticket-copy control. Stub the Clipboard API to resolve or reject and assert the corresponding shell surface. This exercises the synthetic API path, not native browser clipboard permissions; see deferred follow-up QA-063. |
| Modal coexistence | Start in History, open the real search result for seeded “elapsed spans” prose, derive its line from the result, and assert the route anchor resolves to the focused Markdown block without an unavailable notice. Close the reader through its UI, clear search, open a real History detail row and use Back. Assert both dialogs remain open and the selected source/change/document/variant/anchor and positioned reader line are restored. |

The harness records screenshots with dimensions and SHA-256, API completion/status data, DOM readiness snapshots, per-case computed styles for 45 selectors and 25 properties, and a compiled selector inventory with per-case provenance. Transition checks assert the expected sidebar widths. Browser time is fixed for date display while timers continue for reconnect and paused states. Capture IDs are single-use.

The diagnostic pair [edge-baseline-002](../evidence/edge-baseline-002/manifest.json) / [edge-final-001](../evidence/edge-final-001/manifest.json) also verifies both themes for loading, startup error and unauthorized states, plus ready-error, live states, Ongoing and Daily. The shared seed fingerprint is `47A338512E7F81C33F0AFE0F7CE09BCACED15FDABF762442F72250F1E909A4CA`; the catalog remains pending through loading capture, and both manifests show matching DOM/styles with no API failures. This subset supplements startup/theme handling evidence and is not counted as part of the 222 visual case identities.

## Fixture and comparison limits

All accepted captures are framework-dependent Release DLL fixtures using synthetic data, not packaged or live-client observations. The baseline uses the immutable DLL hash above; a final capture requires `--subject final`, an `artifacts/` DLL path and its expected SHA-256. The full-pair and modal-supplement seeds differ, as recorded above. The full pair retains historical manifests and screenshots unchanged; the modal supplement replaces only those ten identities for accepted coverage.

The existing browser suites were run unchanged against the final Release fixture and passed as recorded by [QA-008](../reports/qa-008.md). They were not rerun by QA-010 or QA-011 because the product source target did not change. Native clipboard permission behavior, packaged execution, and live-client behavior are not established by this matrix.
