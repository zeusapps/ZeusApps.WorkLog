import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { DASHBOARD_CLOCK } from "./with-clock";
import { journalStore } from "../journal-server.testing";
import { registerPreferencesStub } from "../mount.testing";
import { primeLiveRevision } from "../app-live-test-helpers";
import { seed, setNow } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";

afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("withTimeRefresh", () => {
  it("starts only on request and keeps one bounded timer through repeated rearming", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T22:59:59.000Z"));
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    const clock = TestBed.inject(DASHBOARD_CLOCK);
    clock.now = () => new Date();
    const baseline = vi.getTimerCount();

    expect(store.timeRefreshRunning()).toBe(false);
    expect(vi.getTimerCount()).toBe(baseline);
    store.setTimezone("Europe/Warsaw");
    expect(store.nextTimeBoundary() - Date.now()).toBe(1_000);
    expect(vi.getTimerCount()).toBe(baseline);

    store.startTimeRefresh();
    expect(store.timeRefreshRunning()).toBe(true);
    expect(vi.getTimerCount()).toBe(baseline + 1);
    store.rearmTimeRefresh();
    store.rearmTimeRefresh();
    expect(vi.getTimerCount()).toBe(baseline + 1);
    expect(store.nextTimeBoundary() - Date.now()).toBe(1_000);
  });

  it("pauses and resumes once, and root destruction clears pending work", () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    const baseline = vi.getTimerCount();
    store.startTimeRefresh();
    expect(vi.getTimerCount()).toBe(baseline + 1);

    store.pauseTimeRefresh();
    expect(vi.getTimerCount()).toBe(baseline);
    store.resumeTimeRefresh();
    expect(vi.getTimerCount()).toBe(baseline + 1);
    store.resumeTimeRefresh();
    expect(vi.getTimerCount()).toBe(baseline + 1);

    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not rearm after application teardown", () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    const baseline = vi.getTimerCount();
    store.startTimeRefresh();
    expect(vi.getTimerCount()).toBe(baseline + 1);
    store.destroyTimeRefresh();
    expect(store.timeRefreshRunning()).toBe(false);
    expect(vi.getTimerCount()).toBe(baseline);

    store.setTimezone("Europe/Warsaw");
    store.startTimeRefresh();
    store.reevaluateTime();
    expect(vi.getTimerCount()).toBe(baseline);
  });
});

