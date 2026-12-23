# Comparison: WorkLog's local workflow and Crew

Task 2.1 of `adopt-crew`. The code analyzer wrote this report. The PM shows it to the user, and the user decides each row and each setting (task 2.2).

## Review target

- Reviewer / role: code analyzer (comparison run `Analysis 1`, not a findings report)
- Client / model: Claude Code, Agent SDK subagent, auto mode / `claude-opus-5-6`. The client version is not shown to the subagent; the ledger records 2.1.357.
- Date: 2026-12-23
- Change root: `openspec/changes/adopt-crew`; brief `brief.md`; design decisions 2, 3 and 4 and the Context table; task 2.1
- Local side: WorkLog's working tree. The compared files equal commit `734c9dc`. Line numbers below are the lines of those files.
- Crew side: Crew's repository at `main` (`921d4de`). Line numbers below are the lines at that commit. Paths are relative to Crew's repository.
- Models: the archived comparisons of Switchyard and Bell Tower. The proposals for Crew that they made and that Crew has since taken count as "In Crew" here.
- Method: reading only. No build, test or run of WorkLog. `CLAUDE.local.md` exists and was not read.
- Identity: see the last section

## Summary

28 rows: **In Crew 5 · WorkLog rule 16 · Proposal for Crew 2 · Drop 5.**

These rows need the most thought. The last section says why.

1. **CMP-011:** WorkLog's CI does not run on a pushed change branch. Crew's merge flow waits for that run.
2. **CMP-021:** WorkLog has no "Scope of robustness" text. Crew's reviewers rate every finding by it. The text in this report is a draft, not a move.
3. **CMP-010 and the setting `review`:** who reviews, and when. The planned change `open-dashboard-in-app-window` has its own review plan.
4. **CMP-017:** who runs the browser suite.
5. **CMP-003:** the steady-state checks of the analyzer. Crew has none, so they need an add-on.
6. **CMP-014 and CMP-019:** the place of the follow-up list, and the screenshots.

## Comparison

Local paths are relative to WorkLog's root. Crew paths are relative to Crew's repository. In the rows, "workflow" is `.agents/workflows/openspec-delegation.md`, "facts" is `.agents/roles/project-facts.md` and "spec" is `openspec/specs/repository-agent-workflow/spec.md`.

