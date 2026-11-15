import { TestBed } from "@angular/core/testing";
import { patchState } from "@ngrx/signals";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { clockSource, seed, setNow } from "./app-store.testing";
import { DASHBOARD_CLOCK } from "./with-clock";

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("AppStore state", () => {
  it("is protected: only the intents (or the test seam) can write it", () => {
    const store = TestBed.inject(AppStore);
    // Protection is a compile-time rule of the typings: this line fails to build when the state stops being protected.
    // @ts-expect-error the state of a signalStore is protected; only its own features may patch it
    const outside = () => patchState(store, { view: "history" });
    expect(outside).toBeTypeOf("function");
    // The seam is the one sanctioned way around it.
    seed({ view: "history" });
    expect(store.view()).toBe("history");
  });

  it("starts with the baseline defaults", () => {
    const store = TestBed.inject(AppStore);
    expect(store.view()).toBe("ongoing");
    expect(store.navigationEpoch()).toBe(0);
    expect(store.tick()).toBe(0);
    expect(store.timezone()).toBe("UTC");
    expect(store.catalog()).toBeNull();
    expect(store.selectedRepos()).toBeNull();
    expect(store.activity()).toEqual([]);
    expect(store.activityScope()).toBeNull();
  });
});

describe("withViewState", () => {
  it("moves the epoch and the view together in navigated, and only the epoch in invalidateNavigation", () => {
    const store = TestBed.inject(AppStore);
    store.navigated("daily");
    expect([store.view(), store.navigationEpoch()]).toEqual(["daily", 1]);
    store.navigated("daily");
    expect([store.view(), store.navigationEpoch()]).toEqual(["daily", 2]);
    store.invalidateNavigation();
    expect([store.view(), store.navigationEpoch()]).toEqual(["daily", 3]);
  });

  it("does not move the epoch when the view is seeded or the catalog changes", () => {
    const store = TestBed.inject(AppStore);
    seed({ view: "archive" });
    store.selectRepositories(["r"]);
    store.setTimezone("Europe/Warsaw");
    store.ticked();
    expect(store.navigationEpoch()).toBe(0);
  });

  it("derives whether History is open", () => {
    const store = TestBed.inject(AppStore);
    expect(store.historyOpen()).toBe(false);
    store.navigated("history");
    expect(store.historyOpen()).toBe(true);
    store.navigated("ongoing");
    expect(store.historyOpen()).toBe(false);
  });
});

describe("withClock", () => {
  it("counts ticks and reads the replaceable time source live", () => {
    const store = TestBed.inject(AppStore);
    store.ticked();
    store.ticked();
    expect(store.tick()).toBe(2);
    const first = new Date("2026-11-15T10:00:00Z");
    setNow(() => first);
    expect(store.now()).toBe(first);
    expect(TestBed.inject(DASHBOARD_CLOCK)).toBe(clockSource());
    const second = new Date("2026-11-15T11:00:00Z");
    setNow(() => second);
    expect(store.now()).toBe(second);
  });

  it("delegates arm to the installed timer function and ignores it before one is installed", () => {
    const store = TestBed.inject(AppStore);
    expect(() => store.arm()).not.toThrow();
    const timer = vi.fn();
    store.installArm(timer);
    store.arm();
    expect(timer).toHaveBeenCalledTimes(1);
  });

  it("refuses a second timer function: the shell installs it once", () => {
    const store = TestBed.inject(AppStore);
    const timer = vi.fn();
    store.installArm(timer);
    expect(() => store.installArm(vi.fn())).toThrow("The clock arm is already installed.");
    store.arm();
    expect(timer).toHaveBeenCalledTimes(1);
  });
});