describe("time rollover over the journal server", () => {
  it("reevaluates relative History at Warsaw midnight after the 23-hour DST day without unrelated reads or writes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    const { store, server } = journalStore();
    registerPreferencesStub("/history");
    setNow(() => new Date());
    store.setTimezone("Europe/Warsaw");
    seed({ view: "history" });
    TestBed.inject(AppStore).selectHistoryPreset(7);
    store.setReady(true);
    store.evaluateHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-03-23", "2026-03-29"]);
    expect(TestBed.inject(AppStore).nextTimeBoundary() - Date.now()).toBe(23 * 60 * 60 * 1000);
    await store.loadHistory();
    TestBed.inject(AppStore).startTimeRefresh();
    server.calls.length = 0;

    vi.setSystemTime(new Date("2026-03-29T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    await vi.waitFor(() => expect(server.count("/api/timeline")).toBe(1));
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-03-24", "2026-03-30"]);
    expect(server.calls.map((call) => call.path)).toEqual(["/api/timeline"]);
    expect(server.count("/api/state", "PUT")).toBe(0);
    expect(store.error()).toBe("");

    TestBed.inject(AppStore).setHistoryFromInput("2026-03-01");
    TestBed.inject(AppStore).setHistoryToInput("2026-03-10");
    expect(TestBed.inject(AppStore).acceptHistoryDates()).toBe(true);
    store.evaluateHistory();
    TestBed.inject(AppStore).startTimeRefresh();
    server.calls.length = 0;
    vi.setSystemTime(new Date("2026-03-30T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    await Promise.resolve();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-03-01", "2026-03-10"]);
    expect(server.calls).toEqual([]);

    TestBed.inject(AppStore).focusHistoryDay("2026-03-12");
    store.evaluateHistory();
    TestBed.inject(AppStore).startTimeRefresh();
    vi.setSystemTime(new Date("2026-03-31T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    await Promise.resolve();
    expect(TestBed.inject(AppStore).historyFocusedDay()).toBe("2026-03-12");
    expect(server.calls).toEqual([]);
  });

  it("routes History rollovers through the final loader instance and keeps custom and focused ranges guarded", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    const { store, server } = journalStore();
    registerPreferencesStub("/history");
    setNow(() => new Date());
    store.setTimezone("Europe/Warsaw");
    seed({ view: "history" });
    store.selectHistoryPreset(7);
    store.setReady(true);
    store.evaluateHistory();
    const loadHistory = vi.spyOn(store, "loadHistory").mockResolvedValue(true);
    store.startTimeRefresh();
    server.calls.length = 0;

    vi.setSystemTime(new Date("2026-03-29T22:00:00.000Z"));
    store.reevaluateTime();
    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(server.calls).toEqual([]);
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-03-24", "2026-03-30"]);

    store.setHistoryFromInput("2026-03-01");
    store.setHistoryToInput("2026-03-10");
    expect(store.acceptHistoryDates()).toBe(true);
    store.evaluateHistory();
    store.startTimeRefresh();
    vi.setSystemTime(new Date("2026-03-30T22:00:00.000Z"));
    store.reevaluateTime();
    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(server.calls).toEqual([]);

    store.focusHistoryDay("2026-03-12");
    store.evaluateHistory();
    store.startTimeRefresh();
    vi.setSystemTime(new Date("2026-03-31T22:00:00.000Z"));
    store.reevaluateTime();
    expect(store.historyFocusedDay()).toBe("2026-03-12");
    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(server.calls).toEqual([]);
  });

  it("loads Daily for the new Warsaw day while retaining an explicitly selected past day", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-29T21:59:59.999Z"));
    const { store, server } = journalStore();
    registerPreferencesStub("/history");
    setNow(() => new Date());
    store.setTimezone("Europe/Warsaw");
    seed({ view: "daily" });
    seed({ dailyDay: "2026-03-25" });
    store.setReady(true);
    store.evaluateHistory();
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    primeLiveRevision();
    const dailyLine = (id: string, summary: string) => ({
      id,
      title: "Current work",
      repository: "r",
      tickets: [],
      changes: [],
      status: "in_progress",
      primary: {
        id: id + "-entry",
        repository: "r",
        change: null,
        status: "in_progress",
        summary,
        occurredAt: new Date().toISOString(),
        agent: null,
        branch: null,
        tickets: [],
      },
      others: [],
    });
    server.daily = {
      day: "2026-03-25",
      previousDay: "2026-03-24",
      nextDay: "2026-03-26",
      items: [],
      today: [dailyLine("today-before", "Before rollover")],
    };
    expect(await TestBed.inject(AppStore).refreshDaily()).toBe(true);
    expect(TestBed.inject(AppStore).dailyData()?.before).toBe("2026-03-28T23:00:00.000Z");
    expect(TestBed.inject(AppStore).dailyData()?.digest.today[0]?.primary.summary).toBe("Before rollover");
    const reloadDaily = store.refreshDaily.bind(store);
    const refreshDaily = vi.spyOn(store, "refreshDaily").mockImplementation((retryFailed) => reloadDaily(retryFailed));
    store.startTimeRefresh();
    server.calls.length = 0;

    server.daily = {
      ...server.daily,
      today: [dailyLine("today-after", "After rollover")],
    };
    vi.setSystemTime(new Date("2026-03-29T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refreshDaily).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(TestBed.inject(AppStore).dailyData()?.digest.today[0]?.id).toBe("today-after"));
    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(AppStore).dailyLoading()).toBe(false);
    expect(store.error()).toBe("");
    expect(TestBed.inject(AppStore).dailyData()?.before).toBe("2026-03-29T22:00:00.000Z");
    expect(TestBed.inject(AppStore).dailyDay()).toBe("2026-03-25");
    expect(server.calls.find((call) => call.path === "/api/daily")?.body).toEqual({
      before: "2026-03-29T22:00:00.000Z",
      timezone: "Europe/Warsaw",
      repositories: [],
      day: "2026-03-25",
    });
    expect(server.count("/api/catalog")).toBe(0);
    expect(server.count("/api/state", "PUT")).toBe(0);
    expect(server.calls.some((call) => call.path.includes("observations"))).toBe(false);
  });
});