| ID | Local text | Crew's text | Category | Proposal, reason or replacement |
| --- | --- | --- | --- | --- |
| CMP-001 | `AGENTS.md` L18: the main agent is the orchestrator and reads the workflow before repository work. `docs/agent-workflow.md` L17: the user starts apply and archive. No PM role and no output style | `docs/how-to.md` L26-33: `"outputStyle": "crew:PM"` in `.claude/settings.json`; in Codex, a line in `AGENTS.md`. `roles/pm.md` L18-41: the loop, gate A and gate B | In Crew | Design decision 4 applies it: a new `.claude/settings.json`, and the Codex line. Daily flow: the session is the PM from its first message. "Continue" runs to the next gate. The PM stops for the plan (gate A), and for push and merge (gate B). Planning still never starts a build. |
| CMP-002 | `AGENTS.md` L12-14, "Required checks are authorized": run the required builds and tests without asking; pass this on; report a blocked check; never bypass an approval | `roles/workflow.md` L9 and `roles/contract.md` L12: the same rule, for the PM and for every specialist | In Crew | Remove the section from `AGENTS.md`. Crew adds one exception: a check that opens a window needs the user's answer first (`roles/workflow.md` L43-50). Live-agent runs keep their own limit in "Safety" (CMP-005, CMP-024). |
| CMP-003 | **Required row.** Spec L50-63, "Reviews probe time, growth, steady-state cost, and residue". QA part: `qa.md` L38-55. Analyzer part: `code-analyzer.md` L27-35 and `.agents/templates/analysis-report.md` L25-35, a table of five questions that every report answers | QA part: `roles/qa.md` L33-46 and `templates/qa-report.md` L26-37 hold every check. Analyzer part: none. `templates/analysis-report.md` has no steady-state table | WorkLog rule | The QA part needs only the residue patterns (CMP-020). The analyzer part becomes the project add-on `.agents/addons/steady-state/addon.md`, readers `code-analyzer`. The text is under "Add-on text" below the table. Reason for an add-on: one role reads it, and it is long. The dashboard host, the live hub and the MCP servers run all day, so the checks fit this product. Other option: propose it to Crew as a shared add-on later, because the other two products also have a process that runs all day. |
| CMP-004 | `developer.md` L25: when you persist state or add polling, include a test for a later day and for repeated use | `roles/developer.md` L26: "meaningful regression coverage where behavior requires it". No rule about time or repeated use | WorkLog rule | Profile "Tests", in "Test rules": "- A change that saves state or adds polling has a test for a later day and a test for repeated use. Use an injected clock." It is the developer's half of CMP-003. Without it, QA finds these defects one round later. |
| CMP-005 | **Required row.** Spec L65-74, "WorkLog live-instance safety". Facts L44-52: the data directory, port 47831, running processes, `init` and `update`, client configuration, review comments, live agents, probes, checks that need the live installation. Workflow L11: the PM installs no build | `roles/contract.md` L7, L22-24 and `roles/workflow.md` L13 hold only general limits. `templates/profile.md` L95-105 asks for the project's own | WorkLog rule | Profile "Safety": facts L44-52 with no change of meaning, one item for each line. They cover every sentence of the requirement. Add one item: "- These limits bind the PM too. A dev build goes into the user's installation only through the skill `install-dev-build`, and only when the user approves that operation." |
| CMP-006 | **Required row.** Spec L98-103, "Archive requires resolved review comments". Workflow L90-96. `docs/agent-workflow.md` L58 | `roles/pm.md` L33-35: archive with the OpenSpec skill after the merge. No check for review comments | WorkLog rule | Profile "Product rules", because only the PM archives: "- Before the PM archives a change, it searches the change's Markdown files for lines that start with `<!-- REVIEW`, outside code fences. When it finds one, it gives the user each file and line, and asks: resolve them first, or archive them as they are. It records the answer in the ledger's User decisions. With no answer, it does not archive." |
| CMP-007 | **Required row.** `scripts/review-identity.ps1` (178 lines); facts L21; workflow L22, L38-42 | `roles/contract.md` L38-43: the kit's `review-identity.ps1` | Drop | Remove the local script and use the kit's. The two scripts are the same file in Git (blob `88c63de` in both repositories). Only the working copy differs: WorkLog's has CRLF line ends. The copy in Crew's plugin has one more line, its "Generated by" mark. So the Context table of the design ("differs from Crew's") is true only for line ends. No test, CI step or other script in WorkLog uses it. The output is the same. |
| CMP-008 | **Required row.** Models. `.claude/agents/developer.md` L4 and `qa.md` L4: `sonnet`. `code-analyzer.md` L4-5: `opus`, effort `high`. `.codex/agents/developer.toml` L4 and `qa.toml` L4: `gpt-6-luna`. `code-analyzer.toml` L4-5: `gpt-6.1-sol`, `high` | Front matter of `roles/developer.md` L4-6, `roles/qa.md` L4-6, `roles/code-analyzer.md` L4-8: the same models and the same effort, in both clients | In Crew | No model changes. New: turn limits in Claude Code (developer 150, QA and analyzer 100). The note in the `.toml` files that the Codex values are not tried is out of date: the ledgers of the last two archived changes record Codex runs with these models. |
| CMP-009 | Workflow L80: the orchestrator may pass another model for one run and record the reason; it may run the analyzer on a cheaper model for a docs-only target. `docs/agent-workflow.md` L37; spec L106 | `roles/workflow.md` L76: an override is never the PM's own judgment. With `ask` (the default), the PM asks the user before the run | Drop | `models` with `overrides` replaces it. The cheaper analyzer run for a docs-only group is not needed: under Crew such a group gets one light QA review and no analysis (`roles/workflow.md` L64). Daily flow: the PM asks before it uses another model. |
| CMP-010 | Workflow L31-34, the review tiers: Milestone (both roles), Fix (one reviewer), Harness or docs (one light QA review). `AGENTS.md` L18. Spec L40 is older and says both roles for every change, also a small one | `roles/workflow.md` L60-68: `groups` and `final`, both `qa` and `code-analyzer` by default; one light QA review for a group with no product code. L138, L142: the role that reported a finding rechecks it, and reads only the finding, the diff and the evidence | In Crew | Crew's defaults equal the tiers. The setting `review` can make it cheaper; see "Proposed settings". Note: task 3.5 of `open-dashboard-in-app-window` asks for a review of its groups 2 and 3 by both roles. That task stays valid under every value of the setting, until the PM changes it in that change with the user's approval. |
| CMP-011 | Workflow L100-106: push needs the user's approval. No word about CI before a merge. `.github/workflows/validate.yml` L2-6: `Validate` runs on a pull request and on a push to `main` only | `roles/workflow.md` L160: with `flow` `merge`, the PM pushes the change branch, waits for the `ciCheck` run on that commit, and merges only after it passes | WorkLog rule | A pushed change branch starts no run, so the PM would wait for a run that never comes. Proposal: `validate.yml` runs on a push to every branch (`branches: ['**']`), as in Bell Tower. It is a change of one line in `.github/`, which the brief of this change forbids. So the user decides: add the file to this change, or make it a small change of its own before the next product change. Until then, this change also has no CI run at gate B; it changes no product file, and the PM must say so. Other option: `flow` `pull-request`, which starts the run, but WorkLog has no pull requests by an earlier decision of the user (`docs/handoffs/2026-12-23-dashboard-app-window.md`). |
| CMP-012 | Workflow L104: after each milestone review passes, the PM makes a local checkpoint commit on the change branch, and later reviews use it as their baseline. Spec L10 is older: commit only at completion | `roles/workflow.md` L160: the implementation commit comes after the completion criteria hold. L162: only records are committed earlier. No checkpoint | Proposal for Crew | Let the PM commit a finished task group on the change branch, when its checks pass (and its reviews, when the setting asks for them). Such a commit is local, and is not an approval. Why every project: uncommitted work of several groups can be lost, and each later identity and diff covers all of it again. Until Crew decides, WorkLog follows Crew: one implementation commit at the end. |
| CMP-013 | None of the compared files names a roadmap. The project has `docs/roadmaps/dashboard-modernization.md`, with a status column | `roles/pm.md` L11, L18-20: the PM takes the next step from the open changes, then from the roadmap that "Product rules" name, then from the user. `templates/profile.md` L61 | WorkLog rule | Profile "Product rules": "- Roadmaps: the roadmap of the current effort is `docs/roadmaps/dashboard-modernization.md`. It owns the order of the dashboard steps and their shared decisions. The PM updates its status column when a step closes. Work outside the dashboard adds no row there. There is no standing roadmap for the product. With no open change and no planned step, the PM asks the user." |
| CMP-014 | Workflow L68, L75, L116: record each suggestion as a deferred follow-up with a destination; keep follow-ups visible. No fixed place: the archived ledgers, notes in the roadmap, and `docs/handoffs/` each hold some | `docs/ledger.md` L133-139: the PM copies each deferred finding to the project's follow-up list. `templates/profile.md` L60 | WorkLog rule | Profile "Product rules": "- Follow-up list: `docs/follow-ups.md`. When a change closes, the PM adds a section for it there, with each deferred finding and a link to the ledger. The PM makes the file at the first close that needs it." Reason: today a deferred finding is found only by a search in more than 20 archived ledgers. Other option: a section in the dashboard roadmap, but that has no place for work outside the dashboard. Older deferred findings stay where they are. |
| CMP-015 | `code-analyzer.md` L18 and facts L36: judge drift against `docs/architecture.md`. No file for specialists names the "Shared decisions" of the dashboard roadmap (nine decisions, for example one root store, and which styles stay global) | `roles/code-analyzer.md` L31: judge drift against "Layout" and the documents it names. `templates/profile.md` L46, L58: specialists do not read "Product rules" | WorkLog rule | Profile "Layout", last item: "- Style rules: `.editorconfig` and the style of the code around the change. Architecture rules: `docs/architecture.md`. For `dashboard/`, also the "Shared decisions" of `docs/roadmaps/dashboard-modernization.md`; a change may record a justified exception. Follow and judge against them. Do not restate them." Without it, the developer and the reviewers know the decisions only when an assignment names them. |
| CMP-016 | `AGENTS.md` L3-10, the parity policy. Facts L38-40: parity covers integration and MCP behavior; reviewers name the client of each check and report duplicated policy. Workflow L21: the acceptance names the matched cases | `roles/qa.md` L20 and `roles/workflow.md` L25: the client cases "for AI features", from the setting `clients`. Which code that is, only the profile can say | WorkLog rule | Profile "Layout": facts L40 as one item, with "`AGENTS.md`" as the source of the policy, and this first sentence: "In WorkLog, the AI features are the integration and MCP behavior: `worklog init`, the managed instruction text, the client adapters, the MCP tool contracts and the launcher." Profile "Product rules": "- Claude Code and Codex parity: the policy is in `AGENTS.md`. The acceptance of a change to integration or MCP behavior names a matched case for each client. The dashboard is the same for both clients and needs no such case." `AGENTS.md` keeps its section. |
| CMP-017 | `developer.md` L20-23: `npm test` for each change in `dashboard/`; browser acceptance only when dashboard behavior changes. Facts L10, L14. QA runs both (spec L40) | `roles/developer.md` L26: the developer runs every test under "Interface tests" when an interface changes. L27: never the whole "Slow suite". `templates/profile.md` L22-23 | WorkLog rule | Keep the browser suite under "Interface tests", so that the developer and QA both run it. The text is under "Command text" below the table. Reason: the 61 tests take about 3 to 5 minutes (recorded in archived reports). A failure that only QA finds costs a full fix round. Change against today: the developer runs the suite also for a change of markup or styles only. The roadmap already asks that both suites pass after every step. Other option: list it as the "Slow suite", which only QA runs; the developer then gets named tests, but most of `dashboard.spec.ts` is one serial group on a shared fixture, so a single test proves less. |
| CMP-018 | `qa.md` L25, `qa-report.md` L23, workflow L58, L116: label unit, fixture, packaged and live evidence apart. Fixture success does not replace packaged acceptance where a task names it. Facts L15-17: the packaged checks | `templates/qa-report.md` L22: "automated test / manual trial / live observation". No label for the build under test | WorkLog rule | Crew's three labels replace the four local ones. The build must still be named. Profile "Tests", "Functional checks for QA": "- Name the build that each check ran on: the Release build, or the packaged `worklog.exe`. A pass on the Release build does not replace a packaged check that the acceptance names. QA runs the packaged checks of "Commands" when the change touches packaging, `Installation`, `Updates`, the launcher or the embedded dashboard files, or when the acceptance names them. For other changes, the `Validate` run gives this evidence." |
| CMP-019 | `qa.md` L10 and `qa-report.md` L25: screenshots with reserved names, left out when no visual case applies. No rule about which. 17 archived changes have them, between 1 and 52 files each | `roles/qa.md` L25 and `roles/pm.md` L31, L77: only what the profile's "Screenshots" item asks for. `templates/profile.md` L86 | WorkLog rule | Profile "Tests": "- Screenshots: each dashboard view or state whose look the change alters, in light and dark, from the browser tests with fixture data. Never of the user's dashboard or screen. None when the look does not change. A comparison of many states before and after is made only when the change's design asks for it." The last sentence keeps the exception that the roadmap makes for style moves (its decision 9). Without the item, the PM links no picture at gate B. |
| CMP-020 | Facts L61-64: secrets and private data of this product (dashboard session values, `dashboard.secret`, real journal content), the search pattern `#connect=`, and the residue patterns | `roles/contract.md` L49-58 and `roles/qa.md` L27 hold the general rules and patterns, but none of these. `templates/profile.md` L85 asks for residue patterns | WorkLog rule | Design decision 3 does not copy the hygiene section. That is right for the general rules, but these items would be lost. Profile "Safety": "- Never write these in a file that Git would commit: a dashboard session cookie, the content of `dashboard.secret`, a link with `#connect=`, or content of a real journal. QA also searches for `#connect=`." Profile "Tests": "- Residue patterns: lines that start with `<!-- REVIEW` in a document that is not under review, `test comment`, `foo bar`, `lorem`, `TODO remove`, and fixture text in a real document". One hit today is intended: the fenced example in `docs/installation.md` L46. The archived QA reports name the patterns themselves. |
| CMP-021 | None. No local file says who uses WorkLog, what always matters and what is not supported. `code-analyzer.md` L7 asks for simplification in general | `roles/code-analyzer.md` L18-26: simplification is a standing goal, judged by "Scope of robustness". Developer, QA and analyzer all read the section. `templates/profile.md` L69-77 | WorkLog rule | Profile "Scope of robustness", new text. The draft is under "Draft for Scope of robustness" below the table. It comes from `README.md`, `docs/installation.md` and `docs/architecture.md`; the user must confirm it. Without the section, reviewers have no ground to refuse a finding about a case that nobody hits. The design says that this section comes from `project-facts.md`, but that file has none. |
| CMP-022 | Workflow L72: before you look for the cause of a runtime failure, read the output of the processes that the check owns: logs, exit codes, crash records. Cite them. Assign no investigation from a theory while the logs are not read | None. `roles/workflow.md` L140 says only "request bounded investigation" | Proposal for Crew | Add it to "Finding triage and fix routing", and a short form to the role contract. Why every project: a run that starts from a theory costs a full agent run, and the log often has the answer. Until Crew has it, put this in the profile "Tests", "Test rules": "- When a check fails at run time, read the logs, exit codes and crash records of its own processes first, and cite them. `0xE0434352` is a .NET exception that nobody caught." |
| CMP-023 | Workflow L73: each long check has an overall time limit and captured logs. A run with no result within its limit is a finding, not a reason to wait or to repeat it. Facts L51 has the same idea for a probe | None. `roles/contract.md` L10-14 is about windows and permission only | WorkLog rule | Profile "Tests", "Test rules": "- Give each long check a time limit for the whole run, and keep its log: browser suites, fault runs, packaged runs. For the full browser suite, use 30 minutes at most. A run with no result in its limit is reported as failed, with its log. Do not repeat it unchanged." The 30 minutes come from the practice of an earlier archived change. It can go to Crew together with CMP-022. |
| CMP-024 | Workflow L35: a live-agent evaluation is planned work. It is a task in `tasks.md`; the assignment repeats the clients, the number of sessions and the budget; both clients are evaluated alike | None. Crew has no rule for runs that use the user's accounts, except "Safety" of the profile and `roles/pm.md` L47 (stop when the work needs an account or money) | WorkLog rule | Facts L50 goes to "Safety" for the specialists (CMP-005). For the PM, profile "Product rules": "- An evaluation with live agents is planned work. It is a task of the change, with the clients, the number of sessions and the budget of each session. The user sees it at gate A. Claude Code and Codex are evaluated in the same way, unless a restriction is proved." |
| CMP-025 | Workflow L24: a field "Reading limits" in each assignment. `qa.md` L14, `code-analyzer.md` L10 and both report templates L13: obey it, and list each path read outside the scope | None. `roles/workflow.md` L19-30 has no such field | Drop | The field was made for one test of the reviewers with a hidden answer key, in the first change of the workflow. Later reports mostly list the files that the reviewer read, and sometimes say that the reviewer did not read the conclusions of the other one. When a later run needs a limit, the PM writes it in that assignment. |
| CMP-026 | `.agents/templates/findings.md`; workflow L62-64: `reports/findings.md` with a Current state of at most 40 lines, closed history moved to `reports/findings-archive.md`, no separate handoff file | `templates/ledger.md`, `docs/ledger.md`: `reports/ledger.md` with Now (at most 15 lines), User decisions, Runs, Findings, History. A resume reads only the first parts (`roles/pm.md` L18) | Drop | Crew's ledger replaces both files. It has the same purpose, a cheap resume, with fixed sections in place of a second file. No open change has a ledger, so there is nothing to migrate. Archived ledgers stay as they are. |
| CMP-027 | `docs/agent-workflow.md` L39-43 and spec L106: `AGENTS.md` is the one entry point. A `CLAUDE.md` or `CLAUDE.local.md` must begin with `@AGENTS.md`. L61-68: observed client restrictions | `docs/how-to.md` L131-133: the same entry point rule. L151-168: the client restrictions, with the refused report write | In Crew | The page can go. The part about `worklog init`, which writes the import into `CLAUDE.local.md`, is product behavior and is also in `docs/installation.md` L60. The refused stop of a probe process (L67) is the reason for facts L51, which moves to "Safety". |
| CMP-028 | `.claude/agents/*.md` and `.codex/agents/*.toml`: thin adapters `developer`, `qa`, `code-analyzer` that point at `.agents/roles/`. `docs/agent-workflow.md` L19-26: how to activate them; Codex needs a trusted project | `docs/how-to.md` L83-92: `crew:developer`, `crew:qa`, `crew:code-analyzer` in Claude Code, and `crew-*` roles of the user in Codex, which load also in a repository that Codex does not trust | Drop | Crew's agents replace them. Daily flow: the role names have the prefix, and the check after a change is the two questions of design decision 6. |

