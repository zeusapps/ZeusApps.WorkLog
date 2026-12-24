import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { primeLiveRevision } from "./app-live-test-helpers";
import { DashboardCoordinator } from "./dashboard-coordinator";
import { journalStore } from "./journal-server.testing";
import { attachCoordinator } from "./mount.testing";
import { AppStore } from "./state/app-store";
import { bumpNavigationEpoch, seed, setNow } from "./state/app-store.testing";
import { LiveSyncService } from "./state/live-sync";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

/** Accepts the zone and refreshes, which the shell does after it; the shell test checks that the shell does. */
async function acceptHistoryTimezone(coordinator: DashboardCoordinator, zone: string) {
  const store = TestBed.inject(AppStore);
  store.setHistoryTimezoneInput(zone);
  if (await store.acceptHistoryTimezone()) await coordinator.refreshData();
}

describe("Daily under live revisions", () => {
  function setup() {
    const served = journalStore();
    return { ...served, coordinator: attachCoordinator() };
  }

  it("uses one Daily read for the initial Snapshot, overlapping activation, and journal or digest revisions", async () => {
    const { store, server, coordinator } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    store.setReady(true);
    setNow(() => clock.now);
    seed({ view: "daily" });
    store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    let finishDaily!: (response: Response) => void;
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/daily") {
        server.calls.push({
          path: "/api/daily",
          method: options?.method ?? "GET",
          body: options?.body ? JSON.parse(options.body as string) : undefined,
        });
        return new Promise<Response>((resolve) => { finishDaily = resolve; });
      }
      return originalFetch(input, options);
    });
    const daily = { day: null, previousDay: null, nextDay: null, items: [], today: [] };
    const initial = {
      instance: "daily-startup-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };

    const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));
    const activation = coordinator.activateLiveScope(store.view());
    await Promise.resolve();
    expect(server.count("/api/daily")).toBe(1);
    finishDaily(Response.json(daily));
    await Promise.all([snapshot, activation]);

    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(AppStore).dailyData()?.digest).toEqual(daily);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");

    vi.mocked(globalThis.fetch).mockImplementation(originalFetch);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 6 });
    expect(server.count("/api/daily")).toBe(2);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 6, digests: 4 });
    expect(server.count("/api/daily")).toBe(3);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 7, digests: 5 });
    expect(server.count("/api/daily")).toBe(4);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });

  it("keeps Daily journal and digest revisions pending when the single Daily read fails", async () => {
    const { store, server } = setup();
    store.setReady(true);
    seed({ view: "daily" });
    store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/daily") return originalFetch(input, options);
      server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: undefined });
      return Promise.resolve(Response.json({ error: "Daily unavailable." }, { status: 503 }));
    });
    const initial = {
      instance: "daily-failure-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };

    await TestBed.inject(LiveSyncService).receiveRevision(initial);

    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("digests");
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    expect(TestBed.inject(AppStore).dailyData()).toBeNull();
  });

  it("does not publish a superseded Daily response while the latest selected day is pending", async () => {
    const { store, server, coordinator } = setup();
    store.setReady(true);
    seed({ view: "daily" });
    seed({ dailyDay: "2026-01-01" });
    store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const responses: Array<(response: Response) => void> = [];
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/daily") return originalFetch(input, options);
      server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return new Promise<Response>((resolve) => responses.push(resolve));
    });
    const initial = {
      instance: "daily-scope-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };
    const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));

    seed({ dailyDay: "2025-12-31" });
    bumpNavigationEpoch();
    const activation = coordinator.activateLiveScope(store.view());
    responses[0](Response.json({ day: "2026-01-01", previousDay: null, nextDay: null, items: [], today: [] }));
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(2));

    expect(TestBed.inject(AppStore).dailyDay()).toBe("2025-12-31");
    expect(TestBed.inject(AppStore).dailyData()).toBeNull();
    expect(TestBed.inject(AppStore).dailyLoading()).toBe(true);
    responses[1](Response.json({ day: "2025-12-31", previousDay: null, nextDay: null, items: [], today: [] }));
    await Promise.all([snapshot, activation]);

    expect(TestBed.inject(AppStore).dailyData()?.digest.day).toBe("2025-12-31");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });

  it.each(["timezone", "repositories", "local-day"] as const)(
    "keeps reconciliation pending until the latest Daily %s scope succeeds",
    async (scopeChange) => {
      const { store, server, coordinator } = setup();
      const clock = { now: new Date("2026-03-28T23:59:59.000Z") };
      store.setReady(true);
      setNow(() => clock.now);
      seed({ view: "daily" });
      seed({ dailyDay: "2026-03-25" });
      store.evaluateHistory();
      vi.spyOn(TestBed.inject(AppStore), "loadHistory").mockResolvedValue(true);
      vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
      vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
      TestBed.inject(LiveSyncService).liveConnection = {
        stop: async () => {},
        markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
        markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
        markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
      } as any;
      const responses: Array<(response: Response) => void> = [];
      const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
      vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
        if (String(input) !== "/api/daily") return originalFetch(input, options);
        server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
        return new Promise<Response>((resolve) => responses.push(resolve));
      });
      const initial = {
        instance: "daily-context-instance",
        catalog: 1,
        documents: 1,
        journal: 5,
        digests: 3,
        reads: 1,
        dirty: [],
      };
      const selectionEpoch = store.navigationEpoch();
      const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
      await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));

      let contextRefresh: Promise<unknown> = Promise.resolve();
      if (scopeChange === "timezone") {
        TestBed.inject(AppStore).setHistoryTimezoneInput("Europe/Warsaw");
        contextRefresh = acceptHistoryTimezone(coordinator, "Europe/Warsaw");
      } else if (scopeChange === "repositories") {
        seed({ selectedRepos: ["r"] });
        contextRefresh = coordinator.refreshData();
      } else {
        clock.now = new Date("2026-03-29T00:00:01.000Z");
        TestBed.inject(AppStore).reevaluateTime();
      }
      expect(store.navigationEpoch()).toBe(selectionEpoch);
      if (scopeChange === "timezone") await vi.waitFor(() => expect(store.timezone()).toBe("Europe/Warsaw"));
      expect(server.count("/api/daily")).toBe(1);
      responses[0](Response.json({ day: "2026-03-25", previousDay: null, nextDay: null, items: [], today: [] }));
      await vi.waitFor(() => expect(server.count("/api/daily")).toBe(2));

      expect(TestBed.inject(AppStore).dailyData()).toBeNull();
      expect(TestBed.inject(AppStore).dailyLoading()).toBe(true);
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("reconnecting");
      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).not.toEqual([]);
      if (scopeChange === "timezone") expect(server.calls.filter((call) => call.path === "/api/daily")[1].body.timezone).toBe("Europe/Warsaw");
      if (scopeChange === "repositories") expect(server.calls.filter((call) => call.path === "/api/daily")[1].body.repositories).toEqual(["r"]);

      responses[1](Response.json({ day: "2026-03-25", previousDay: null, nextDay: null, items: [], today: [] }));
      await Promise.all([snapshot, contextRefresh]);
      expect(TestBed.inject(AppStore).dailyData()?.digest.day).toBe("2026-03-25");
      expect(TestBed.inject(AppStore).dailyLoading()).toBe(false);
      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    },
  );

  it("drains the latest Daily scope after a stale error and keeps a current authorization failure real", async () => {
    const { store, server, coordinator } = setup();
    store.setReady(true);
    seed({ view: "daily" });
    seed({ dailyDay: "2026-01-01" });
    store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
      authorizationLost: vi.fn(),
    } as any;
    let failOld!: (response: Response) => void;
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/daily") return originalFetch(input, options);
      server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      if (server.count("/api/daily") === 1)
        return new Promise<Response>((resolve) => { failOld = resolve; });
      return Promise.resolve(Response.json({ error: "Latest authorization expired." }, { status: 401 }));
    });
    const initial = {
      instance: "daily-scope-error-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };
    const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));
    seed({ dailyDay: "2025-12-31" });
    bumpNavigationEpoch();
    const activation = coordinator.activateLiveScope(store.view());
    failOld(Response.json({ error: "Old day unavailable." }, { status: 503 }));
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(2));
    await Promise.all([snapshot, activation]);

    expect(TestBed.inject(AppStore).dailyData()).toBeNull();
    expect(store.error()).toContain("Latest authorization expired.");
    expect(store.error()).not.toContain("Old day unavailable.");
    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("digests");
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
  });

  it("loads Daily once when the active view changes after journal and digest updates", async () => {
    const { store, server, coordinator } = setup();
    store.setReady(true);
    seed({ view: "history" });
    store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadHistory").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const initial = primeLiveRevision();
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 2, digests: 2 });
    expect(server.count("/api/daily")).toBe(0);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);

    seed({ view: "daily" });
    await coordinator.activateLiveScope(store.view());

    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });
});
