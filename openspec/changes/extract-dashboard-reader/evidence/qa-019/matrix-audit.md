# QA-019 matrix comparison

## Coverage and integrity

- Baseline `baseline-013` and final `final-018` each contain 120 manifest entries: 12 states × 2 themes × 5 widths (1440, 1100, 850, 600, 390), all 120 combination keys matched.
- All 240 screenshot files exist and their SHA-256 values match their respective manifests. Every PNG has a valid dimension header, and no captured image exceeds its viewport bounds. These are target-element crops, so dimensions vary with the selected surface: 250–1170 px wide and 70–960 px high.
- The final manifest pins `src/WorkLog/bin/Release/net10.0/worklog.dll` to SHA-256 `03E98A3331C28E66EFC49100427657D0722E1E2C6824884C89AA7286577B171C`. The baseline manifest pins the preserved `artifacts/reader-baseline/app/worklog.dll` to `AE5883178311CC8C80786F81EBA6A2275A57D7EBB7FEA59523E8A1D9988C8EE4`.
- Baseline capture used the harness default Edge channel. The Edge version was not recorded in the immutable baseline. Final capture used Chrome 158.0.8127.89. This cross-version, cross-browser comparison is visual evidence, not a pixel-identical comparison.

## Difference review

There are 52 exact-hash differences among the 120 paired screenshots. They are concentrated in `detail-paging` (10/10), `copy-fallback` (9/10), and `chooser` (8/10); smaller counts occur in active/changed passage states, while navigation is pixel-identical in all 10 theme/width pairs. All manifest hashes are valid; no screenshot was missing or outside its viewport.

The detail-paging pairs show different synthetic continuation ordering and displayed fixture timestamps. Copy-fallback URLs include independently generated synthetic source IDs. Chooser pairs show the same choices and layout in visual inspection; any remaining exact-hash differences are small rasterization/reflow differences between the recorded Edge and Chrome versions. Other reviewed states show the same content roles, theme colors, reading hierarchy, change/review treatments, responsive controls, and overlay framing. Small-font wrapping and antialiasing vary at responsive breakpoints; no clipped action, missing generated Markdown/review treatment, or overlay collision was seen in the matrix review.

The captured reader review summary can be present or absent in otherwise similar captures because the harness takes the screenshot after waiting for the document heading and passage, not for the independently loaded review summary. That timing variation is fixture readiness, not a stable layout difference. The `changed-removed` captures retain the expected changed and removed passage treatments in both targets.

## Same-browser computed cascade and keyboard probe

The paired actual-application probes ran against the immutable final Release DLL and preserved baseline DLL using Chrome 158.0.8127.89, the same isolated fixture path and port, and distinct evidence IDs. All focused interaction assertions passed on both: composing Escape preserves the draft/reader, brackets remain editable in the textarea, ordinary Escape keeps the draft, Tab and Shift+Tab wrap, delete-confirm Escape retains the comment, and a real Ongoing ticket-card handler opens detail above the still-open reader; the next Escape closes detail while leaving the reader open. The paired evidence is [final](reader-interaction-results-final-004.json) and [baseline](reader-interaction-results-baseline-002.json).

Both probes recorded computed styles for 10 theme/width combinations. Reader, rendered Markdown, review note and inbox entry, focused and hovered actions, disabled save, ticket-list, and the changed-passage marker were present. The relevant global generated-content and shared-review/ticket selector sequence was identical in the two builds after removing only Angular's generated `_ngcontent` attributes from component-template selectors. Component-owned selectors gained those expected encapsulation attributes. The test briefly added the changed-passage class to sample its rule; because the existing Markdown passage has a 100 ms background transition and the probe did not disable transitions, the immediate sampled alpha is time-dependent and is not treated as a stable color comparison. Stable changed/removed visuals were reviewed in the matrix above.

The 12 comparison sheets provide a compact visual review of all state/theme/width pairs:

| State | Comparison |
| --- | --- |
| Active | [active](../../screenshots/qa-019-active.png) |
| Archived | [archived](../../screenshots/qa-019-archived.png) |
| Changed and removed passages | [changed-removed](../../screenshots/qa-019-changed-removed.png) |
| Source chooser | [chooser](../../screenshots/qa-019-chooser.png) |
| Copy fallback | [copy-fallback](../../screenshots/qa-019-copy-fallback.png) |
| Detail paging | [detail-paging](../../screenshots/qa-019-detail-paging.png) |
| Incomplete comparison | [incomplete-comparison](../../screenshots/qa-019-incomplete-comparison.png) |
| Navigation | [navigation](../../screenshots/qa-019-navigation.png) |
| Rendered Markdown | [rendered](../../screenshots/qa-019-rendered.png) |
| Reviews | [reviews](../../screenshots/qa-019-reviews.png) |
| Source view | [source](../../screenshots/qa-019-source.png) |
| Source reference | [source-reference](../../screenshots/qa-019-source-reference.png) |

The contact sheets were generated by `build-matrix-sheets.ps1`. No original baseline or final capture was modified.
