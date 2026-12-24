import { TestBed } from "@angular/core/testing";
import { Subject } from "rxjs";
import { vi } from "vitest";
import type { BoardCard } from "./board";
import type { Catalog, Change, ChangeActivity, Entry, Row } from "./models";
import { AppStore } from "./state/app-store";
import { seed, setNow } from "./state/app-store.testing";

export const repo = "github.com/acme/api";
export const now = new Date("2026-10-28T12:00:00Z");
export const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
export const change = (name: string, completed: number | null, total: number | null, extra: Partial<Change> = {}): Change => ({
  sourceId: "s", name, directoryName: name, variant: "v-" + name, archived: false, archivedOn: null, repositories: [repo],
  documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }], completedTasks: completed, totalTasks: total, error: null, ...extra,
});
export const activity = (name: string, days: number, status = "in_progress"): ChangeActivity => ({
  repository: repo, change: name, firstAt: daysAgo(days + 5), lastAt: daysAgo(days), lastStatus: status,
});
export const row = (id: string, extra: Partial<Row> = {}): Row => ({
  id, repository: repo, title: id, status: "in_progress", firstAt: daysAgo(3), startedAt: null, lastAt: daysAgo(2), elapsedSeconds: 0,
  activityDates: [], completionDates: [], resumedDates: [], changes: [], tickets: [{ provider: "jira", scope: "company", id: "DEP-12" }],
  observationCount: 1, visibleCount: 1, clippedStart: false, ...extra,
});
export const entry = (id: string, days: number, extra: Partial<Entry> = {}): Entry => ({
  id, repository: repo, change: null, status: "in_progress", summary: "Summary " + id, occurredAt: daysAgo(days), agent: "claude",
  branch: "main", tickets: [], extractedTicketId: null, ...extra,
});

export interface Call {
  path: string;
  method: string;
  body: any;
}

/** A router that reads the route of a given URL, for the board's route-driven document chooser. */
export function boardRouter() {
  return {
    events: new Subject<unknown>(),
    navigate: vi.fn().mockResolvedValue(true),
    parseUrl: (url: string) => {
      const [path, query = ""] = url.split("?");
      const segments = path.split("/").filter(Boolean).map((segment) => ({ path: segment }));
      const queryParams: Record<string, string> = {};
      new URLSearchParams(query).forEach((value, key) => { queryParams[key] = value; });
      return { queryParams, root: { children: { primary: { segments } } } };
    },
    url: "/ongoing",
  };
}

export const boardChanges = () => [change("proposal", 0, 9), change("busy", 0, 9), change("finished", 9, 9), change("second", 0, 9)];

/** Seeds the board's catalog and activity over the root store at a fixed time, and serves what a board load reads. */
export function seedBoard(changes: Change[]) {
  const calls: Call[] = [];
  const store = TestBed.inject(AppStore);
  setNow(() => now);
  const catalog = {
    repositories: [{ id: repo, label: "api" }], sources: [{ id: "s", repositories: [repo], location: "project", error: null }], changes,
    launchRepository: null, revision: "1", notices: [], journalSnapshot: 3,
  } as Catalog;
  seed({ catalog: catalog });
  store.setReady(true);
  seed({ activityScope: "[]" });
  seed({ activity: [activity("busy", 1), activity("second", 4)] });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
    const path = String(input);
    calls.push({ path, method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
    if (path === "/api/state") return new Response(null, { status: 204 });
    if (path === "/api/timeline") return Response.json({ snapshot: 7, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } });
    if (path === "/api/ongoing/unlinked") return Response.json({ snapshot: 7, entries: [], truncated: false });
    throw new Error("Unexpected request: " + path);
  });
  return { calls, store };
}
export const column = (element: HTMLElement, stage: string) => element.querySelector(`.board-column[data-stage="${stage}"]`) as HTMLElement;
export const cardTitles = (element: HTMLElement, stage: string) =>
  Array.from(column(element, stage).querySelectorAll(".board-card")).map((card) => card.querySelector(".change-title")!.textContent!.trim());
export const saves = (calls: Call[]) => calls.filter((c) => c.method === "PUT" && c.path === "/api/state");

export const keyOf = (name: string) => "change:github.com/acme/api/" + name;
export const dragEvent = (clientY = 0) => {
  const target = document.createElement("div");
  target.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
  return { preventDefault: vi.fn(), clientY, currentTarget: target, dataTransfer: { dropEffect: "", effectAllowed: "", setData: vi.fn(), setDragImage: vi.fn() } } as unknown as DragEvent;
};
export const card = (store: AppStore, key: string) => Object.values(store.fullBoard()).flat().find((c: BoardCard) => c.key === key)!;
