import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DailyDigest } from "../models";
import { AppStore } from "./app-store";
import { seed, setNow } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";
import { dailyRouter, seedDaily, todayStart } from "../daily-fixtures.testing";

const digest = (day: string | null): DailyDigest => ({ day, previousDay: null, nextDay: null, items: [], today: [] });

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((r) => (resolve = r));
  return { promise, resolve };
}

function setup(respond: (body: any, call: number) => Promise<Response> | Response = () => Response.json(digest("2026-11-14"))) {
  const bodies: any[] = [];
  const order: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, init) => {
    const body = JSON.parse(String((init as RequestInit).body));
    bodies.push(body);
    order.push("fetch");
    return respond(body, bodies.length);
  });
  // What the user would already see when the navigation starts: the day is cleared and the notice is set before it.
  const navigate = vi.fn(async () => {
    const store = TestBed.inject(AppStore);
    order.push("navigate(day=" + store.dailyDay() + ", notice=" + store.notice() + ")");
    return true;
  });
  TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: { navigate } }] });
  setNow(() => new Date("2026-11-15T12:00:00Z"));
  const store = TestBed.inject(AppStore);
  const report = vi.spyOn(store, "reportError");
  return { store, bodies, order, navigate, report, sync: TestBed.inject(LiveSyncService) };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withDaily", () => {
  it("builds the scope string exactly as the shell did", () => {
    const { store } = setup();
    expect(store.dailyScope()).toBe("latest:null:UTC:2026-11-15:0");
    seed({ dailyDay: "2026-11-10", selectedRepos: ["a", "b"], timezone: "Europe/Warsaw", navigationEpoch: 3 });
    expect(store.dailyScope()).toBe('2026-11-10:["a","b"]:Europe/Warsaw:2026-11-15:3');
    setNow(() => new Date("2026-11-15T23:30:00Z"));
    expect(store.dailyScope()).toBe('2026-11-10:["a","b"]:Europe/Warsaw:2026-11-16:3');
  });

  it("requests the digest with the start of today, the zone, the selection and the day", async () => {
    const { store, bodies } = setup();
    seed({ dailyDay: "2026-11-10", selectedRepos: ["a"] });
    expect(await store.loadDaily()).toBe(true);
    expect(bodies).toEqual([{ before: "2026-11-15T00:00:00.000Z", timezone: "UTC", repositories: ["a"], day: "2026-11-10" }]);
    expect(store.dailyData()?.digest.day).toBe("2026-11-14");
    expect(store.dailyLoading()).toBe(false);
    // Without a selected day the body names none.
    seed({ dailyDay: null, selectedRepos: [] });
    await store.loadDaily();
    expect(bodies[1]).toEqual({ before: "2026-11-15T00:00:00.000Z", timezone: "UTC", repositories: [] });
  });

  it("lets the newest load win: a superseded load publishes nothing and fails", async () => {
    const first = deferredResponse();
    const second = deferredResponse();
    const replies = [first, second];
    const { store } = setup((_body, call) => replies[call - 1].promise);
    const older = store.loadDaily();
    const newer = store.loadDaily();
    second.resolve(Response.json(digest("new")));
    expect(await newer).toBe(true);
    first.resolve(Response.json(digest("old")));
    expect(await older).toBe(false);
    expect(store.dailyData()?.digest.day).toBe("new");
    expect(store.dailyLoading()).toBe(false);
  });

  it("publishes nothing and reports success when the scope moved while loading", async () => {
    const reply = deferredResponse();
    const { store } = setup(() => reply.promise);
    const load = store.loadDaily();
    store.navigated("daily");
    reply.resolve(Response.json(digest("late")));
    expect(await load).toBe(true);
    expect(store.dailyData()).toBeNull();
  });

  it("falls back to the last recorded day in the baseline order: clear the day, notify, navigate, then reload", async () => {
    const { store, order, navigate, bodies } = setup((body) =>
      body.day ? Response.json({ error: "day must be earlier than the current local date." }, { status: 400 }) : Response.json(digest("2026-11-14")),
    );
    seed({ dailyDay: "2026-11-15" });
    expect(await store.loadDaily()).toBe(true);
    expect(store.dailyDay()).toBeNull();
    expect(order).toEqual(["fetch", "navigate(day=null, notice=That day is not available. Showing the last recorded day.)", "fetch"]);
    expect(navigate).toHaveBeenCalledWith(["/daily"], { replaceUrl: true });
    expect(bodies[1]).not.toHaveProperty("day");
    expect(store.dailyData()?.digest.day).toBe("2026-11-14");
  });

  it("reports a 401 and any other error, and keeps the previous digest", async () => {
    let status = 401;
    const { store, report } = setup((_body, call) => (call === 1 ? Response.json(digest("kept")) : Response.json({ error: "no" }, { status })));
    await store.loadDaily();
    expect(await store.loadDaily()).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    status = 500;
    expect(await store.loadDaily()).toBe(false);
    expect(report).toHaveBeenCalledTimes(2);
    expect(store.dailyData()?.digest.day).toBe("kept");
  });

  it("clears the loading flag in finally only for the current load, and only when the scope is current or nothing newer is queued", async () => {
    const reply = deferredResponse();
    const { store, sync } = setup(() => reply.promise);
    const dirty = vi.spyOn(sync, "dirty").mockReturnValue(true);
    const load = store.loadDaily();
    expect(store.dailyLoading()).toBe(true);
    // The scope moved and the job has newer work queued: the flag stays for that work to clear.
    store.navigated("daily");
    reply.resolve(Response.json(digest("x")));
    await load;
    expect(store.dailyLoading()).toBe(true);
    // Nothing is queued any more: the next completed load clears it.
    dirty.mockReturnValue(false);
    const another = deferredResponse();
    vi.mocked(globalThis.fetch).mockImplementation(async () => another.promise);
    const next = store.loadDaily();
    another.resolve(Response.json(digest("y")));
    await next;
    expect(store.dailyLoading()).toBe(false);
  });

  it("routes to a day and says whether the view or the day changed", () => {
    const { store } = setup();
    expect(store.dailyRouted("2026-11-10", "ongoing")).toBe(true);
    expect(store.dailyRouted("2026-11-10", "daily")).toBe(false);
    expect(store.dailyRouted(null, "daily")).toBe(true);
    expect(store.dailyDay()).toBeNull();
  });

  it("normalizes and restores the remembered format and links choice", () => {
    const { store } = setup();
    expect(store.dailyFormat()).toBe("text");
    expect(store.dailyLinks()).toBe(false);
    store.setDailyFormat("html");
    expect(store.dailyFormat()).toBe("text");
    store.setDailyFormat("markdown");
    store.setDailyLinks(true);
    expect([store.dailyFormat(), store.dailyLinks()]).toEqual(["markdown", true]);
    store.restoreDaily(undefined);
    expect([store.dailyFormat(), store.dailyLinks()]).toEqual(["text", false]);
    store.restoreDaily({ format: "markdown", links: true });
    expect([store.dailyFormat(), store.dailyLinks()]).toEqual(["markdown", true]);
  });

  it("registers the daily-digest part: it applies only while Daily is the view and runs the load", async () => {
    const { store, sync, bodies } = setup();
    store.navigated("daily");
    expect(await sync.runNow("daily-digest")).toBe(true);
    expect(bodies).toHaveLength(1);
    expect(await store.refreshDaily()).toBe(true);
    expect(bodies).toHaveLength(2);
    store.navigated("ongoing");
    expect(await store.refreshDaily()).toBe(true);
    expect(await store.guardedDaily()).toBe(true);
    expect(bodies).toHaveLength(2);
  });
});

describe("Daily view navigation", () => {
  it("asks for the new day's digest after the date rolls over", async () => {
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: dailyRouter() }] });
    const { calls } = seedDaily();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    setNow(() => new Date("2026-10-29T08:00:00Z"));
    await TestBed.inject(AppStore).loadDaily();
    const bodies = calls.filter((c) => c.path === "/api/daily").map((c) => c.body.before);
    expect(bodies).toEqual([todayStart, "2026-10-29T00:00:00.000Z"]);
  });
});