### Add-on text (CMP-003)

`.agents/addons/steady-state/addon.md`, proposed:

```markdown
---
name: steady-state
description: Makes the code analyzer report the idle cost and the bounds of parts that run for a long time
readers: code-analyzer
---

# Steady-state cost and bounds

The dashboard host, its live connections and the MCP servers run for a long time. Such code can be correct for each request and still cost much while idle. Add a section "Steady-state cost and bounds" to the analysis report, with a table: question, component, evidence type (measured, source observation or hypothesis), answer. Answer each question below. Write "not applicable" with the reason when the target has no part that runs for a long time or collects data.

- **Idle work per interval.** For each timer, poll or refresh loop, say what one idle interval does: requests, started processes (`git`, `openspec`, `node`), file reads and hashes, journal reads. Compare the interval with how often the input changes. Measure when it is safe: an isolated dashboard on a free port with fixture data. Label the rest as a hypothesis.
- **Cache and interval.** Compare the life of each cache with the interval and with the time of one refresh. A cache that ends when the next poll comes gives no relief.
- **State with no bound.** Name each collection, cache, preference map and file that grows with use and has no limit. Name the limit that it hits in the end.
- **Repeated full reads.** Name each request that reads all data again where a cheap check for a change is enough.
- **External tools.** Say how the code finds each program and data location, and which install methods that covers. Name each call with no time limit.

In a recheck, answer only the questions that the fix can affect.
```

