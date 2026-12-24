import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dailyRouter, seedDaily, type DailyOptions } from "./daily-fixtures.testing";
import { primeLiveRevision, sendRevision } from "./app-live-test-helpers";
import { catalog } from "./live-fixtures.testing";
import { attachCoordinator, routerStub } from "./mount.testing";
import { AppStore } from "./state/app-store";
import { seed, seedCoordinatorDataLoaded, seedLiveSnapshot, setNow } from "./state/app-store.testing";
import { LiveSyncService } from "./state/live-sync";
import { journalStore } from "./journal-server.testing";

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("first launch before the first live revision (ORCH-023)", () => {
  const loaders = {
    ongoing: ["loadOngoing", "loadActivity"],
    history: ["loadHistory"],
    archive: ["loadActivity"],
    daily: ["loadOngoing", "loadActivity", "loadDaily"],
  } as const;
  function setup() {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
    const store = TestBed.inject(AppStore);
    seed({ catalog: catalog });
    store.setReady(true);
    return { store, coordinator: attachCoordinator() };
  }

  for (const view of ["ongoing", "history", "archive", "daily"] as const) {
    it(`loads the ${view} view on activation without waiting for a live revision`, async () => {
      const { store, coordinator } = setup();
      seed({ view: view });
      seedCoordinatorDataLoaded();
      const markReconciled = vi.fn();
      TestBed.inject(LiveSyncService).liveConnection = { stop: async () => {}, markReconciled, markPaused: vi.fn() } as never;
      const spies = (["loadOngoing", "loadActivity", "loadHistory", "loadDaily"] as const).map(
        (name) => [name, vi.spyOn(TestBed.inject(AppStore), name).mockResolvedValue(true)] as const,
      );
      expect(TestBed.inject(LiveSyncService).revisionTracker.desired()).toBeNull();

      await coordinator.activateLiveScope(store.view());

      for (const [name, spy] of spies)
        expect(spy.mock.calls.length > 0, `${name} for ${view}`).toBe(
          (loaders[view] as readonly string[]).includes(name),
        );
      // Live is only claimed by a reconciled live revision, never by this direct load.
      expect(markReconciled).not.toHaveBeenCalled();
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("connecting");
    });
  }

  it("shows Live only after the first revision has reconciled the visible data", async () => {
    const { store, coordinator } = setup();
    seedCoordinatorDataLoaded();
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as never;
    let finishOngoing!: (value: boolean) => void;
    const ongoing = vi
      .spyOn(TestBed.inject(AppStore), "loadOngoing")
      .mockImplementation(() => new Promise<boolean>((resolve) => { finishOngoing = resolve; }));
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadReviews").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadReadSummary").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "search").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "refreshCatalog").mockResolvedValue(true);

    const activation = coordinator.activateLiveScope(store.view());
    await vi.waitFor(() => expect(ongoing).toHaveBeenCalledTimes(1));
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("connecting");
    finishOngoing(true);
    await activation;
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("connecting");

    const revision = TestBed.inject(LiveSyncService).receiveRevision({
      instance: "i", catalog: 1, documents: 1, journal: 5, digests: 1, reads: 1, dirty: [],
    });
    await vi.waitFor(() => expect(ongoing).toHaveBeenCalledTimes(2));
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("reconnecting");
    finishOngoing(true);
    await revision;
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });
});

describe("Daily view navigation", () => {
  function setup(options: DailyOptions = {}) {
    const router = dailyRouter(options);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
    const seeded = seedDaily(options);
    const coordinator = attachCoordinator();
    return { ...seeded, router, coordinator };
  }

  it("refreshes with the data refresh while the Daily view is open, and not otherwise", async () => {
    const { coordinator, calls } = setup();
    seed({ view: "ongoing" });
    await coordinator.refreshData();
    expect(calls.some((c) => c.path === "/api/daily")).toBe(false);
    seed({ view: "daily" });
    await coordinator.refreshData();
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
  });

  it("reloads Daily when only the digest revision moved, and not for an unchanged vector", async () => {
    const { store, calls, served } = setup();
    seed({ view: "daily" });
    store.evaluateHistory();
    seedLiveSnapshot(3, 10);
    served.catalog = { ...served.catalog, digestRevision: 10 };
    primeLiveRevision( { journal: 3, digests: 10 });
    await TestBed.inject(LiveSyncService).receiveRevision(TestBed.inject(LiveSyncService).revisionTracker.desired()!);
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(0);
    served.catalog = { ...served.catalog, digestRevision: 11 };
    await sendRevision( { digests: 11, dirty: ["digests"] });
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    expect(calls.some((c) => c.path === "/api/timeline")).toBe(false);
    await TestBed.inject(LiveSyncService).receiveRevision(TestBed.inject(LiveSyncService).revisionTracker.desired()!);
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
  });
});

describe("live reconciliation over the journal server", () => {
  function setup() {
    const served = journalStore();
    return { ...served, coordinator: attachCoordinator() };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("settles the startup Snapshot and keeps duplicate checkpoints Live", async () => {
    const { store, server } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    store.setReady(true);
    setNow(() => clock.now);
    seed({ view: "history" });
    store.evaluateHistory();
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const initial = {
      instance: "startup-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 1,
      reads: 1,
      dirty: [],
    };

    await TestBed.inject(LiveSyncService).receiveRevision(initial);

    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).toBe(clock.now.toISOString());
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    const requestsAfterSnapshot = [...server.calls];
    await TestBed.inject(LiveSyncService).receiveRevision(initial);
    expect(server.calls).toEqual(requestsAfterSnapshot);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });

});
