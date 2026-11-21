# Resolved finding history

## ORCH-001: Light baseline screenshots were captured in dark theme

- Initial orchestrator inspection found default dark/light 600px screenshots both rendered dark; original light evidence was invalid.
- DEV-002 added actual-theme assertions after selection, reload and before every capture, and allowed the existing preference save to finish before reload.
- Generated 16 new baseline-v2 captures; original images remain explicitly invalid historical evidence.
- QA-002 independently replayed all 16 captures with execution escalation, visually confirmed both requested themes and widths, and recorded matching harness identities.
- Orchestrator marked ORCH-001 verified. QA-021 separately tracks unsettled shared-search captures; no product source change was involved.

## ANALYSIS-021 and duplicate QA-041: Search assertions lost during retargeting

- Analysis-002 and QA-003 independently identified missing success/clear outcomes and production App authorization-state assertions, required by task 3.1 and the roadmap's test-preservation rule.
- DEV-004 restored successful overlap and clear completion in the slice tests, and both superseded 401 authorization outcomes through the App reporting host; runtime files were unchanged.
- Developer focused 72 and full 469 tests passed; no runtime failure was claimed before the correction.
- Analysis-003 independently confirmed assertion equivalence and unchanged runtime coverage; QA-005 independently executed the restored cases and full dashboard suite.
- Both rechecks recorded matching corrected target identities. Orchestrator marked ANALYSIS-021 verified; QA-041 remains its documented duplicate with the same verification.

## QA-021: Shared-search capture preceded settled results

- QA-002 showed v2 shared-search captures had zero matches before debounce/response despite a known matching fixture document.
- DEV-005 registered response waiting before query entry, verified the known fixture match and awaited matching rendered count/rows; generated a new 16-image baseline-v3 matrix.
- One initial matrix attempt timed out at focused-day readiness at 600px; a fresh bounded retry passed, without a product-defect claim or source/assertion change.
- QA-004 independently executed all 16 captures and the response/known-match/rendered-row assertions, visually verified three search matches across both themes/widths, and recorded matching harness identities.
- Orchestrator marked QA-021 verified. Original and v2 images remain historical evidence; baseline-v3 is the valid comparison matrix.
