import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DashboardCoordinator } from "./dashboard-coordinator";
import { DashboardShell } from "./components/dashboard-shell";
import { AppStore } from "./state/app-store";
import { setNow, seed } from "./state/app-store.testing";
import type { Catalog, Row, Timeline } from "./models";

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
  TestBed.configureTestingModule({});
  setNow(() => new Date("2026-10-28T12:00:00Z"));
  seed({ catalog: { repositories: [], sources: [], changes: [], launchRepository: null, revision: "1", notices: [], journalSnapshot: 0 } as unknown as Catalog });
  seed({ view: "history" });
  const store = TestBed.inject(AppStore);
  const report = vi.spyOn(store, "reportError");
  store.setHistoryFromInput("2026-10-01");
  store.setHistoryToInput("2026-10-28");
  expect(store.acceptHistoryDates()).toBe(true);
  return { store, report };
}
const ids = (store: AppStore) => store.historyTimeline()!.rows.map((r) => r.id);
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("History pagination across refreshes", () => {
  it("focuses the selected day before loading that History range through the store owner", async () => {
    vi.spyOn(DashboardCoordinator.prototype, "presentationReady").mockImplementation(() => {});
    TestBed.configureTestingModule({
      imports: [DashboardShell],
      providers: [{ provide: Router, useValue: { events: new Subject(), navigate: vi.fn(), parseUrl: () => ({ queryParams: {} }), url: "/history" } }],
    });
    const fixture = TestBed.createComponent(DashboardShell);
    fixture.detectChanges();
    const store = TestBed.inject(AppStore);
    const order: string[] = [];
    const focusHistoryDay = store.focusHistoryDay.bind(store);
    const focus = vi.spyOn(store, "focusHistoryDay").mockImplementation((date) => {
      order.push("focus");
      focusHistoryDay(date);
    });
    const load = vi.spyOn(store, "loadHistory").mockImplementation(async () => {
      order.push("load");
      return true;
    });

    await fixture.componentInstance.focusHistoryDay("2026-10-20");

    expect(focus).toHaveBeenCalledExactlyOnceWith("2026-10-20");
    expect(load).toHaveBeenCalledExactlyOnceWith();
    expect(order).toEqual(["focus", "load"]);
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-10-20", "2026-10-20"]);
    fixture.destroy();
  });

  it("keeps every loaded row when a refresh follows Load more", async () => {
    const { store } = setup();
    const server = journal(74);
    await store.loadHistory();
    await store.loadHistory(true);
    expect(store.historyTimeline()!.rows).toHaveLength(74);
    server.count = 75;
    await store.loadHistory();
    expect(store.historyTimeline()!.rows.length).toBeGreaterThanOrEqual(74);
    expect(store.historyTimeline()!.rows).toHaveLength(75);
    expect(new Set(ids(store)).size).toBe(75);
  });

  it("never mixes snapshots in a refreshed result", async () => {
    const { store } = setup();
    const server = journal(120);
    await store.loadHistory();
    await store.loadHistory(true);
    await store.loadHistory(true);
    server.count = 121;
    await store.loadHistory();
    const snapshots = new Set(ids(store).map((id) => id.split("-")[0]));
    expect(snapshots.size).toBe(1);
    expect(store.historyTimeline()!.snapshot).toBe(Number([...snapshots][0].slice(1)));
    expect(store.historyTimeline()!.rows).toHaveLength(121);
    expect(store.historyTimeline()!.nextOffset).toBeNull();
  });

  it("re-issues a Load more that a refresh superseded from the refreshed snapshot", async () => {
    const { store } = setup();
    const server = journal(74);
    await store.loadHistory();
    const slow = hold();
    server.gates.push(slow.gate);
    const more = store.loadHistory(true);
    const refresh = store.loadHistory();
    slow.release();
    await Promise.all([more, refresh]);
    await vi.waitFor(() => expect(store.historyLoading()).toBe(false));
    const rows = ids(store);
    expect(rows).toHaveLength(74);
    expect(new Set(rows).size).toBe(74);
    const snapshots = new Set(rows.map((id) => id.split("-")[0]));
    expect(snapshots.size).toBe(1);
    expect(rows.map((id) => id.split("-r")[1])).toEqual(Array.from({ length: 74 }, (_, i) => String(i)));
  });

  it("resolves a refresh as applied even when the reissued Load more fails, and reports that failure itself", async () => {
    const { store, report } = setup();
    const server = journal(74);
    await store.loadHistory();
    const slow = hold();
    // Requests in order: the superseded Load more, the refresh's first page, then the reissued second page, which fails.
    server.gates.push(slow.gate, null, async () => { throw new Error("second page unavailable"); });
    const more = store.loadHistory(true);
    const refresh = store.loadHistory();
    slow.release();
    expect(await refresh).toBe(true);
    await more;
    await vi.waitFor(() => expect(report).toHaveBeenCalled());
    expect(store.historyTimeline()!.rows).toHaveLength(pageSize);
  });

  it("resets to the first page when the scope changes", async () => {
    const { store } = setup();
    const server = journal(74);
    await store.loadHistory();
    await store.loadHistory(true);
    expect(store.historyTimeline()!.rows).toHaveLength(74);
    store.setHistoryTicketInput("DEP-12");
    store.historyTicketChanged();
    await store.loadHistory();
    expect(server.requests.at(-1)!.ticket).toBe("DEP-12");
    expect(server.requests.at(-1)!.snapshot).toBeUndefined();
    expect(store.historyTimeline()!.rows).toHaveLength(3);
    store.clearHistoryTicket();
    await store.loadHistory();
    expect(store.historyTimeline()!.rows).toHaveLength(pageSize);
    expect(store.historyTimeline()!.nextOffset).toBe(pageSize);
  });

  it("does not re-issue a superseded Load more after the scope changed", async () => {
    const { store } = setup();
    const server = journal(74);
    await store.loadHistory();
    const slow = hold();
    server.gates.push(slow.gate);
    const more = store.loadHistory(true);
    store.setHistoryTicketInput("DEP-12");
    store.historyTicketChanged();
    const changed = store.loadHistory();
    slow.release();
    await Promise.all([more, changed]);
    expect(store.historyTimeline()!.rows).toHaveLength(3);
    expect(server.requests.filter((r) => r.offset)).toHaveLength(1);
  });
});
