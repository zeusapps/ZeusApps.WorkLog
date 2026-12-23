# Analysis report: adopt-crew / recheck of Fix 2

## Review target

- Reviewer / role: Analysis 4 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.357, Agent SDK subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-23 21:50 UTC
- Change root / assignment: `openspec/changes/adopt-crew` / Analysis 4, a recheck
- Task and requirement references: tasks 3.1 and 3.3 in [tasks.md](../tasks.md); CMP-015, CMP-016 and CMP-018 in [comparison.md](comparison.md)
- Scope: the uncommitted edits of `.agents/profile.md` and `AGENTS.md`, plus regression in the rest of the two files
- Neighboring paths read: `.github/workflows/validate.yml`, `scripts/package.ps1`, `scripts/package-core.ps1` (by search), `scripts/package-update-fixtures.ps1`, `src/WorkLog/WorkLog.csproj` (by search), `tools/WorkLog.Smoke/Program.cs` (the arguments), `src/WorkLog/Mcp/JournalTools.cs` (tool names), `docs/roadmaps/dashboard-modernization.md` ("Shared decisions"), `.claude/settings.json`, and the `AGENTS.md` of Switchyard and Bell Tower
- Baseline commit: `734c9dc`
- Implementation identity (before): `head=f84eb2d baseline=734c9dc files=68 diff=948c833ba04e untracked=0/e3b0c44298fc`. It equals the expected line.
- Before/after identity: the after line is in the hand-back. This run writes only this report, which is not in the identity paths.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-003 to ANALYSIS-007. [analysis-002.md](analysis-002.md) closed ANALYSIS-001 and ANALYSIS-002.

Line numbers below are the lines at that identity.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Extent of Fix 2 | `git diff HEAD -- .agents/profile.md AGENTS.md` | Each edit belongs to one of the five findings | Passed |
| Text that must not change | A script compared the lines with `HEAD` | The item that binds the PM (L101) and the `Dashboard` item (L30) are equal. The profile is equal from "Safety" to its end. `AGENTS.md` L1-13, with the parity section, is equal | Passed |
| Packaged checks | The text against the scripts, the project file and `validate.yml` | See ANALYSIS-003 below | Passed by reading |
| Settings and structure | `crew.ps1 check` on the repository | `crew check: no problems.`, exit code 0 | Passed |
| Performance | Not applicable | The target is instruction text | None |

## Findings

**No findings.** No new ID was used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-003 | `.agents/profile.md` L79-83 | See "ANALYSIS-003" below | verified |
| ANALYSIS-004 | `.agents/profile.md` L42 | The new sentence limits items 1 and 8, and the rule of identical DOM in item 9, to a change that moves code in the split. The three match the roadmap: item 1 freezes the behavior, item 8 moves the tests, item 9 has the DOM rule. The structure rules still apply to each dashboard change | verified |
| ANALYSIS-005 | `.agents/profile.md` L14, L21, L31, L41 | Each repeated fact is there once. L41 keeps the list with the paths, and no part of the parity rule is lost. L14 points to the restore command in L11. L22 and L23 stay as they were, as the finding said | verified |
| ANALYSIS-006 | `AGENTS.md` L14, L16 | Both lines are equal to the lines in Switchyard. `.claude/settings.json` has `crew:PM`, as the text says | verified |
| ANALYSIS-007 | `.agents/profile.md` L34 | The three names are the three `McpServerTool` names in `JournalTools.cs` | verified |

### ANALYSIS-003

The text gives one answer for each kind of change:

| Change | Packaged checks that QA runs |
| --- | --- |
| Packaging, for example `scripts/package-core.ps1` | All four |
| The launcher, `Installation` or `Updates` | Package, smoke, mixed-version |
| How the dashboard files are built or embedded, for example the targets in `WorkLog.csproj` | Package, browser acceptance on the package |
| One style file, or other code in `dashboard/src` | None. `Validate` gives the evidence |
| The dashboard host, `Mcp`, or other code | None. `Validate` gives the evidence. L30 still asks for the normal browser tests when the host change affects the dashboard |
| A change of two kinds | The checks of both |
| Any change whose acceptance names a packaged check | That check too |

- The developer's two choices are correct. The smoke check takes the path of a packaged `worklog.exe`, so it needs the package first. Packaging can break each of the other three checks.
- The mixed-version script makes its own two packages, so it does not need the package step. The text does not say that it does.
- `Validate` runs all four checks, so the last sentence of the item is true for each check that QA leaves out.

## Assessment and limitations

- All five fixes hold, and no regression was found. Nothing in this recheck stops the merge.
- The texts of CMP-015 and CMP-018 now differ from the texts that the user accepted first. The user asked for these fixes at gate B, so the difference is approved.
- `Validate` runs only after a push. While the branch and `main` stay local, no run gives the evidence that L83 names. This change holds no product file, so it does not need that evidence.
- This is a check by reading. No build, test or run of WorkLog was made, as the brief says.
- Unexpected writes: none seen.
