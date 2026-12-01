# QA-013 baseline audit

- Baseline-013 manifest: 120 unique entries covering each of 12 required states, both themes, and widths 1440, 1100, 850, 600, and 390.
- All manifest SHA-256 values match the corresponding PNG files. All PNG signatures are valid; pixel dimensions are nonzero and bounded by viewport width and 960px height (120 images, 250–1170px wide, 70–960px high).
- Manifest subject and digest match the preserved baseline executable. The on-disk executable still matches the recorded SHA-256.
- The run left a manifest and 120 screenshots, with no failure or cleanup-failure record.
- Visually inspected a contact sheet of all 187 screenshots from baseline-008 through baseline-013, then per-state sheets covering every baseline-013 theme/width combination. Full-size spot checks covered chooser, copy fallback URLs, changed/removed passages, incomplete comparison, detail paging, source reference, and the 850px navigation selector.
- The six attempts use synthetic fixture content. The chooser and copy fallback show redacted local source/host labels; no authorization token or personal content was visible.
- Current capture script SHA differs from the baseline-run SHA because the later invocation-argument change was added after the 120-image run. This round checked syntax and invalid-argument preflight paths only; it did not rerun the matrix with the current argument extension.
