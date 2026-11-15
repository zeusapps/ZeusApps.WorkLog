import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { App } from "./app";
import type { Catalog, Row, Timeline } from "./models";
import { seed, setNow } from "./state/app-store.testing";

const pageSize = 50;
const insights = { longestSpans: [], completions: [], subsequentWork: [], days: [] };
const row = (id: string): Row => ({
  id, repository: "github.com/acme/api", title: id, status: "in_progress", firstAt: "2026-10-27T10:00:00Z", startedAt: null,
  lastAt: "2026-10-27T10:00:00Z", elapsedSeconds: 0, activityDates: ["2026-10-27"], completionDates: [], resumedDates: [], changes: [], tickets: [],
  observationCount: 1, visibleCount: 1, clippedStart: false,
});

type Request = { snapshot?: number; offset?: number; ticket?: string };
/** A journal server: every request without a snapshot starts a new snapshot over `count` rows; a gate can hold a response. */
function journal(count: number) {
  const state = { snapshot: 0, count, requests: [] as Request[], gates: [] as Array<(() => Promise<void>) | null> };
  const snapshots = new Map<number, number>();
  const respond = async (body: Request): Promise<Timeline> => {
    state.requests.push(body);
    const gate = state.gates.shift();
    const snapshot = body.snapshot ?? ++state.snapshot;
    if (body.snapshot === undefined) snapshots.set(snapshot, state.count);
    if (gate) await gate();
    const total = body.ticket ? 3 : (snapshots.get(snapshot) ?? 0);
    const offset = body.offset ?? 0;
    const end = Math.min(total, offset + pageSize);
    const rows = Array.from({ length: end - offset }, (_, index) => row(`s${snapshot}-r${offset + index}`));
    return { snapshot, rows, total, nextOffset: end < total ? end : null, insights } as unknown as Timeline;
  };
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, options) => Response.json(await respond(JSON.parse(options!.body as string))));
  return state;
}
const hold = () => {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => (release = resolve));
  return { release, gate: () => opened };
};
function setup() {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [{ provide: Router, useValue: { events: new Subject(), navigate: vi.fn().mockResolvedValue(true), parseUrl: () => ({ queryParams: {} }), url: "/history" } }],
  });
  const fixture = TestBed.createComponent(App);
  const app = fixture.componentInstance;
  setNow(() => new Date("2026-10-28T12:00:00Z"));
  seed({ catalog: { repositories: [], sources: [], changes: [], launchRepository: null, revision: "1", notices: [], journalSnapshot: 0 } as unknown as Catalog });
  app.ready.set(true);
  seed({ view: "history" });
  app.from = "2026-10-01";
  app.to = "2026-10-28";
  return { app, fixture };
}
const ids = (app: App) => app.timeline()!.rows.map((r) => r.id);
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("History pagination across refreshes", () => {
  it("keeps every loaded row when a refresh follows Load more", async () => {
    const { app, fixture } = setup();
    const server = journal(74);
    await app.loadHistory();
    await app.loadHistory(true);
    expect(app.timeline()!.rows).toHaveLength(74);
    server.count = 75;
    await app.loadHistory();
    expect(app.timeline()!.rows.length).toBeGreaterThanOrEqual(74);
    expect(app.timeline()!.rows).toHaveLength(75);
    expect(new Set(ids(app)).size).toBe(75);
    fixture.destroy();
  });

  it("never mixes snapshots in a refreshed result", async () => {
    const { app, fixture } = setup();
    const server = journal(120);
    await app.loadHistory();
    await app.loadHistory(true);
    await app.loadHistory(true);
    server.count = 121;
    await app.loadHistory();
    const snapshots = new Set(ids(app).map((id) => id.split("-")[0]));
    expect(snapshots.size).toBe(1);
    expect(app.timeline()!.snapshot).toBe(Number([...snapshots][0].slice(1)));
    expect(app.timeline()!.rows).toHaveLength(121);
    expect(app.timeline()!.nextOffset).toBeNull();
    fixture.destroy();
  });

  it("re-issues a Load more that a refresh superseded from the refreshed snapshot", async () => {
    const { app, fixture } = setup();
    const server = journal(74);
    await app.loadHistory();
    const slow = hold();
    server.gates.push(slow.gate);
    const more = app.loadHistory(true);
    const refresh = app.loadHistory();
    slow.release();
    await Promise.all([more, refresh]);
    await vi.waitFor(() => expect(app.loading()).toBe(false));
    const rows = ids(app);
    expect(rows).toHaveLength(74);
    expect(new Set(rows).size).toBe(74);
    const snapshots = new Set(rows.map((id) => id.split("-")[0]));
    expect(snapshots.size).toBe(1);
    expect(rows.map((id) => id.split("-r")[1])).toEqual(Array.from({ length: 74 }, (_, i) => String(i)));
    fixture.destroy();
  });

  it("resolves a refresh as applied even when the reissued Load more fails, and reports that failure itself", async () => {
    const { app, fixture } = setup();
    const server = journal(74);
    await app.loadHistory();
    const slow = hold();
    // Requests in order: the superseded Load more, the refresh's first page, then the reissued second page, which fails.
    server.gates.push(slow.gate, null, async () => { throw new Error("second page unavailable"); });
    const more = app.loadHistory(true);
    const refresh = app.loadHistory();
    slow.release();
    expect(await refresh).toBe(true);
    await more;
    await vi.waitFor(() => expect(app.error()).toContain("second page unavailable"));
    expect(app.timeline()!.rows).toHaveLength(pageSize);
    fixture.destroy();
  });

  it("resets to the first page when the scope changes", async () => {
    const { app, fixture } = setup();
    const server = journal(74);
    await app.loadHistory();
    await app.loadHistory(true);
    expect(app.timeline()!.rows).toHaveLength(74);
    app.ticketInput = "DEP-12";
    await app.ticketChanged();
    expect(server.requests.at(-1)!.ticket).toBe("DEP-12");
    expect(server.requests.at(-1)!.snapshot).toBeUndefined();
    expect(app.timeline()!.rows).toHaveLength(3);
    await app.clearTicket();
    expect(app.timeline()!.rows).toHaveLength(pageSize);
    expect(app.timeline()!.nextOffset).toBe(pageSize);
    fixture.destroy();
  });

  it("does not re-issue a superseded Load more after the scope changed", async () => {
    const { app, fixture } = setup();
    const server = journal(74);
    await app.loadHistory();
    const slow = hold();
    server.gates.push(slow.gate);
    const more = app.loadHistory(true);
    app.ticketInput = "DEP-12";
    const changed = app.ticketChanged();
    slow.release();
    await Promise.all([more, changed]);
    expect(app.timeline()!.rows).toHaveLength(3);
    expect(server.requests.filter((r) => r.offset)).toHaveLength(1);
    fixture.destroy();
  });
});
