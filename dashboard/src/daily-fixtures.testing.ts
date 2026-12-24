import { TestBed } from "@angular/core/testing";
import { Subject } from "rxjs";
import { vi } from "vitest";
import type { Catalog, Change, ChangeActivity, DailyDigest, DailyItem, Entry, Row, Ticket } from "./models";
import { AppStore } from "./state/app-store";
import { seed, setNow, seedCoordinatorDataLoaded } from "./state/app-store.testing";

export const repo = "github.com/acme/api";
export const now = new Date("2026-10-28T12:00:00Z");
export const todayStart = "2026-10-28T00:00:00.000Z";
export const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
export const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3600000).toISOString();
export const dep1232: Ticket = { provider: "jira", scope: "acme.atlassian.net", id: "DEP-1232" };
export const dep1240: Ticket = { provider: "jira", scope: "acme.atlassian.net", id: "DEP-1240" };

export const change = (name: string, completed: number | null, total: number | null): Change => ({
  sourceId: "s", name, directoryName: name, variant: "v-" + name, archived: false, archivedOn: null, repositories: [repo],
  documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }], completedTasks: completed, totalTasks: total, error: null,
});
export const activity = (name: string, lastAt: string): ChangeActivity => ({ repository: repo, change: name, firstAt: daysAgo(30), lastAt, lastStatus: "in_progress" });
export const row = (id: string, title: string, tickets: Ticket[], lastAt: string): Row => ({
  id, repository: repo, title, status: "in_progress", firstAt: daysAgo(3), startedAt: null, lastAt, elapsedSeconds: 0,
  activityDates: [], completionDates: [], resumedDates: [], changes: [], tickets, observationCount: 1, visibleCount: 1, clippedStart: false,
});
export const entry = (id: string, occurredAt: string, summary: string | null, extra: Partial<Entry> = {}): Entry => ({
  id, repository: repo, change: null, status: "in_progress", summary, occurredAt, agent: "claude", branch: null, tickets: [], extractedTicketId: null, ...extra,
});
export const item = (id: string, title: string, tickets: Ticket[], status: string, primary: Entry, extra: Partial<DailyItem> = {}): DailyItem => ({
  id, title, repository: repo, tickets, changes: [], status, primary, others: [], ...extra,
});

export const yesterdayItems = [
  item("r", "DEP-1232", [dep1232], "done", entry("r1", "2026-10-22T15:00:00Z", "Retry policy for export jobs merged", { status: "done" }), {
    changes: ["retry-policy"],
    others: [entry("r0", "2026-10-22T10:00:00Z", "Started the retry work", { status: "started" })],
  }),
  item("w", "add-work-dashboard", [], "in_progress", entry("w1", "2026-10-22T12:00:00Z", "Review comments edit/delete"), { changes: ["add-work-dashboard"] }),
  item("adhoc:a", "Tried a spike", [], "in_progress", entry("a", "2026-10-22T09:00:00Z", "Tried a spike")),
];
export const digest = (extra: Partial<DailyDigest> = {}): DailyDigest => ({
  day: "2026-10-22",
  previousDay: "2026-10-21",
  nextDay: null,
  items: yesterdayItems,
  today: [
    item("exp-identity", "DEP-1240", [dep1240], "in_progress", entry("x1", hoursAgo(2), "Export retries wired to the job scheduler; load test remains"), {
      others: [entry("x0", hoursAgo(5), "Wrote the scheduler hook")],
    }),
  ],
  ...extra,
});

export interface Call {
  path: string;
  method: string;
  body: any;
}
export interface DailyOptions { daily?: DailyDigest; query?: Record<string, string>; fail?: number }

export function dailyRouter(options: DailyOptions = {}) {
  const events = new Subject<unknown>();
  return {
    events,
    url: "/daily",
    navigate: vi.fn().mockResolvedValue(true),
    parseUrl: () => ({ root: { children: { primary: { segments: [{ path: "daily" }] } } }, queryParams: options.query ?? {} }),
  };
}

/** Seeds what the Daily view derives from at a fixed time, and serves the digest and the board reads. */
export function seedDaily(options: DailyOptions = {}) {
  const calls: Call[] = [];
  const store = TestBed.inject(AppStore);
  setNow(() => now);
  const catalog = {
    repositories: [{ id: repo, label: "api" }], sources: [{ id: "s", repositories: [repo], location: "project", error: null }],
    changes: [change("add-work-dashboard", 2, 9), change("quiet-one", 0, 9), change("idea", 0, 9), change("export-retries", 0, 9)],
    launchRepository: null, revision: "1", notices: [], journalSnapshot: 3,
  } as Catalog;
  const served = { catalog };
  seed({ catalog: catalog });
  store.setReady(true);
  seed({ activityScope: "[]" });
  seed({ activity: [activity("add-work-dashboard", daysAgo(1)), activity("quiet-one", daysAgo(20))] });
  seed({ ongoing: [row("exp-identity", "DEP-1240", [dep1240], hoursAgo(2))], ongoingScope: "[]" });
  seedCoordinatorDataLoaded();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const path = String(input);
    calls.push({ path, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body as string) : undefined });
    if (path === "/api/state") return new Response(null, { status: 204 });
    if (path === "/api/catalog") return Response.json(served.catalog);
    if (path === "/api/daily") {
      if (options.fail) return Response.json({ error: "day must be earlier than the current local date." }, { status: options.fail });
      return Response.json(options.daily ?? digest());
    }
    if (path === "/api/timeline") return Response.json({ snapshot: 7, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } });
    if (path === "/api/ongoing/unlinked") return Response.json({ snapshot: 7, entries: [], truncated: false });
    throw new Error("Unexpected request: " + path);
  });
  return { calls, served, store };
}
export const saves = (calls: Call[]) => calls.filter((c) => c.method === "PUT" && c.path === "/api/state");
export const lines = (element: HTMLElement, section: string) =>
  Array.from(element.querySelectorAll(`[data-testid="${section}"] .daily-line`)).map((l) => l.querySelector(".daily-title")!.textContent!.trim());
export const flush = () => new Promise((resolve) => setTimeout(resolve));

