# Final validation execution

All commands below used the frozen implementation at baseline/HEAD `77b03f8`, with source and ownership documentation identity `files=33 diff=f0010af67fd9 untracked=9/4ffd4fa1730a`. The final Release DLL is `src/WorkLog/bin/Release/net10.0/worklog.dll`, SHA-256 `03E98A3331C28E66EFC49100427657D0722E1E2C6824884C89AA7286577B171C`.

## Executed checks

| Check | Result | Captured evidence |
| --- | --- | --- |
| Dashboard units | 541 passed, 43 files | `artifacts/reader-final-validation/dashboard-unit-003.log` |
| Production dashboard and Release solution build | Passed, zero warnings/errors | `artifacts/reader-final-validation/release-build-003.log` |
| .NET tests, Release with no build/restore | 500 passed, no skips | `artifacts/reader-final-validation/dotnet-test-001.log`; TRX under `artifacts/reader-final-validation/dotnet/` |
| Both unchanged Playwright suites | 61 passed | `artifacts/reader-final-validation/browser-001.log`, `browser-report-001.json` |
| Separate realtime-suite repeat after final source edits | 10 passed | `artifacts/reader-final-validation/realtime-repeat-001.log`, `realtime-report-001.json` |
| Actual-application reader/chooser/detail matrix | 120 captures, both themes, five widths, all 12 states | [Manifest](final-018/manifest.json), `../screenshots/final-018/`; execution log `artifacts/reader-final-validation/matrix-018.log` |
| Paired keyboard/interaction probe | All checks passed on baseline and final | [Final results](qa-019/reader-interaction-results-final-004.json), [baseline results](qa-019/reader-interaction-results-baseline-002.json) |

The build succeeded outside the execution sandbox after one sandboxed run ended without compiler diagnostics. The browser runs selected the existing `WORKLOG_BROWSER_CHANNEL=chrome` setting and reported Chrome `158.0.8127.89`. No dependency, browser, server contract, live installation, or personal configuration was changed. The existing browser suites and Playwright configuration are unchanged from the baseline.

The full browser run used `--global-timeout=600000`; the separate repeat selected `c06-realtime.spec.ts` with the same bound. The matrix harness has its existing 12-minute bound and used the final DLL path and measured digest explicitly. .NET execution was monitored with a ten-minute overall bound and completed in under one minute. Every server and data directory belonged to a disposable synthetic fixture; the real dashboard port and real journal were not used.

## Correction evidence

ANALYSIS161/162 regressions ran against the exact earlier detail implementation, verified SHA-256 `1EF57F89168A2A632B3B88AAFA91C3BA5301F5D474582290868D5CE425056751`. Corrected regression fixtures observed 11 failing behavior cases before the implementation correction, then all 27 focused cases passed afterward. See `detail-regressions-before-corrected.log` and `detail-regressions-after-corrected.log` in the same ignored validation directory. Earlier fixture/mock diagnostic attempts remain separate and are not the passing proof.

## Interaction and style comparison

The paired probe used the identical frozen script SHA-256 `75DBE0FE72EC91930C074225E637B0CF1D971517F54358906BA9A4B7F1D5D3BA`, snapshotted at `artifacts/reader-final-validation/reader-probe-qa019-75dbe.mjs`. It ran sequentially against the final DLL above and immutable baseline `artifacts/reader-baseline/app/worklog.dll`, expected digest `AE5883178311CC8C80786F81EBA6A2275A57D7EBB7FEA59523E8A1D9988C8EE4`, in the same Chrome version. Both runs passed IME/draft retention, bracket typing, normal Escape, visible Tab/Shift+Tab wrapping, and delete-confirmation cancellation. An actual background Ongoing ticket-card DOM handler established both overlays, then a browser Escape closed detail while retaining the reader.

Both runs recorded ten computed-style combinations, including reader/generated Markdown, shared ticket markup, focus/hover/disabled controls, and an explicitly synthetic changed-passage class. Genuine changed/removed application states are separately captured by the full matrix. QA-019 owns the computed-value comparison, visual differences, image hygiene and acceptance assessment; a recorded snapshot alone is not a claim of equivalent styles.

Earlier probe attempts exposed missing DOM waits and an incorrect coexistence setup; their separate outputs remain preserved. They were corrected in the validation probe without product changes. The final paired execution used the frozen snapshot for both subjects to avoid differing script versions.
