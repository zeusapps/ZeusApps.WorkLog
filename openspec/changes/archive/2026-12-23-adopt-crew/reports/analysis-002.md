# Analysis report: adopt-crew / recheck of fix round 1

## Review target

- Reviewer / role: Analysis 3 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, Agent SDK subagent, auto mode / `claude-opus-5-6`. The client version is not shown to the subagent; the ledger records 2.1.357.
- Date: 2026-12-23 21:45 UTC
- Change root / assignment: `openspec/changes/adopt-crew` / Analysis 3, a recheck
- Task and requirement references: task 3.1 in [tasks.md](../tasks.md); CMP-005, CMP-006 and CMP-017 in [comparison.md](comparison.md)
- Scope: `.agents/profile.md`, the item that binds the PM (L97) and the `Dashboard` item (L30), plus regression in the rest of the profile
- Neighboring paths read: `before-crew/.agents/roles/`, the skill `install-dev-build`, `src/WorkLog/Dashboard` (file names), the ledger. In Crew: `roles/developer.md`, `roles/workflow.md`, `roles/pm.md`, `roles/qa.md`
- Baseline commit: `734c9dc`
- Implementation identity (before): `head=a09f5af baseline=734c9dc files=68 diff=013079675b71 untracked=11/46e02594b647`. It equals the expected line.
- Before/after identity: the after line is in the hand-back. This run writes only this report, which is not in the identity paths.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-001, ANALYSIS-002. ANALYSIS-003 to ANALYSIS-007 are deferred and were not rechecked.

Line numbers below are the lines at that identity.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Only the profile changed | Identity, and the file times of the untracked files | The `diff` hash equals the one of Analysis 2, so no tracked file changed. Of the 11 untracked files, only `.agents/profile.md` is newer than Analysis 2 | Passed |
| Accepted text is still there | A script looked for each quoted item of the comparison in the profile | 14 of 15 are there word for word. The other one is the item of CMP-005 that this fix replaces | Passed |
| Old safety facts are still there | The same script, for lines 1 to 55 of the old `project-facts.md` | Each safety line is there word for word. The lines that differ are in the headings, the commands, the architecture reference and the parity section, which the fix did not touch | Passed |
| Settings and structure | `crew.ps1 check` on the repository | `crew check: no problems.`, exit code 0 | Passed |
| Performance | Not applicable | The target is instruction text | None |

## Findings

**No findings.** No new ID was used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `.agents/profile.md` L97 | See "ANALYSIS-001" below | verified |
| ANALYSIS-002 | `.agents/profile.md` L30 | See "ANALYSIS-002" below | verified |

### ANALYSIS-001

- L97 no longer binds the PM to the whole list. It names the limits that do: the data directory, port 47831, the running processes, `init`, `update` and the installer, client configuration and the WorkLog-owned blocks, and runs with live agents. These are the limits of the live installation that CMP-005 wanted.
- The push and the tag: L97 says that this item is for specialists, and that the PM follows Crew's rules and the user's approval. This agrees with `roles/workflow.md` L160, gate B in `roles/pm.md` L32, and the setting `flow` `merge`.
- Review comments: the PM can now resolve one with the user's approval. This agrees with L49.
- The OpenSpec selection (L95) is not in the list of L97, so it does not bind the PM.
- The rule for a dev build is unchanged.
- The limits for specialists (L85 to L96) are unchanged.

### ANALYSIS-002

- **Does the text lead the developer to the browser tests?** Yes. Crew's developer runs every test under "Interface tests" when a changed path includes an interface that "Layout" names (`roles/developer.md` L26). L30 now names the host as part of the interface for a change that affects what the dashboard shows or does. The second sentence of L30 also asks for the browser tests directly. QA reads the same section.
- **Is the developer's wording better than the proposal?** Yes. The words "part of the interface" match the condition in Crew's developer role. The proposal said only that the host serves the interface.
- **Does it ask for too much?** No. The condition is in the text: a host change with no effect on the dashboard is not an interface change, and needs only the build and the relevant .NET tests. This is the same limit as in the old rule.
- **Extra cost:** for a host change that does affect the dashboard, the developer also runs `npm test --prefix dashboard`, which the old rule asked for only when `dashboard/` changed. This is a small extra run. Its time was not measured. It does not need a fix.

## Assessment and limitations

- Both fixes hold, and no regression was found. Nothing in this recheck stops gate B.
- The new text of L97 differs from the text that the user accepted in CMP-005. The ledger already says that the PM shows it to the user at gate B.
- L30 covers `src/WorkLog/Dashboard` only. A change in another folder, for example `Persistence`, that alters what the dashboard shows gets the browser tests only when the assignment asks for them. The fix has the same reach as the proposal in ANALYSIS-002.
- This is a check of the text by reading. No developer run was observed with it. No build, test or run of WorkLog was made, as the brief says.
- Unexpected writes: none seen.