### Command text (CMP-017)

Profile "Commands", proposed:

```markdown
- Interface tests. They need `npm ci --prefix dashboard --no-audit --no-fund` once:
  - Unit tests: `npm test --prefix dashboard`
  - Browser tests: `npm run test:e2e --prefix dashboard`. They need the Release build, run with no window, and take about 3 to 5 minutes. They make their own fixture under `artifacts/dashboard-e2e/` and use port 47942, so only one run can work at a time. `WORKLOG_DASHBOARD_TEST_PORT` sets another port. Most tests of `dashboard.spec.ts` share one fixture and run in order, so a single test does not replace the suite.
```

### Draft for Scope of robustness (CMP-021)

The user must confirm or change each line:

```markdown
WorkLog has one main user, on Windows x64, who uses it all day with Claude Code and Codex. The releases are public. Rate findings and fixes by their effect on that use, and prefer the simplest fix.

What always matters:

- No loss and no damage of the journal, the settings or the saved digests, also after an upgrade.
- Several agent sessions, MCP servers and one dashboard that use the same data directory at the same time, also with different installed versions.
- An update never stops a session that runs, and a rollback works.
- The dashboard stays private to the user of the machine.
- `worklog init` keeps the user's own instructions and settings.

What is not supported, so add no code for it and raise no findings about it:

- Systems other than Windows x64.
- Attackers who already run programs as the same user.
- Data in a format that only a development build wrote and no release had.
- Rare cases that the user does not hit. Such a case gets one line as a known limitation, not code.
```

