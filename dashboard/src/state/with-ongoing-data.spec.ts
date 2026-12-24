import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { AppStore } from "./app-store";
import { seed, setNow, clockSource } from "./app-store.testing";
import { demoCatalog } from "../fixtures.testing";
import { seedBoard, boardChanges } from "../board-fixtures.testing";
import { registerPreferencesStub } from "../mount.testing";
import { journalStore } from "../journal-server.testing";

const instant = new Date("2026-10-28T12:00:00.000Z");
const page = (snapshot: number, rows: unknown[] = [], nextOffset: number | null = null) => ({
  snapshot, rows, total: rows.length, nextOffset,
  insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] },
});

function setup() {
  TestBed.configureTestingModule({});
  const store = TestBed.inject(AppStore);
  const report = vi.spyOn(store, "reportError");
  setNow(() => instant);
  return { store, report };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withOngoingData", () => {
  it("keeps all timeline pages and unlinked work on the first snapshot before publishing", async () => {
    const { store } = setup();
    seed({ selectedRepos: ["r"] });
    const calls: { path: string; body?: Record<string, unknown> }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
      const path = String(input);
      const body = options?.body ? JSON.parse(options.body as string) : undefined;
      calls.push({ path, body });
      if (path === "/api/timeline" && body?.offset === undefined) return Response.json(page(41, [{ id: "first" }], 10));
      if (path === "/api/timeline") return Response.json(page(41, [{ id: "second" }]));
      return Response.json({ snapshot: 41, entries: [{ id: "adhoc" }], truncated: true });
    });

    expect(await store.loadOngoing()).toBe(true);
    expect(calls.map((call) => call.path)).toEqual(["/api/timeline", "/api/timeline", "/api/ongoing/unlinked"]);
    expect(calls[1].body).toMatchObject({ offset: 10, snapshot: 41, repositories: ["r"] });
    expect(calls[2].body).toMatchObject({ snapshot: 41, repositories: ["r"] });
    expect(store.ongoing()).toEqual([{ id: "first" }, { id: "second" }]);
    expect(store.unlinked()).toEqual([{ id: "adhoc" }]);
    expect(store.unlinkedTruncated()).toBe(true);
    expect(store.ongoingQuery()?.snapshot).toBe(41);
    expect(store.ongoingReady()).toBe(true);
  });

  it("retains the previous readable snapshot when the final unlinked read fails", async () => {
    const { store, report } = setup();
    seed({ ongoing: [{ id: "prior" } as never], unlinked: [{ id: "prior-unlinked" } as never], ongoingScope: "[]" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      String(input) === "/api/timeline"
        ? Response.json(page(42, [{ id: "new" }]))
        : Response.json({ error: "Unavailable" }, { status: 500 }),
    );

    expect(await store.loadOngoing()).toBe(false);
    expect(store.ongoing()).toEqual([{ id: "prior" }]);
    expect(store.unlinked()).toEqual([{ id: "prior-unlinked" }]);
    expect(store.ongoingScope()).toBe("[]");
    expect(report).toHaveBeenCalledTimes(1);
  });

  it("joins superseded loads and still reports a superseded authorization failure", async () => {
    const { store, report } = setup();
    let releaseFirst!: (response: Response) => void;
    let first = true;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input) !== "/api/timeline") return Promise.resolve(Response.json({ entries: [], truncated: false }));
      if (first) {
        first = false;
        return new Promise<Response>((resolve) => { releaseFirst = resolve; });
      }
      return Promise.resolve(Response.json(page(43)));
    });

    const stale = store.loadOngoing();
    await vi.waitFor(() => expect(releaseFirst).toBeTypeOf("function"));
    seed({ selectedRepos: ["r"] });
    const current = store.loadOngoing();
    expect(await current).toBe(true);
    releaseFirst(Response.json({ error: "Unauthorized." }, { status: 401 }));
    expect(await stale).toBe(false);
    expect(report.mock.calls[0]?.[0]).toBeInstanceOf(ApiError);
    expect((report.mock.calls[0]?.[0] as ApiError).status).toBe(401);
  });

  it("does not cancel an in-flight Ongoing load when the view changes", async () => {
    const { store } = setup();
    let releasePage!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input) === "/api/timeline") return new Promise<Response>((resolve) => { releasePage = resolve; });
      return Promise.resolve(Response.json({ entries: [], truncated: false }));
    });
    const loading = store.loadOngoing();
    await vi.waitFor(() => expect(releasePage).toBeTypeOf("function"));
    store.navigated("daily");
    releasePage(Response.json(page(44, [{ id: "still-current" }])));

    expect(await loading).toBe(true);
    expect(store.ongoing()).toEqual([{ id: "still-current" }]);
  });

  it("invalidates a pending load when the root store is destroyed", async () => {
    const { store } = setup();
    let releasePage!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (String(input) === "/api/timeline") return new Promise<Response>((resolve) => { releasePage = resolve; });
      return Promise.resolve(Response.json({ entries: [], truncated: false }));
    });
    const loading = store.loadOngoing();
    await vi.waitFor(() => expect(releasePage).toBeTypeOf("function"));
    TestBed.resetTestingModule();
    releasePage(Response.json(page(45, [{ id: "must-not-publish" }])));

    expect(await loading).toBe(false);
    expect(store.ongoing()).toEqual([]);
  });

  it("still reports an authorization error from a request pending at disposal", async () => {
    const { store, report } = setup();
    let releasePage!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>((resolve) => { releasePage = resolve; }));
    const loading = store.loadOngoing();
    await vi.waitFor(() => expect(releasePage).toBeTypeOf("function"));
    store.disposeOngoing();
    releasePage(Response.json({ error: "Unauthorized." }, { status: 401 }));

    expect(await loading).toBe(false);
    expect(report.mock.calls[0]?.[0]).toBeInstanceOf(ApiError);
    expect((report.mock.calls[0]?.[0] as ApiError).status).toBe(401);
  });

  it("rejects a new load after the root store is destroyed", async () => {
    const { store } = setup();
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(page(46)));
    TestBed.resetTestingModule();

    expect(await store.loadOngoing()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps view controls and applies reorder intents by card key", () => {
    const { store } = setup();
    const change = (name: string) => ({
      sourceId: "s", name, directoryName: name, variant: name, archived: false, archivedOn: null,
      repositories: ["r"], documents: [], completedTasks: 1, totalTasks: 5, error: null,
    });
    seed({
      catalog: { repositories: [{ id: "r", label: "R" }], sources: [], changes: [change("a"), change("b")], launchRepository: "r", revision: "1", notices: [], journalSnapshot: 1 },
      activity: [{ repository: "r", change: "a", firstAt: "2026-10-27T00:00:00Z", lastAt: "2026-10-27T00:00:00Z", lastStatus: "in_progress" }, { repository: "r", change: "b", firstAt: "2026-10-26T00:00:00Z", lastAt: "2026-10-26T00:00:00Z", lastStatus: "in_progress" }],
      activityScope: "[]",
    });
    store.setBoardFilter("a");
    store.setInboxScope("all");
    store.toggleExpanded("adhoc:a");
    store.navigated("daily");

    expect(store.ongoingReady()).toBe(false);
    expect(store.boardShown()).toBe(1);
    expect(store.boardTotal()).toBe(2);
    expect(store.inboxScope()).toBe("all");
    expect(store.isExpanded("adhoc:a")).toBe(true);
    store.setBoardFilter("");
    expect(store.moveBoardCard("change:r/a", "down")).toEqual(["change:r/b", "change:r/a"]);
  });
});

