import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { DASHBOARD_CLOCK } from "./with-clock";

describe("withTimeRefresh", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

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
