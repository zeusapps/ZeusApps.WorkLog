import type { Catalog, Change, DocumentContent, Row, Ticket } from "./models";

/** One active change with a design and a tasks document. */
export const demoChange: Change = {
  sourceId: "s",
  name: "demo",
  directoryName: "demo",
  variant: "v",
  archived: false,
  archivedOn: null,
  repositories: ["r"],
  documents: [
    { path: "design.md", label: "design", fingerprint: "1:1" },
    { path: "tasks.md", label: "tasks", fingerprint: "1:2" },
  ],
  completedTasks: 2,
  totalTasks: 7,
  error: null,
};

export const demoCatalog = (): Catalog => ({
  repositories: [{ id: "r", label: "Project" }],
  sources: [],
  changes: [demoChange],
  launchRepository: "r",
  revision: "1",
  notices: [],
  journalSnapshot: 0,
});

export function archived(name: string, archivedOn: string | null): Change {
  return {
    sourceId: "s",
    name,
    directoryName: archivedOn ? archivedOn + "-" + name : name,
    variant: "v-" + name,
    archived: true,
    archivedOn,
    repositories: ["r"],
    documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }],
    completedTasks: null,
    totalTasks: null,
    error: null,
  };
}

/** Three archived changes of repository `r` (one without a date) and one of repository `x`. */
export const archiveCatalog = (): Catalog => ({
  repositories: [{ id: "r", label: "Project" }, { id: "x", label: "Other" }],
  sources: [],
  changes: [archived("old", "2026-10-01"), archived("newer", "2026-10-09"), archived("undated", null),
    { ...archived("elsewhere", "2026-10-20"), repositories: ["x"] }],
  launchRepository: "r",
  revision: "1",
  notices: [],
  journalSnapshot: 0,
});

export const archiveDocument: DocumentContent = {
  sourceId: "s", change: "old", path: "design.md", variant: "v-old", location: "project",
  revision: "r1", text: "# Design\n\nBody", archived: true, canComment: false, tasks: [],
};

export const linkedTicket: Ticket = { provider: "jira", scope: "company.atlassian.net", id: "DEP-12" };
export const unlinkedTicket: Ticket = { provider: "jira", scope: "Some Site", id: "UNK-7" };

export const linkChange = (name: string): Change => ({
  sourceId: "s", name, directoryName: name, variant: "v-" + name, archived: false, archivedOn: null, repositories: ["github.com/acme/api"],
  documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }], completedTasks: null, totalTasks: null, error: null,
});

export const linkRow = (id: string, tickets: Ticket[], extra: Partial<Row> = {}): Row => ({
  id, repository: "github.com/acme/api", title: tickets[0]?.id ?? id, status: "in_progress", firstAt: "2026-10-27T10:00:00Z", startedAt: null,
  lastAt: "2026-10-27T10:00:00Z", elapsedSeconds: 0, activityDates: ["2026-10-27"], completionDates: [], resumedDates: [], changes: [], tickets,
  observationCount: 1, visibleCount: 1, clippedStart: false, ...extra,
});

/** A catalog of one remote repository with the active changes `recent`, `old` and `never`. */
export const linkCatalog = (): Catalog => ({
  repositories: [{ id: "github.com/acme/api", label: "api" }], sources: [], changes: [linkChange("recent"), linkChange("old"), linkChange("never")],
  launchRepository: null, revision: "1", notices: [], journalSnapshot: 0,
});
