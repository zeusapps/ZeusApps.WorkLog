# QA-010 output path probe

- `node --check` on both capture scripts: passed.
- Valid missing parents and fresh output leaves: passed; helper created empty screenshot and evidence leaves.
- Nonempty screenshot leaf: passed; helper refused it before creating evidence and preserved its sentinel.
- Invalid capture identifier: passed; helper refused `../escape`.
- Parent junctions: not performed independently. Node symlink creation returned EPERM, and PowerShell junction creation returned Access denied before the helper was invoked. An escalated retry was requested; the prior recorded path probe is available at [qa-009/path-probe-escalated.log](../qa-009/path-probe-escalated.log), but is not counted as this review's independent runtime evidence.

The probe used only synthetic directories under ignored `artifacts/qa-reader-path-probe-qa010/`. It did not launch WorkLog, a browser, or a server.
