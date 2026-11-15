import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Change, ChangeActivity } from "../models";
import { AppStore } from "./app-store";
import { seed } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";
import { NewestLoads } from "./newest-loads";

const record = (change: string): ChangeActivity => ({
  repository: "r",
  change,
  firstAt: "2026-11-01T10:00:00Z",
  lastAt: "2026-11-02T10:00:00Z",
  lastStatus: "started",
});

function setup() {
  const requests: unknown[] = [];
  let reply: ChangeActivity[] | Error = [record("a")];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, options) => {
    requests.push(JSON.parse(String((options as RequestInit).body)));
    if (reply instanceof Error) return Response.json({ error: reply.message }, { status: 500 });
    return Response.json(reply);
  });
  const report = vi.fn();
  TestBed.inject(NewestLoads).configure({ report, isDisposed: () => false });
  const store = TestBed.inject(AppStore);
  const arm = vi.fn();
  store.installArm(arm);
  TestBed.inject(LiveSyncService).journalSnapshot = 1;
  return {
    store,
    report,
    arm,
    requests,
    fail: (message: string) => { reply = new Error(message); },
    serve: (list: ChangeActivity[]) => { reply = list; },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withActivity", () => {
  it("loads the activity of the selected repositories once per journal snapshot and selection", async () => {
    const { store, arm, requests } = setup();
    expect(store.activityReady()).toBe(false);
    expect(await store.loadActivity()).toBe(true);
    expect(requests).toEqual([{ repositories: [] }]);
    expect(store.activity().map((a) => a.change)).toEqual(["a"]);
    expect(store.activityScope()).toBe("[]");
    expect(store.activityReady()).toBe(true);
    expect(arm).toHaveBeenCalledTimes(1);

    await store.loadActivity();
    expect(requests).toHaveLength(1);

    TestBed.inject(LiveSyncService).journalSnapshot = 2;
    await store.loadActivity();
    expect(requests).toHaveLength(2);

    // Activity loaded for no selected repository (every repository) covers any selection.
    store.selectRepositories(["r"]);
    expect(store.activityReady()).toBe(true);
    await store.loadActivity();
    expect(requests.at(-1)).toEqual({ repositories: ["r"] });
    expect(store.activityScope()).toBe(JSON.stringify(["r"]));
    expect(store.activityReady()).toBe(true);
    store.selectRepositories(["x"]);
    expect(store.activityReady()).toBe(false);
  });

  it("does not load while History is open", async () => {
    const { store, requests } = setup();
    store.navigated("history");
    expect(await store.loadActivity()).toBe(true);
    expect(requests).toEqual([]);
    expect(store.activityScope()).toBeNull();
  });

  it("reports a failed load, keeps the previous activity and retries the same key", async () => {
    const { store, report, requests, fail, serve } = setup();
    await store.loadActivity();
    TestBed.inject(LiveSyncService).journalSnapshot = 2;
    fail("boom");
    expect(await store.loadActivity()).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    expect(store.activity().map((a) => a.change)).toEqual(["a"]);
    serve([record("b")]);
    expect(await store.loadActivity()).toBe(true);
    expect(store.activity().map((a) => a.change)).toEqual(["b"]);
    expect(requests).toHaveLength(3);
  });

  it("yields to the newest call when a newer load superseded this one", async () => {
    const { store, arm } = setup();
    const first = store.loadActivity();
    TestBed.inject(LiveSyncService).journalSnapshot = 2;
    const second = store.loadActivity();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(arm).toHaveBeenCalledTimes(1);
  });

  it("finds the latest activity of a change in its repositories", async () => {
    const { store, serve } = setup();
    serve([record("a"), { ...record("a"), lastAt: "2026-11-05T10:00:00Z" }, { ...record("a"), repository: "other" }]);
    await store.loadActivity();
    const change = { name: "a", repositories: ["r"] } as unknown as Change;
    expect(store.activityFor(change)?.lastAt).toBe("2026-11-05T10:00:00Z");
    expect(store.activityFor({ ...change, name: "zzz" })).toBeNull();
  });

  it("registers its part of the journal-view refresh at creation and skips it while History is open", async () => {
    const { store, requests } = setup();
    const sync = TestBed.inject(LiveSyncService);
    // The other slots of the declared table belong to the shell: fill them so the job set is complete.
    const slot = (name: string, part: string, scope?: () => string | null) =>
      sync.register({ name, part, ...(scope ? { scope } : {}), run: () => Promise.resolve(true) });
    slot("catalog-and-reader", "shell", () => "s");
    slot("reviews", "shell", () => "s");
    slot("read-summary", "shell", () => "s");
    slot("open-read-baseline", "shell", () => "s");
    slot("search", "shell", () => "s");
    slot("journal-view", "view", () => "scope");
    slot("journal-view", "detail");
    slot("daily-digest", "shell", () => "s");
    expect(await sync.runNow("journal-view")).toBe(true);
    expect(requests).toHaveLength(1);
    store.navigated("history");
    sync.journalSnapshot = 9;
    expect(await sync.runNow("journal-view")).toBe(true);
    expect(requests).toHaveLength(1);
  });

  it("refuses a second owner for the activity part", () => {
    setup();
    expect(() => TestBed.inject(LiveSyncService).register({ name: "journal-view", part: "activity", run: () => Promise.resolve(true) })).toThrow();
  });
});