## Matched

Crew has the same rule, in the same or other words. These are not rows:

- The orchestrator owns planning, tasks, the ledger, triage and commits. Every implementation edit is delegated. With no delegation, report the exact limit and ask (workflow L7-11; Crew `roles/workflow.md` L7-13).
- Specialists do not read the workflow, start no agents, do not commit, and return a fixed block (role files; Crew `roles/contract.md`).
- One developer writer for each scope, reserved reports and IDs, no reuse of an ID (workflow L29-30; Crew L33-35).
- Identity rules: leave out tracking edits, never leave out an untracked implementation file, older reports are history (workflow L40-42; Crew L105-109).
- Report write fallback, saved under a header (workflow L56; Crew L124, `roles/contract.md` L69-71). Crew covers each failed write as one case.
- Severities, states, severity gate, routing of clear fixes, duplicates, deferrals, verification by an independent report (workflow L66-76; Crew L134-142).
- Two failed fix rounds on one finding, then ask the user (workflow L71; Crew `fixRounds` 2). Spec L88 counts the rounds of the whole change; the local workflow already replaced that.
- The mark of the current orchestrator, the question before a takeover, continued numbers (workflow L82-88; Crew L148-156).
- Hygiene check before a commit, redaction as the one permitted edit of history (workflow L102-103; Crew L160).
- Completion criteria; a check that nobody tried stays unverified (workflow L108-116; Crew L164-166).
- Evidence for a client restriction (`AGENTS.md` L9; Crew L126). `AGENTS.md` keeps its text for the product.
- QA mission, the hygiene search, and the heuristics for time, growth, focus, filters, errors, input, parsers and environment (`qa.md` L7-55; Crew `roles/qa.md` L15-46). Crew's report has one row for the last four.
- The pinned models in Codex, and no change of `CLAUDE_CODE_SUBAGENT_MODEL` (workflow L80; Crew L78, L146).

