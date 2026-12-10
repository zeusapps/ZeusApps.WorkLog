# QA-008 runtime evidence

## Fixture identity

- Classification: framework-dependent Release DLL fixture with synthetic isolated repository/data. This is not a packaged executable.
- Corrected subject: `artifacts/shell-final-002/app/worklog.dll`, SHA-256 `B3FF4C179591D27891C3E9697720B63AEEB48303C62BC31AB110C445152E588E`.
- Baseline subject: `artifacts/shell-baseline/app/worklog.dll`, SHA-256 `76F6C89D8213A66BC6EEE19E7D77B5D3A40174EE58EFF65FD6F710D3A419612F`.
- The unchanged dashboard browser suite ran on isolated port 47965; the standalone realtime suite ran on isolated port 47968. The focused responsive probe used isolated ports 47972 and 47973.

## Automated checks

| Check | Result | Classification |
| --- | --- | --- |
| `npm test --prefix dashboard` | Passed: 44 files, 555 tests. | Unit |
| `npm run test:e2e --prefix dashboard` with `WORKLOG_DASHBOARD_EXECUTABLE` set to the corrected subject DLL | Passed: 61/61 in 5.1 minutes. | Framework-dependent Release fixture |
| `npx.cmd playwright test e2e/c06-realtime.spec.ts` with `WORKLOG_DASHBOARD_EXECUTABLE` set to the corrected subject DLL | Passed: 10/10 in 59.2 seconds. | Framework-dependent Release fixture |
| `dotnet build -c Release --no-restore` | Parent-owned final check passed with 0 warnings and 0 errors. | Release build |
| `dotnet test -c Release --no-build --no-restore` | Parent-owned final check passed: 500 tests. | .NET tests |

## Focused browser observations

The paired computed-style result is in [runtime-probe.json](runtime-probe.json). It records both baseline and corrected subjects, both themes, and widths 851, 850 and 390. In both subjects, the reader `TASK REFERENCES` label was `display:block`, `visibility:visible`, height 12px at 851px, and `display:none`, height 0px at 850px and 390px. This independently confirms the corrected global responsive rule preserves baseline behavior for ANALYSIS-041.

The same file records six final-subject manual-copy observations with clipboard writes synthetically denied: the general single-line fallback selected its full five-character ticket ID; the fallback remained visible while the reader stayed open, with computed fallback `z-index:100` above the reader's `.reader { z-index:50 }` source rule; dismissing it hid the fallback while retaining the reader; the reader-specific fallback remained distinct and selected its full value; the multiline fallback selected all 205 characters; and dismissal hid the multiline fallback. The probe computed the fallback z-index and reviewed the reader rule; it did not independently sample the reader's computed z-index.

## Cleanup and limits

The focused probe used only synthetic fixture repositories/data and removed the fixture directories and server processes it created. Previously failed QA-only attempts left four named fixture directories under ignored `artifacts/shell-resume/qa-008`; those exact directories were verified beneath the QA output root and removed. No listening probe remained on the QA ports after cleanup. The broader paired visual/computed-style matrix and its capture-readiness checks remain pending the next QA round; this report does not count them as passed.
