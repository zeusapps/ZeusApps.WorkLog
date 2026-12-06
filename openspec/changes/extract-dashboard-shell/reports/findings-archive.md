# Closed and deferred finding history

## ANALYSIS-001: Late saved-History restore publication

- 2026-12-06 analysis001 reproduced actual coordinator/History source under synthetic DI/HTTP: saved-zone validation wrote timezone/history after disposal; task2.6/design2 acceptance was incomplete.
- DEV005 added actual-store before-fail/after-pass regression and a restore epoch/session guard before publication, preserving saved-zone and configured fallback order.
- QA003 and analysis002 independently verify on7e3fa53dd147 /2/afea60c4084f; current553full and90focused units pass with explicit unaffected coverage mapping. Orchestrator marks verified; no scope deferral.

## QA-021: Startup regressions through temporary App wrappers

- 2026-12-06 QA002 found startup/token/retry tests still using App forwarding; task2.7/design6 require the actual coordinator owner.
- DEV005 retargeted startup calls, added standalone typed-browser-adapter owner tests without App, and removed private App.start; one rendered lifecycle assertion remains.
- QA003 independently verifies on7e3fa53dd147 /2/afea60c4084f. Orchestrator marks verified; no scope deferral.

## QA-063: Clipboard matrix overstates permission coverage

- 2026-12-06 QA004 suggestion: matrix describes browser permission grants/denials, while implementation overrides clipboard API success/failure.
- Nonblocking: design requires actual shell copy toast/fallback states, not native permission coverage. Actual harness classification is synthetic clipboard API behavior, not a permission probe.
- Deferred per severity gate, with no fix/recheck assigned. Reconsider during a user-requested capture documentation change or permission-specific coverage extension; no required acceptance waived.
