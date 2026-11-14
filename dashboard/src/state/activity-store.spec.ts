import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Change, ChangeActivity } from "../models";
import { ActivityHost, ActivityStore } from "./activity-store";
import { CatalogStore } from "./catalog-store";
import { LiveSyncService } from "./live-sync";

const record = (change: string): ChangeActivity => ({
  repository: "r",
  change,
  firstAt: "2026-11-01T10:00:00Z",
  lastAt: "2026-11-02T10:00:00Z",
  lastStatus: "started",
});

function setup(overrides: Partial<ActivityHost> = {}) {
  const requests: unknown[] = [];
  let reply: ChangeActivity[] | Error = [record("a")];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, options) => {
    requests.push(JSON.parse(String((options as RequestInit).body)));
    if (reply instanceof Error) return Response.json({ error: reply.message }, { status: 500 });
    return Response.json(reply);
  });
  const host: ActivityHost = {
    joined: (_name, run) => run(() => Promise.resolve(false)),
    report: vi.fn(),
    historyOpen: () => false,
    loaded: vi.fn(),
    ...overrides,
  };
  const store = TestBed.inject(ActivityStore);
  store.attach(host);
  TestBed.inject(LiveSyncService).journalSnapshot = 1;
  return {
    store,
    host,
    requests,
    fail: (message: string) => { reply = new Error(message); },
    serve: (list: ChangeActivity[]) => { reply = list; },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("ActivityStore", () => {
  it("loads the activity of the selected repositories once per journal snapshot and selection", async () => {
    const { store, host, requests } = setup();
    expect(store.ready()).toBe(false);
    expect(await store.load()).toBe(true);
    expect(requests).toEqual([{ repositories: [] }]);
    expect(store.activity().map((a) => a.change)).toEqual(["a"]);
    expect(store.scope()).toBe("[]");
    expect(store.ready()).toBe(true);
    expect(host.loaded).toHaveBeenCalledTimes(1);

    await store.load();
    expect(requests).toHaveLength(1);

    TestBed.inject(LiveSyncService).journalSnapshot = 2;
    await store.load();
    expect(requests).toHaveLength(2);

    // Activity loaded for no selected repository (every repository) covers any selection.
    TestBed.inject(CatalogStore).selectedRepos.set(["r"]);
    expect(store.ready()).toBe(true);
    await store.load();
    expect(requests.at(-1)).toEqual({ repositories: ["r"] });
    expect(store.scope()).toBe(JSON.stringify(["r"]));
    expect(store.ready()).toBe(true);
    TestBed.inject(CatalogStore).selectedRepos.set(["x"]);
    expect(store.ready()).toBe(false);
  });

  it("does not load while History is open", async () => {
    const { store, requests } = setup({ historyOpen: () => true });
    expect(await store.load()).toBe(true);
    expect(requests).toEqual([]);
    expect(store.scope()).toBeNull();
  });

  it("reports a failed load, keeps the previous activity and retries the same key", async () => {
    const { store, host, requests, fail, serve } = setup();
    await store.load();
    TestBed.inject(LiveSyncService).journalSnapshot = 2;
    fail("boom");
    expect(await store.load()).toBe(false);
    expect(host.report).toHaveBeenCalledTimes(1);
    expect(store.activity().map((a) => a.change)).toEqual(["a"]);
    serve([record("b")]);
    expect(await store.load()).toBe(true);
    expect(store.activity().map((a) => a.change)).toEqual(["b"]);
    expect(requests).toHaveLength(3);
  });

  it("yields to the newest call when a newer load superseded this one", async () => {
    const newest = vi.fn().mockResolvedValue(true);
    const { store, host } = setup({ joined: (_name, run) => run(newest) });
    const first = store.load();
    TestBed.inject(LiveSyncService).journalSnapshot = 2;
    const second = store.load();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(newest).toHaveBeenCalledTimes(1);
    expect(host.loaded).toHaveBeenCalledTimes(1);
  });

  it("finds the latest activity of a change in its repositories", async () => {
    const { store, serve } = setup();
    serve([record("a"), { ...record("a"), lastAt: "2026-11-05T10:00:00Z" }, { ...record("a"), repository: "other" }]);
    await store.load();
    const change = { name: "a", repositories: ["r"] } as unknown as Change;
    expect(store.activityFor(change)?.lastAt).toBe("2026-11-05T10:00:00Z");
    expect(store.activityFor({ ...change, name: "zzz" })).toBeNull();
  });

  it("registers only its part of the journal view refresh and skips it while History is open", async () => {
    let history = false;
    const { store, requests } = setup({ historyOpen: () => history });
    const sync = TestBed.inject(LiveSyncService);
    sync.attach({ selectionEpoch: () => 0, now: () => new Date(), report: vi.fn(), authorizationLost: vi.fn(), authorizationRestored: vi.fn() });
    sync.register({ name: "journal-view", depends: ["journal"], scope: () => "scope", run: () => Promise.resolve(true) });
    store.registerRefresh();
    expect(await sync.runNow("journal-view")).toBe(true);
    expect(requests).toHaveLength(1);
    history = true;
    sync.journalSnapshot = 9;
    expect(await sync.runNow("journal-view")).toBe(true);
    expect(requests).toHaveLength(1);
  });
});
