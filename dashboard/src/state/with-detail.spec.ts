import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Entry, Row } from "../models";
import { AppStore } from "./app-store";
import { seed } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";

const query = {
  from: "2026-10-01T00:00:00Z", to: "2026-10-31T23:59:59Z", timezone: "UTC", groupBy: "ticket",
  repositories: ["github.com/acme/api"], ticket: "DEP-12", snapshot: 41, offset: 0,
};
const row: Row = {
  id: "work-a", repository: "github.com/acme/api", title: "DEP-12", status: "in_progress",
  firstAt: "2026-10-27T10:00:00Z", startedAt: null, lastAt: "2026-10-27T11:00:00Z",
  elapsedSeconds: 3600, activityDates: ["2026-10-27"], completionDates: [], resumedDates: [],
  changes: ["extract-dashboard-reader"], tickets: [], observationCount: 2, visibleCount: 2, clippedStart: false,
};
const entry = (id: string, occurredAt: string): Entry => ({
  id, repository: row.repository, change: "extract-dashboard-reader", status: "in_progress",
  summary: id, occurredAt, agent: null, branch: null, tickets: [],
});
const unauthorized = () => Response.json({ error: "Unauthorized." }, { status: 401 });
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

afterEach(() => {
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withDetail", () => {
  it("retains the opening History query and snapshot through day filtering, paging, and Show all", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query, view: "history" });
    const bodies: Record<string, unknown>[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json(bodies.length === 1
        ? { entries: [entry("day", "2026-10-27T10:00:00Z")], total: 2, nextOffset: 1 }
        : { entries: [entry("later", "2026-10-26T10:00:00Z")], total: 2, nextOffset: null });
    });

    await store.openDetail(row, "2026-10-27", false);
    expect(store.detailSnapshot()).toBe(41);
    expect(store.visibleObservations().map((item) => item.id)).toEqual(["day"]);
    await store.moreObservations();
    expect(store.observations().map((item) => item.id)).toEqual(["day", "later"]);
    await store.showAllObservations();

    expect(bodies.map((body) => body["query"])).toEqual([query, query, query]);
    expect(bodies.map((body) => body["day"])).toEqual(["2026-10-27", "2026-10-27", null]);
    expect(store.detailQuery()).toEqual(query);
    expect(store.detailDay()).toBeNull();
  });

  it("opens from Ongoing with its snapshot and ignores a late page after close", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ ongoingQuery: { ...query, snapshot: 72, offset: 0 } });
    let finish!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => { finish = resolve; }));

    const pending = store.openDetail(row, undefined, true);
    expect(store.detailQuery()).toMatchObject({ snapshot: 72 });
    store.closeDetail();
    finish(Response.json({ entries: [entry("late", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    await pending;

    expect(store.detail()).toBeNull();
    expect(store.observations()).toEqual([]);
  });

  it("ignores an older item's first page after a newer item opens", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query });
    let finishOld!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const request = JSON.parse(String(init?.body)) as { id: string };
      return request.id === row.id
        ? new Promise((resolve) => { finishOld = resolve; })
        : Promise.resolve(Response.json({ entries: [entry("new", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    });

    const oldRequest = store.openDetail(row, undefined, false);
    await store.openDetail({ ...row, id: "work-b", title: "new" }, undefined, false);
    finishOld(Response.json({ entries: [entry("old", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    await oldRequest;

    expect(store.detail()?.id).toBe("work-b");
    expect(store.observations().map((item) => item.id)).toEqual(["new"]);
  });

  it("ignores a late paging page after close", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query });
    let finishPage!: (response: Response) => void;
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      calls++;
      return calls === 1
        ? Promise.resolve(Response.json({ entries: [entry("first", "2026-10-27T10:00:00Z")], total: 2, nextOffset: 1 }))
        : new Promise((resolve) => { finishPage = resolve; });
    });
    await store.openDetail(row, undefined, false);
    const paging = store.moreObservations();
    store.closeDetail();
    finishPage(Response.json({ entries: [entry("late", "2026-10-26T10:00:00Z")], total: 2, nextOffset: null }));
    await paging;
    expect(store.observations()).toEqual([]);
  });

  it("rejects stale live-refresh completion after disposal", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ view: "history", historyQuery: query, detail: row, detailQuery: query });
    let finishRefresh!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => { finishRefresh = resolve; }));

    const refresh = store.refreshDetail();
    store.disposeDetail();
    finishRefresh(Response.json({ entries: [entry("late-live", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    expect(await refresh).toBe(false);
    expect(store.detail()).toBeNull();
    expect(store.observations()).toEqual([]);
  });

  it("does not start shared copy feedback when observation copy paging becomes stale", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ detail: row, detailQuery: query, observations: [entry("first", "2026-10-27T10:00:00Z")], observationNext: 1, observationTotal: 2 });
    let finishPage!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => { finishPage = resolve; }));
    const copy = vi.spyOn(store, "copy").mockResolvedValue();

    const pending = store.copyMarkdown();
    store.closeDetail();
    finishPage(Response.json({ entries: [entry("late-copy", "2026-10-26T10:00:00Z")], total: 2, nextOffset: null }));
    await pending;

    expect(copy).not.toHaveBeenCalled();
  });

  it("bounds copied Markdown at 1,000 observations and delegates manual-copy feedback", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    const entries = Array.from({ length: 999 }, (_, index) => entry(String(index), "2026-10-27T10:00:00Z"));
    seed({ detail: row, detailQuery: query, observations: entries, observationNext: 999, observationTotal: 1001 });
    const bodies: Record<string, unknown>[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json({ entries: [entry("1000", "2026-10-27T10:00:00Z"), entry("1001", "2026-10-27T10:00:00Z")], total: 1001, nextOffset: null });
    });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("unavailable")) } });

    await store.copyMarkdown();

    expect(bodies[0]).toMatchObject({ query, id: row.id, day: null, offset: 999 });
    expect(store.manualCopy()?.title).toBe("Copy this Markdown");
    expect(store.manualCopy()?.text).toContain("truncated at 1,000 observations");
    expect(store.manualCopy()?.text).toContain("1000");
    expect(store.manualCopy()?.text).not.toContain("1001");
    expect(store.manualCopy()?.multiline).toBe(true);
  });

  it("suppresses clipboard feedback when copy finishes after detail closes", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ detail: row, detailQuery: query, observations: [entry("one", "2026-10-27T10:00:00Z")], observationTotal: 1 });
    let finish!: () => void;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(() => new Promise<void>((resolve) => { finish = resolve; })) },
    });

    const pending = store.copyMarkdown();
    await Promise.resolve();
    store.closeDetail();
    finish();
    await pending;

    expect(store.copyToast()).toBe("");
    expect(store.manualCopy()).toBeNull();
  });

  it.each(["success", "failure"] as const)("releases an invalidated copy during a live refresh %s without old cleanup clearing a newer copy", async (refreshResult) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({
      view: "history", historyQuery: query, detail: row, detailQuery: query,
      observations: [entry("first", "2026-10-27T10:00:00Z")], observationNext: 1, observationTotal: 3,
    });
    let finishOldCopy!: (response: Response) => void;
    let finishNewCopy!: (response: Response) => void;
    let pageCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { offset?: number };
      if (body.offset === undefined || body.offset === 0) {
        return refreshResult === "success"
          ? Response.json({ entries: [entry("fresh", "2026-10-27T10:00:00Z")], total: 3, nextOffset: 1 })
          : Response.json({ error: "refresh failed" }, { status: 500 });
      }
      pageCalls++;
      return new Promise((resolve) => {
        if (pageCalls === 1) finishOldCopy = resolve;
        else finishNewCopy = resolve;
      });
    });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } });

    const oldCopy = store.copyMarkdown();
    const refresh = store.refreshDetail();
    expect(await refresh).toBe(refreshResult === "success");
    expect(store.markdownBusy()).toBe(false);

    const newerCopy = store.copyMarkdown();
    expect(pageCalls).toBe(2);
    finishOldCopy(Response.json({ entries: [entry("old", "2026-10-27T10:00:00Z")], total: 3, nextOffset: null }));
    await oldCopy;
    expect(store.markdownBusy()).toBe(true);

    finishNewCopy(Response.json({ entries: [entry("new", "2026-10-27T10:00:00Z")], total: 3, nextOffset: null }));
    await newerCopy;
    expect(store.markdownBusy()).toBe(false);
  });

  it.each(["success", "failure"] as const)("keeps a newer copy busy when an invalidated clipboard write completes after a %s refresh", async (refreshResult) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({
      view: "history", historyQuery: query, detail: row, detailQuery: query,
      observations: [entry("first", "2026-10-27T10:00:00Z")], observationNext: null, observationTotal: 1,
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => refreshResult === "success"
      ? Response.json({ entries: [entry("fresh", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null })
      : Response.json({ error: "refresh failed" }, { status: 500 }));
    const writes: Array<() => void> = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(() => new Promise<void>((resolve) => { writes.push(resolve); })) },
    });

    const oldCopy = store.copyMarkdown();
    await vi.waitFor(() => expect(writes).toHaveLength(1));
    const refresh = store.refreshDetail();
    expect(await refresh).toBe(refreshResult === "success");
    expect(store.markdownBusy()).toBe(false);

    const newerCopy = store.copyMarkdown();
    await vi.waitFor(() => expect(writes).toHaveLength(2));
    writes[0]!();
    await oldCopy;
    expect(store.markdownBusy()).toBe(true);

    writes[1]!();
    await newerCopy;
    expect(store.markdownBusy()).toBe(false);
  });

  it.each(["close", "switch"] as const)("reports a stale initial-page 401 after detail %s while retaining newer state", async (action) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query });
    let finishOld!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const request = JSON.parse(String(init?.body)) as { id: string };
      return request.id === row.id
        ? new Promise((resolve) => { finishOld = resolve; })
        : Promise.resolve(Response.json({ entries: [entry("current", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    });
    const liveSync = TestBed.inject(LiveSyncService);

    const pending = store.openDetail(row, undefined, false);
    if (action === "close") store.closeDetail();
    else await store.openDetail({ ...row, id: "work-b", title: "new" }, undefined, false);
    finishOld(unauthorized());
    await pending;

    expect(liveSync.unauthorized()).toBe(true);
    if (action === "switch") {
      expect(store.detail()?.id).toBe("work-b");
      expect(store.observations().map((item) => item.id)).toEqual(["current"]);
    } else expect(store.detail()).toBeNull();
  });

  it.each(["close", "switch"] as const)("reports a paging 401 after detail %s", async (action) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query });
    let finishPage!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const request = JSON.parse(String(init?.body)) as { id: string; offset?: number };
      if (request.id === "work-b") return Promise.resolve(Response.json({ entries: [entry("current", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
      if (request.offset === 1) return new Promise((resolve) => { finishPage = resolve; });
      return Promise.resolve(Response.json({ entries: [entry("first", "2026-10-27T10:00:00Z")], total: 2, nextOffset: 1 }));
    });
    const liveSync = TestBed.inject(LiveSyncService);
    await store.openDetail(row, undefined, false);

    const paging = store.moreObservations();
    if (action === "close") store.closeDetail();
    else await store.openDetail({ ...row, id: "work-b", title: "new" }, undefined, false);
    finishPage(unauthorized());
    await paging;
    expect(liveSync.unauthorized()).toBe(true);
    if (action === "switch") {
      expect(store.detail()?.id).toBe("work-b");
      expect(store.observations().map((item) => item.id)).toEqual(["current"]);
    } else expect(store.detail()).toBeNull();

  });

  it.each(["initial", "page", "live-refresh", "copy"] as const)("suppresses a stale non-401 %s failure", async (operation) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query, view: "history" });
    let finish!: (response: Response) => void;
    const deferred = () => new Promise<Response>((resolve) => { finish = resolve; });
    if (operation === "initial") {
      vi.spyOn(globalThis, "fetch").mockImplementationOnce(deferred);
    } else if (operation === "page") {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ entries: [entry("first", "2026-10-27T10:00:00Z")], total: 2, nextOffset: 1 }))
        .mockImplementationOnce(deferred);
      await store.openDetail(row, undefined, false);
    } else {
      seed({ detail: row, detailQuery: query, observations: [entry("first", "2026-10-27T10:00:00Z")], observationNext: 1, observationTotal: 2 });
      vi.spyOn(globalThis, "fetch").mockImplementationOnce(deferred);
    }
    const liveSync = TestBed.inject(LiveSyncService);
    const pending = operation === "initial" ? store.openDetail(row, undefined, false)
      : operation === "page" ? store.moreObservations()
      : operation === "live-refresh" ? store.refreshDetail()
      : store.copyMarkdown();
    store.closeDetail();
    finish(Response.json({ error: "temporary" }, { status: 500 }));
    await pending;

    expect(liveSync.unauthorized()).toBe(false);
    expect(store.error()).toBe("");
    expect(store.detail()).toBeNull();
    expect(store.observations()).toEqual([]);
  });

  it("reports a live-refresh 401 superseded by a newer detail selection", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ view: "history", historyQuery: query, detail: row, detailQuery: query });
    let finishRefresh!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const request = JSON.parse(String(init?.body)) as { id: string };
      return request.id === row.id
        ? new Promise((resolve) => { finishRefresh = resolve; })
        : Promise.resolve(Response.json({ entries: [entry("new", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    });
    const liveSync = TestBed.inject(LiveSyncService);

    const pending = store.refreshDetail();
    await store.openDetail({ ...row, id: "work-b", title: "new" }, undefined, false);
    finishRefresh(unauthorized());
    await pending;

    expect(liveSync.unauthorized()).toBe(true);
    expect(store.detail()?.id).toBe("work-b");
    expect(store.observations().map((item) => item.id)).toEqual(["new"]);
  });

  it.each(["close", "switch"] as const)("reports a stale copy-pagination 401 after detail %s", async (action) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ detail: row, detailQuery: query, observations: [entry("first", "2026-10-27T10:00:00Z")], observationNext: 1, observationTotal: 2 });
    let finishCopy!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const request = JSON.parse(String(init?.body)) as { id: string };
      return request.id === row.id
        ? new Promise((resolve) => { finishCopy = resolve; })
        : Promise.resolve(Response.json({ entries: [entry("new", "2026-10-27T10:00:00Z")], total: 1, nextOffset: null }));
    });
    const liveSync = TestBed.inject(LiveSyncService);

    const pending = store.copyMarkdown();
    if (action === "close") store.closeDetail();
    else await store.openDetail({ ...row, id: "work-b", title: "new" }, undefined, false);
    finishCopy(unauthorized());
    await pending;

    expect(liveSync.unauthorized()).toBe(true);
    if (action === "switch") expect(store.detail()?.id).toBe("work-b");
    else expect(store.detail()).toBeNull();
  });

  it.each(["initial", "page", "live-refresh", "copy"] as const)("does not report a 401 when the detail feature is disposed during %s", async (operation) => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    seed({ historyQuery: query, view: "history" });
    let finish!: (response: Response) => void;
    const deferred = () => new Promise<Response>((resolve) => { finish = resolve; });
    if (operation === "initial") {
      vi.spyOn(globalThis, "fetch").mockImplementationOnce(deferred);
    } else if (operation === "page") {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ entries: [entry("first", "2026-10-27T10:00:00Z")], total: 2, nextOffset: 1 }))
        .mockImplementationOnce(deferred);
      await store.openDetail(row, undefined, false);
    } else {
      seed({ detail: row, detailQuery: query, observations: [entry("first", "2026-10-27T10:00:00Z")], observationNext: 1, observationTotal: 2 });
      vi.spyOn(globalThis, "fetch").mockImplementationOnce(deferred);
    }
    const liveSync = TestBed.inject(LiveSyncService);
    const pending = operation === "initial" ? store.openDetail(row, undefined, false)
      : operation === "page" ? store.moreObservations()
      : operation === "live-refresh" ? store.refreshDetail()
      : store.copyMarkdown();
    store.disposeDetail();
    finish(unauthorized());
    await pending;

    expect(liveSync.unauthorized()).toBe(false);
    expect(store.error()).toBe("");
    expect(store.detail()).toBeNull();
    expect(store.observations()).toEqual([]);
  });
});
