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
