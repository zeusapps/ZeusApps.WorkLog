# QA-011 redirected output parent probe

Executed the path helper against disposable roots under ignored `artifacts/qa-reader-path-probe-qa011/` outside the sandbox.

- `screenshots` junction to a sibling sentinel: rejected before the helper created `evidence`; sentinel remained empty.
- `evidence` junction to a sibling sentinel: rejected before the helper created `screenshots`; sentinel remained empty.

Both checks passed. The probe did not start WorkLog, a browser, or a server.
