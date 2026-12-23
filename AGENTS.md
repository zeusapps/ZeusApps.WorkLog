# Repository instructions

## Claude Code and Codex parity

WorkLog integrates with Claude Code and Codex through the same local MCP server. Keep that integration matched between clients by default.

- `worklog init`, managed logging and update-hint instructions, MCP tool contracts, and launcher behavior must support both clients unless a verified hard provider or platform restriction prevents it. A report originating from one client does not limit the implementation scope to that client.
- Keep instruction text and policy shared (for example `src/WorkLog/Integration/AgentInstructions.cs`), with thin per-client adapters under `src/WorkLog/Integration/Clients`.
- Accept an exception only with evidence of a hard restriction: the exact operation, client version and mode, primary documentation or a reproducible probe, the supported fallback, and regression coverage. Missing implementation or investigation is unfinished work, not proof of a restriction.
- The dashboard is client-neutral; parity review applies to it only where it changes integration or MCP behavior.

## Delegated OpenSpec workflow

- The main agent is Crew's PM. In Claude Code the repository's `.claude/settings.json` selects the PM output style (`crew:PM`). In Codex, the main agent is the PM and uses the `crew-pm` skill before the first repository work.
- The project facts are in `.agents/profile.md`.
- The specialists are Crew's roles: `crew:developer`, `crew:qa` and `crew:code-analyzer` in Claude Code, and the `crew-*` roles in Codex.