## New in Crew

The user gets these with no decision. They change the daily flow:

- The change brief at gate A, task groups by code area, and at most four agents at the same time (`roles/workflow.md` L17, L34-36).
- No check opens a window unless the user allowed it, and only QA runs such checks (`roles/workflow.md` L43-50). WorkLog has none today: the browser tests and the smoke tool run hidden.
- The analyzer looks for code that can go, in each analysis (`roles/code-analyzer.md` L18-26). See CMP-021.
- Records paraphrase the user and hold no private context. QA reads added text for both (`roles/contract.md` L35, L55; `roles/qa.md` L28).
- Plain words, and handoffs of at most 15 lines (`roles/contract.md` L27-36).
- Git commands that specialists must not run in the shared checkout (`roles/contract.md` L24).
- One reviewer at a time runs the full test suite (`roles/workflow.md` L37). This also prevents two runs on port 47942.
- Work while the user is away, only for changes that the user names (`roles/pm.md` L52-64).
- The PM commits its records at each stop, and names other uncommitted files (`roles/workflow.md` L162).
- `/opsx:` commands come from Crew's `opsx` plugin (`docs/how-to.md` L79).

## Outside the compared files

These are not rows. The user may want to decide them with the rows.

- **Small fixes on `main`.** The handoff of 2026-12-23 records that small fixes are committed on `main` and pushed there. Crew never commits an implementation file on the base branch (`roles/workflow.md` L160), and a profile cannot relax that. Under Crew, a small fix also gets a change branch, one review and a merge.
- **The first change under Crew, `open-dashboard-in-app-window`.** Three points meet Crew's rules at its gate A:
  - Its tasks 1.1, 1.2 and 2.1 have the developer open the real window. Under Crew, only QA runs a visible check, after the user allows it. The PM must reword the tasks or ask the user.
  - The handoff records that strict validation fails on it with one warning. Crew's stage 1 needs a pass (`roles/pm.md` L26).
  - When it adds the window, it must also add a "Visible checks" entry to the profile's "Commands".
