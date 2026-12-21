# ANALYSIS-REV-004 correction evidence

- Baseline/HEAD: `93eb3a6d6e44a493a8fd29f29f77debb5ce0dd5d`.
- Scope: `dashboard/src`, `docs/architecture.md`, `docs/roadmaps/dashboard-modernization.md`.
- Before and after summary: `head=93eb3a6 baseline=93eb3a6 files=21 diff=0dfddab203aa untracked=3/9015a4612c88`; all reported hashes and the manifest matched.
- Tracked diff SHA-256: `0dfddab203aa52596dd3a344128098eb397b44c53b549ceef7cead85284ce79d`.
- New shell HTML SHA-256: `96d651f600965318c1e15f0c9ec3ee1f1d45f580c39b74797443ca3c11b67680`.
- New shell SCSS SHA-256: `29281b8f17a2306c5c526ef071d8bc0a0c21a133399aa461e8190acec2634e0b`.
- New shell TypeScript SHA-256: `03b500b1582bc2075c05bb34ea312241f32fabb49edf47bb1387203310994a3a`.
- Manifest is the scoped 20-file source target recorded in ANALYSIS-003 plus `dashboard/src/app.history.spec.ts`; no unexpected path appeared.

## Independent checks

`npm test --prefix dashboard -- --include src/app.history.spec.ts --include src/app.spec.ts --include src/app.reliability.spec.ts` passed: 92 tests in three files, exit zero. Raw output is ignored under `artifacts/shell-resume/analysis-004/focused-tests.log`.

The new History regression calls the real shell action and asserts one store focus update followed by one store load, in that order, with the selected date present in the store's evaluated From/Through bounds. Existing History pagination, root persistence and reliability cases in these three files also pass.

Current global compiled CSS includes `@media(max-width:850px){.sidebar-label{display:none}...}`. The base global typography remains intact and the shell component SCSS hash is unchanged from ANALYSIS-003. The global selector again reaches the unchanged reader `sidebar-label task-outline-label` consumer; above the media boundary it does not hide that label.

Searches in `components/dashboard-shell.ts` found no `trackChange`, `changeKey`, `loadHistory` method declaration or `loadOngoing` method declaration. The remaining focus action is `async focusHistoryDay(date: string) { this.store.focusHistoryDay(date); await this.store.loadHistory(); }`.

`git diff --check 93eb3a6 -- dashboard/src docs/architecture.md docs/roadmaps/dashboard-modernization.md` passed. The previous EOF-only whitespace diagnostics are absent.

No actual-application computed-style or screenshot probe was run by this analysis. QA-008 owns those runtime checks, and paired capture acceptance remains separate; neither is inferred from the passing source/unit checks.