describe("Angular workspace behavior", () => {
  it("scopes active changes without manufacturing journal activity", () => {
    const { store } = setup();
    seed({ catalog: demoCatalog() });
    expect(store.activeChanges()).toHaveLength(1);
    seed({ selectedRepos: ["other"] });
    expect(store.activeChanges()).toHaveLength(0);
  });
});

describe("loading and saving", () => {
  function boardData() {
    TestBed.configureTestingModule({});
    return seedBoard(boardChanges());
  }

  it("loads a 7-day window and the unlinked observations under the timeline's snapshot", async () => {
    const { store, calls } = boardData();
    vi.spyOn(clockSource(), "now");
    await store.loadOngoing();
    const timeline = calls.find((c) => c.path === "/api/timeline")!.body;
    expect((Date.parse(timeline.to) - Date.parse(timeline.from)) / 86400000).toBeCloseTo(7, 3);
    const unlinked = calls.find((c) => c.path === "/api/ongoing/unlinked")!.body;
    expect(unlinked).toEqual({ repositories: [], from: timeline.from, to: timeline.to, snapshot: 7 });
  });
});

describe("Ongoing cards as time passes", () => {
  it("expires an Ongoing card exactly seven days after its last recorded instant without REST reads", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-10-07T23:59:59.999Z");
    vi.setSystemTime(start);
    const { store, server } = journalStore();
    registerPreferencesStub();
    setNow(() => new Date());
    store.setReady(true);
    seed({ unlinked: [{
      id: "entry",
      repository: "r",
      change: null,
      status: "in_progress",
      summary: "Small task",
      occurredAt: "2026-10-01T00:00:00.000Z",
      agent: null,
      branch: null,
      tickets: [],
    }] , ongoingScope: "[]" });
    store.evaluateHistory();
    expect(store.fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(true);
    TestBed.inject(AppStore).startTimeRefresh();
    await vi.advanceTimersByTimeAsync(1);
    expect(store.fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(false);
    expect(server.calls).toEqual([]);
  });

  it("schedules quiet state by selected-zone calendar day and keeps explicit History dates unchanged", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T22:59:59.999Z"));
    const { store, server } = journalStore();
    registerPreferencesStub();
    setNow(() => new Date());
    store.setTimezone("Europe/Warsaw");
    store.setReady(true);
    seed({ activity: [{ repository: "r", change: "demo", firstAt: "2026-10-23T12:00:00.000Z", lastAt: "2026-10-23T12:00:00.000Z", lastStatus: "in_progress" }] });
    seed({ activityScope: "[]" });
    store.evaluateHistory();
    const card = store.fullBoard().in_progress.find((item) => item.kind === "change")!;
    expect(store.quiet(card)).toBe(false);
    TestBed.inject(AppStore).startTimeRefresh();
    await vi.advanceTimersByTimeAsync(1);
    expect(store.quiet(card)).toBe(true);
    expect(server.calls).toEqual([]);

    seed({ view: "history" });
    TestBed.inject(AppStore).setHistoryFromInput("2026-10-01");
    TestBed.inject(AppStore).setHistoryToInput("2026-10-03");
    expect(TestBed.inject(AppStore).acceptHistoryDates()).toBe(true);
    store.evaluateHistory();
    const loadHistory = vi.spyOn(TestBed.inject(AppStore), "loadHistory").mockResolvedValue(true);
    const fixed = [TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()];
    vi.setSystemTime(new Date("2026-11-07T00:10:00Z"));
    TestBed.inject(AppStore).reevaluateTime();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(fixed);
    expect(loadHistory).not.toHaveBeenCalled();
  });
});