- **Validation from Git Bash.** The same handoff and `docs/mcp-validation.md` say that `scripts/package-update-fixtures.ps1` fails when it starts from Git Bash and passes from PowerShell. The "Moves to the profile" list adds this fact.
- **`openspec/config.yaml`** has no rules of WorkLog's own, only the example comments. Nothing is lost when it changes.
- **`README.md` L227** names the roles and links to the page that goes. Design decision 5 covers the link.

## Moves to the profile

These facts move from `.agents/roles/project-facts.md` with no change of meaning:

- **"Product"** is new text. A draft from `README.md` L3: "WorkLog is a local work journal for Windows. Claude Code and Codex record what the user worked on through its MCP server, and a local dashboard shows it. Its releases are public."
- **"Commands":**
  - L7: run from the repository root.
  - L11 as "Restore", with L9 for the dashboard. L12 as "Build". L13 as "Tests".
  - L10 and L14 as "Interface tests", in the form of CMP-017.
  - L15-17 as one item "Packaged checks (QA)": the package, the browser tests on the package, the update smoke check, the mixed-version checks. CMP-018 says when they run. Add: "Run `./scripts/package-update-fixtures.ps1` from PowerShell, not from Git Bash."
  - L18-19 as "Format (developer)". L18 and L20 as "Format (reviewers)".
  - L21 does not move (CMP-007).
