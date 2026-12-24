import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Row, Timeline } from "../models";
import { setNow, seed } from "./app-store.testing";
import { AppStore } from "./app-store";
import { linkCatalog } from "../fixtures.testing";
import type { Catalog } from "../models";
import { registerPreferencesStub } from "../mount.testing";
import { journalStore, puts, timeline as journalTimeline, stubLive, holdFirst } from "../journal-server.testing";
import { validTimezone } from "../range";
import { primeLiveRevision, sendRevision } from "../app-live-test-helpers";
import { LiveSyncService } from "./live-sync";

const page: Timeline = { snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } } as unknown as Timeline;

function setup() {
  TestBed.configureTestingModule({});
  setNow(() => new Date("2026-10-28T12:00:00Z"));
  const store = TestBed.inject(AppStore);
  const report = vi.spyOn(store, "reportError");
  const clearError = vi.spyOn(store, "clearError");
  store.evaluateHistory();
  return { store, report, clearError };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withHistory", () => {
  it("starts with the default range, evaluates it in the configured zone, and normalizes typed tickets", () => {
    const { store } = setup();
    seed({ timezone: "Europe/Warsaw" });
    expect(store.historyRange()).toEqual({ kind: "relative", days: 30 });
    store.evaluateHistory();
    expect([store.historyFrom(), store.historyTo(), store.historyEvaluatedDate()]).toEqual(["2026-09-29", "2026-10-28", "2026-10-28"]);
    store.setHistoryTicketInput("  DEP-12  ");
    expect(store.historyTicketChanged()).toBe(true);
    expect([store.historyTicketInput(), store.historyTicket()]).toEqual(["DEP-12", "DEP-12"]);
    expect(store.historyTicketChanged()).toBe(false);
  });

  it("retains the accepted range and effective bounds when date drafts are invalid", async () => {
    const { store } = setup();
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({ snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } }));
    store.restoreHistory({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-10" } }, "UTC");
    const before = [store.historyRange(), store.historyFrom(), store.historyTo()];
    store.setHistoryFromInput("2026-10-20");
    store.setHistoryToInput("2026-10-10");
    expect(store.acceptHistoryDates()).toBe(false);
    expect(store.historyRangeError()).toContain("From must not be after Through");
    expect([store.historyRange(), store.historyFrom(), store.historyTo()]).toEqual(before);
    expect(fetch).not.toHaveBeenCalled();
    // A later valid draft is accepted, clears the message and is queried once.
    store.setHistoryFromInput("2026-10-01");
    if (store.acceptHistoryDates()) await store.loadHistory();
    expect(store.historyRangeError()).toBe("");
    expect(store.historyRange()).toEqual({ kind: "custom", from: "2026-10-01", to: "2026-10-10" });
    expect(fetch.mock.calls.filter(([path]) => String(path) === "/api/timeline")).toHaveLength(1);
  });

  it("keeps focused-day state transient while preserving the remembered custom range", () => {
    const { store } = setup();
    store.restoreHistory({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-10" } }, "UTC");
    store.focusHistoryDay("2026-10-05");
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-10-05", "2026-10-05"]);
    expect(store.historyPreference()).toEqual({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-10" }, groupBy: "ticket", scale: "day" });
    store.clearHistoryDayFocus();
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-10-01", "2026-10-10"]);
  });

  it("projects timeline width, ticks, activity positions and clipped row spans from History state", async () => {
    const { store } = setup();
    await store.restoreHistory({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-30" } }, "UTC");
    expect(store.historyRangeDays()).toBe(30);
    expect(store.historyTimelineWidth()).toBe(840);
    expect(store.historyTicks()).toHaveLength(30);
    expect(store.historyTicks()[0]).toEqual({ date: "2026-10-01", left: 0, label: "1 Oct" });
    expect(store.historyPosition("2026-09-20")).toBe(0);
    expect(store.historyPosition("2026-11-01")).toBe(100);
    const row = { firstAt: "2026-09-28T10:00:00Z", lastAt: "2026-10-02T10:00:00Z" } as Row;
    expect(store.historySpanLeft(row)).toBe(0);
    expect(store.historySpanWidth(row)).toBeCloseTo(5, 3);
    store.setHistoryScale("week");
    expect(store.historyTimelineWidth()).toBe(640);
    expect(store.historyTicks().map((tick) => tick.date)).toEqual(["2026-10-01", "2026-10-08", "2026-10-15", "2026-10-22", "2026-10-29"]);
  });

  it("restores explicit timezone preferences after the server probe and omits an unchosen zone", async () => {
    const { store } = setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(page));
    await store.restoreHistory({ range: { kind: "relative", days: 7 } }, "UTC");
    expect(store.historyPreference()).not.toHaveProperty("timezone");
    await store.restoreHistory({ timezone: "Europe/Warsaw", ticket: " DEP-12 ", scale: "week" }, "UTC");
    expect(store.timezone()).toBe("Europe/Warsaw");
    expect(store.historyPreference()).toMatchObject({ timezone: "Europe/Warsaw", ticket: "DEP-12", scale: "week" });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("does not publish saved History state when timezone validation completes after session disposal", async () => {
    const { store } = setup();
    store.setTimezone("UTC");
    store.evaluateHistory();
    const before = [store.timezone(), store.historyRememberedTimezone(), store.historyTimezoneInput(), store.historyTicket(), store.historyGroupBy(), store.historyScale(), store.historyRange(), store.historyFrom(), store.historyTo(), store.historyEvaluatedDate()];
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    const fetch = vi.spyOn(globalThis, "fetch").mockReturnValue(pending);
    const restore = store.restoreHistory({ timezone: "Europe/Warsaw", ticket: "DEP-12", groupBy: "repository", scale: "week", range: { kind: "relative", days: 7 } }, "UTC");
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    store.disposeSession();
    finish(Response.json(page));
    await restore;
    expect([store.timezone(), store.historyRememberedTimezone(), store.historyTimezoneInput(), store.historyTicket(), store.historyGroupBy(), store.historyScale(), store.historyRange(), store.historyFrom(), store.historyTo(), store.historyEvaluatedDate()]).toEqual(before);
  });

  it("preserves configured-timezone fallback when the server rejects a saved timezone", async () => {
    const { store } = setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: "Unknown reporting timezone." }, { status: 400 }));
    await store.restoreHistory({ timezone: "Mars/Olympus", ticket: " DEP-12 ", scale: "week" }, "UTC");
    expect(store.timezone()).toBe("UTC");
    expect(store.historyRememberedTimezone()).toBeNull();
    expect(store.historyTimezoneInput()).toBe("UTC");
    expect(store.historyTicket()).toBe("DEP-12");
    expect(store.historyScale()).toBe("week");
  });

  it("clears the single host error on each History load and keeps the old result when a retry fails", async () => {
    const { store, report, clearError } = setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json(page)).mockResolvedValueOnce(Response.json({ error: "Journal unavailable." }, { status: 503 }));
    expect(await store.loadHistory()).toBe(true);
    const previous = store.historyTimeline();
    expect(await store.loadHistory()).toBe(false);
    expect(clearError).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledTimes(1);
    expect(store.historyTimeline()).toBe(previous);
  });
});

describe("History pagination across refreshes", () => {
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
  function customRange() {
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

  it("keeps every loaded row when a refresh follows Load more", async () => {
    const { store } = customRange();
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
    const { store } = customRange();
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
    const { store } = customRange();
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
    const { store, report } = customRange();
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
    const { store } = customRange();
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
    const { store } = customRange();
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

describe("History ticket filter", () => {
  function savedHistory() {
    seed({ catalog: linkCatalog() });
    const store = TestBed.inject(AppStore);
    store.setReady(true);
    registerPreferencesStub("/history");
    return store;
  }

  it("remembers the filter with the other History controls", async () => {
    const store = savedHistory();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    store.setHistoryTicketInput("DEP-12");
    expect(store.historyTicketChanged()).toBe(true);
    await store.persistPreferences();
    expect(store.preferences().history?.ticket).toBe("DEP-12");
    store.clearHistoryTicket();
    await store.persistPreferences();
    expect(store.preferences().history?.ticket).toBeUndefined();
  });
});

describe("the History range over the journal server", () => {
  it("rejects an invalid timezone inline without querying or remembering it", async () => {
    const { store, server } = journalStore();
    registerPreferencesStub("/history");
    store.setReady(true);
    store.evaluateHistory();
    await store.loadHistory();
    server.calls.length = 0;
    store.setHistoryTimezoneInput("Mars/Olympus");
    expect(await store.acceptHistoryTimezone()).toBe(false);
    expect(TestBed.inject(AppStore).historyTimezoneError()).toContain("Mars/Olympus");
    expect(store.timezone()).toBe("UTC");
    expect(server.calls).toHaveLength(0);
    await store.persistPreferences();
    expect(puts(server)[0].body.history).not.toHaveProperty("timezone");
  });

  it("keeps the previous zone, results and saved preferences when the server rejects a zone the browser accepts", async () => {
    const { store, server } = journalStore();
    registerPreferencesStub("/history");
    server.rejectedZones = ["+02:00"];
    expect(validTimezone("+02:00")).toBe(true);
    store.setReady(true);
    store.evaluateHistory();
    await store.loadHistory();
    const before = TestBed.inject(AppStore).historyTimeline();
    const historyQuery = store.historyQuery();
    server.calls.length = 0;
    store.setHistoryTimezoneInput("+02:00");
    expect(await store.acceptHistoryTimezone()).toBe(false);
    expect(TestBed.inject(AppStore).historyTimezoneError()).toContain("+02:00");
    expect(store.timezone()).toBe("UTC");
    expect(TestBed.inject(AppStore).historyTimeline()).toBe(before);
    expect(store.historyQuery()).toBe(historyQuery);
    expect(store.error()).toBe("");
    expect(server.calls.map((c) => c.path)).toEqual(["/api/timeline"]);
    await store.persistPreferences();
    expect(puts(server)[0].body.history).not.toHaveProperty("timezone");
    // A zone both sides accept is still remembered, and it clears the message.
    store.setHistoryTimezoneInput("Europe/Warsaw");
    await store.acceptHistoryTimezone();
    expect(TestBed.inject(AppStore).historyTimezoneError()).toBe("");
    await store.persistPreferences();
    expect(puts(server).at(-1)!.body.history.timezone).toBe("Europe/Warsaw");
  });

  it("keeps a focused day transient so the remembered range survives", async () => {
    const { store, server } = journalStore();
    registerPreferencesStub("/history");
    store.setReady(true);
    setNow(() => new Date("2026-10-27T12:00:00Z"));
    store.evaluateHistory();
    TestBed.inject(AppStore).selectHistoryPreset(90);
    await TestBed.inject(AppStore).loadHistory();
    TestBed.inject(AppStore).focusHistoryDay("2026-10-20");
    await TestBed.inject(AppStore).loadHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-10-20", "2026-10-20"]);
    await store.persistPreferences();
    expect(puts(server).at(-1)!.body.history.range).toEqual({ kind: "relative", days: 90 });
    expect(JSON.stringify(puts(server).at(-1)!.body)).not.toContain("2026-10-20");
    TestBed.inject(AppStore).clearHistoryDayFocus();
    await TestBed.inject(AppStore).loadHistory();
    expect(TestBed.inject(AppStore).historyFocusedDay()).toBeNull();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-07-30", "2026-10-27"]);
  });
});

describe("History refresh by live revisions", () => {
  it("keeps the journal revision pending when a live History reload is superseded by Load more (ANALYSIS-740)", async () => {
      const { store } = journalStore();
      const clock = { now: new Date("2026-10-27T10:00:00Z") };
      seed({ view: "history" });
      store.setReady(true);
      setNow(() => clock.now);
      store.evaluateHistory();
      await store.loadHistory();
      primeLiveRevision();
      stubLive();
      seed({ historyTimeline: { ...journalTimeline, nextOffset: 10 } });
      const held = holdFirst("/api/timeline");

      const refresh = sendRevision( { journal: 2, dirty: ["journal"] });
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      const more = store.loadHistory(true);
      held.release(Response.json({ ...journalTimeline, nextOffset: null }));
      await more;
      await refresh;

      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    });

  it("refreshes only the active History snapshot on journal changes", async () => {
    const { store, server } = journalStore();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    seed({ view: "history" });
    store.setReady(true);
    setNow(() => clock.now);
    store.evaluateHistory();
    await store.loadHistory();
    primeLiveRevision();
    server.calls.length = 0;
    await sendRevision( { journal: 2, dirty: ["journal"] });
    expect(server.count("/api/timeline")).toBe(1);
    expect(server.count("/api/ongoing/unlinked")).toBe(0);
    expect(server.count("/api/reviews")).toBe(0);
  });
});
