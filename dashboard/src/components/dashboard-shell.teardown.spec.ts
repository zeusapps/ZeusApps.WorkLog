import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardCoordinator } from "../dashboard-coordinator";
import { sendRevision } from "../app-live-test-helpers";
import { mountJournalShell, timeline as journalTimeline } from "../journal-server.testing";
import type { Row } from "../models";
import { AppStore } from "../state/app-store";
import { seed } from "../state/app-store.testing";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("shell destruction", () => {
  it("invalidates a delayed History response when the application shell is destroyed", async () => {
    const { app, fixture } = mountJournalShell();
    app.store.setReady(true);
    app.store.evaluateHistory();
    let finish!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input) === "/api/timeline") return new Promise<Response>((resolve) => { finish = resolve; });
      return Response.json({});
    });
    const loading = app.store.loadHistory();
    expect(TestBed.inject(AppStore).historyLoading()).toBe(true);
    fixture.destroy();
    finish(Response.json(journalTimeline));
    expect(await loading).toBe(false);
    expect(TestBed.inject(AppStore).historyTimeline()).toBeNull();
  });

  it("cancels the debounce and prevents a delayed result from publishing after DashboardShell destruction", async () => {
    vi.useFakeTimers();
    const { fixture } = mountJournalShell();
    const store = TestBed.inject(AppStore);
    let finish!: (response: Response) => void;
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>((resolve) => { finish = resolve; }));
    store.setSearchText("needle");
    await vi.advanceTimersByTimeAsync(300);
    expect(fetch).toHaveBeenCalledTimes(1);
    fixture.destroy();
    finish(Response.json({ matches: [], limitReached: false, unavailable: [] }));
    await vi.waitFor(() => expect(store.searchLoading()).toBe(false));
    expect(store.searchResults()).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("releases foreground revision waiters and ignores a catalog response after destruction", async () => {
    const { app, server, fixture } = mountJournalShell();
    app.store.setReady(true);
    seed({ saving: true });
    let finishCatalog!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => String(input) === "/api/catalog"
      ? new Promise<Response>((resolve) => { finishCatalog = resolve; })
      : realFetch(input, options));
    const refresh = sendRevision( { catalog: 2, dirty: ["catalog"] });
    await vi.waitFor(() => expect(finishCatalog).toBeTypeOf("function"));
    expect(app.store.readerForegroundWaiters()).toBeGreaterThan(0);

    app.ngOnDestroy();
    finishCatalog(Response.json({ ...server.catalog, revision: "late" }));
    await refresh;

    expect(app.store.readerForegroundWaiters()).toBe(0);
    expect(app.store.catalog()?.revision).toBe(server.catalog.revision);
    expect(server.count("/api/reads/get")).toBe(0);
    fixture.destroy();
  });

  it("does not start or publish Ongoing work when startup resumes after shell destruction", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-28T12:00:00.000Z"));
    const { server, fixture } = mountJournalShell();
    const store = TestBed.inject(AppStore);
    let releaseState!: (response: Response) => void;
    const lateReads: { path: string; resolve: (response: Response) => void }[] = [];
    let stateHeld = false;
    let deferLateReads = false;
    let startupFinished = false;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      const path = String(input);
      const method = options?.method ?? "GET";
      const body = options?.body ? JSON.parse(options.body as string) : undefined;
      if (path === "/api/state" && method === "GET" && !stateHeld) {
        stateHeld = true;
        return new Promise<Response>((resolve) => { releaseState = resolve; });
      }
      if (deferLateReads && (path === "/api/timeline" || path === "/api/ongoing/unlinked")) {
        server.calls.push({ path, method, body });
        return new Promise<Response>((resolve) => lateReads.push({ path, resolve }));
      }
      return realFetch(input, options);
    });
    const lateRow: Row = {
      id: "after-destroy", repository: "r", title: "Late work", status: "in_progress", firstAt: "2026-10-27T10:00:00Z", startedAt: null,
      lastAt: "2026-10-27T10:00:00Z", elapsedSeconds: 0, activityDates: [], completionDates: [], resumedDates: [], changes: [], tickets: [],
      observationCount: 1, visibleCount: 1, clippedStart: false,
    };

    const starting = TestBed.inject(DashboardCoordinator).start().finally(() => { startupFinished = true; });
    await vi.waitFor(() => expect(releaseState).toBeTypeOf("function"));
    fixture.destroy();
    deferLateReads = true;
    releaseState(Response.json(server.state));
    while (!startupFinished || lateReads.length > 0) {
      await vi.waitFor(() => startupFinished || lateReads.length > 0);
      const pending = lateReads.splice(0);
      for (const request of pending) request.resolve(Response.json(
        request.path === "/api/timeline" ? { ...journalTimeline, rows: [lateRow] } : { snapshot: 1, entries: [], truncated: false },
      ));
    }
    await starting;

    expect(store.timeRefreshRunning()).toBe(false);
    const tickBeforeAdvance = store.tick();
    const callsBeforeAdvance = server.calls.length;
    await vi.advanceTimersByTimeAsync(60_001);
    expect(store.tick()).toBe(tickBeforeAdvance);
    expect(server.calls.length).toBe(callsBeforeAdvance);
    store.setTimezone("Europe/Warsaw");
    seed({ activity: [...store.activity()] });
    expect(store.timeRefreshRunning()).toBe(false);
    await vi.advanceTimersByTimeAsync(60_001);
    expect(store.tick()).toBe(tickBeforeAdvance);
    expect(server.calls.length).toBe(callsBeforeAdvance);

    expect(store.ongoing()).toEqual([]);
    expect(store.ongoingQuery()).toBeNull();
    expect(store.ongoingReady()).toBe(false);
    expect(store.ongoingLoading()).toBe(false);
    const requestsBeforeDisposedCall = server.count("/api/timeline") + server.count("/api/ongoing/unlinked");
    expect(await store.loadOngoing()).toBe(false);
    expect(server.count("/api/timeline") + server.count("/api/ongoing/unlinked")).toBe(requestsBeforeDisposedCall);
  });

  it("does not request an Ongoing next page or unlinked entries after destruction during page one", async () => {
    const { app, server, fixture } = mountJournalShell();
    app.store.setReady(true);
    server.calls.length = 0;
    let finishPage!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/timeline") return realFetch(input, options);
      server.calls.push({ path: "/api/timeline", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return new Promise<Response>((resolve) => { finishPage = resolve; });
    });
    const loading = app.store.loadOngoing();
    await vi.waitFor(() => expect(server.count("/api/timeline")).toBe(1));

    app.ngOnDestroy();
    finishPage(Response.json({ ...journalTimeline, nextOffset: 10 }));
    expect(await loading).toBe(false);

    expect(server.count("/api/timeline")).toBe(1);
    expect(server.count("/api/ongoing/unlinked")).toBe(0);
    fixture.destroy();
  });

  it("does not paginate or read unlinked entries after destruction during a later Ongoing page", async () => {
    const { app, server, fixture } = mountJournalShell();
    app.store.setReady(true);
    server.calls.length = 0;
    let finishSecondPage!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/timeline") return realFetch(input, options);
      const count = server.count("/api/timeline") + 1;
      server.calls.push({ path: "/api/timeline", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return count === 1
        ? Promise.resolve(Response.json({ ...journalTimeline, nextOffset: 10 }))
        : new Promise<Response>((resolve) => { finishSecondPage = resolve; });
    });
    const loading = app.store.loadOngoing();
    await vi.waitFor(() => expect(server.count("/api/timeline")).toBe(2));

    app.ngOnDestroy();
    finishSecondPage(Response.json({ ...journalTimeline, nextOffset: 20 }));
    expect(await loading).toBe(false);

    expect(server.count("/api/timeline")).toBe(2);
    expect(server.count("/api/ongoing/unlinked")).toBe(0);
    fixture.destroy();
  });
});