- **"Layout":** L25-36. Mark `dashboard/` as an interface: "This is an interface. Its browser tests are in `dashboard/e2e`." Four facts are missing today; add them: `src/WorkLog.Launcher` (the small launcher that starts the selected version), `src/WorkLog/Installation` (checks packages and selects versions), `tools/WorkLog.DevInstall` (installs dev builds), and that the folder `Integration/Clients` holds the client adapters. CMP-015 and CMP-016 add their items.
- **"Product rules":** nothing moves. CMP-006, CMP-013, CMP-014, CMP-016 and CMP-024 give the items.
- **"Scope of robustness":** nothing moves. CMP-021 gives the draft.
- **"Tests":**
  - "Test rules": new, from `docs/architecture.md`: "- Tests follow the areas of the product code. A test that needs files or Git uses the isolated workspace in `tests/WorkLog.Tests/Testing`." CMP-004, CMP-022 and CMP-023 add their items.
  - "Functional checks for QA": CMP-018. "Residue patterns": CMP-020. "Screenshots": CMP-019.
- **"Safety":** L44-55. CMP-005 and CMP-020 add one item each.
- **Not moved:** L57-67, "Committable content hygiene", because the role contract holds it, except the items of CMP-020.

## Proposed settings for WorkLog

```json
{
  "addons": ["steady-state"],
  "platforms": [
    { "name": "Windows", "checks": ["restore", "build", "tests", "interface tests", "packaged checks", "format check"] }
  ],
  "clients": ["claude-code", "codex"],
  "commits": { "defaultBranch": "main", "ciCheck": "Validate", "flow": "merge" },
  "review": { "groups": [], "final": ["qa", "code-analyzer"], "fixRounds": 2 },
  "skills": [
    { "name": "install-dev-build", "when": "The user wants to try a change before gate B. Each switch, rollback and removal needs the user's approval." }
  ]
}
```

- **`review`.** Recommendation: no group reviews, and both roles on the finished change.
  - Reason: the reviews are the largest cost. The four last archived changes have 15, 18, 26 and 18 review reports. The five before them have 3 to 5 each. The handoff for the next change asks for a low review cost.
  - Keep the analyzer in `final`: the idle cost and the bounds of CMP-003 are its work, and nobody else checks them.
  - `fixRounds` 2 is today's limit.
  - Risk: a defect of an early group is found late. For a change with a risky group, the user can ask for a review of that group in its plan. `open-dashboard-in-app-window` does this now with its task 3.5.
  - Other option: leave `review` out. The defaults equal today's tiers (CMP-010), so nothing changes and nothing is saved.
- **`models`.** Recommendation: leave it out. The defaults are today's values (CMP-008), and `overrides` is `ask`. With no group reviews, the analyzer runs once for each change, so `opus` with effort `high` costs less than before. Its subject here is hard: live updates, several processes on one database, and updates while sessions run. Other option, cheaper: `"code-analyzer": { "model": "sonnet", "effort": "high" }`, as in Bell Tower. Codex does not apply this setting.
- **`addons`.** `steady-state` is the project add-on of CMP-003. Without that row's approval, the list is empty. Crew's `bug-hunter` stays off: it adds one `opus` review to each change. Crew's `azure` does not apply.
- **`platforms`.** Windows only: the release target is Windows x64, and `Validate` has one Windows job. "Packaged checks" apply only as CMP-018 says.
- **`clients`.** Both, from `AGENTS.md` (CMP-016).
- **`commits`.** `Validate` is the `name` in `.github/workflows/validate.yml`. `merge` fits the decision against pull requests. It works only with CMP-011.
- **`skills`.** The one project skill that is not from OpenSpec. A test keeps its two copies equal.
- **`roles`.** None, so the key is left out.

## Rows that most need the user's thought

- **CMP-011.** Without a decision, the first push of a change branch waits for a CI run that does not start. This also touches gate B of this change.
- **CMP-021.** The scope text is new and partly a guess. It decides which findings are refused in every later review.
- **CMP-010 with `review`.** One review at the end saves the most, and finds a defect of an early group later.
- **CMP-017.** The developer runs the browser suite (3 to 5 minutes in each run), or only QA does and a failure comes later.
- **CMP-003.** Keep the steady-state checks as an add-on of WorkLog, or drop them to make each analysis shorter.
- **CMP-014.** A new file for follow-ups, or a section in the dashboard roadmap.
- **CMP-019.** Which screenshots the user wants to see at gate B.
- **CMP-012.** Until Crew has a rule, WorkLog loses its checkpoint commits.

## Identity

- Paths: the identity paths of the brief, baseline `734c9dc`.
- Before: `head=b4f3486 baseline=734c9dc files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`
- After: given in the hand-back. This run writes only this report, which is not in the identity paths.
