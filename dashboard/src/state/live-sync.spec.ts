import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveConnectionController } from "../live-connection";
import { RefreshQueue, revisionToken } from "../live-updates";
import type { RevisionSnapshot } from "../live-updates";
import { AppStore } from "./app-store";
import { LiveSyncHost, LiveSyncService, reconnectingGraceMs } from "./live-sync";
import { REFRESH_JOBS, RefreshJobDeclaration, refreshJobs } from "./refresh-jobs";
import { DASHBOARD_CLOCK } from "./with-clock";
import { Router } from "@angular/router";
import { routerStub } from "../mount.testing";
import { catalog, stubLoaders, fakeLive } from "../live-fixtures.testing";
import { seed } from "./app-store.testing";

const snapshot = (patch: Partial<RevisionSnapshot> = {}): RevisionSnapshot => ({
  instance: "i", catalog: 1, documents: 1, journal: 1, digests: 1, reads: 1, dirty: [], ...patch,
});

const single = (name: string, depends: RefreshJobDeclaration["depends"] = ["journal"]): RefreshJobDeclaration => ({ name, depends, parts: ["main"] });

/** The service under a declared table of its own, with a stand-in for the store's navigation epoch and a fixed clock. */
function setup(jobs: readonly RefreshJobDeclaration[] = [single("job")]) {
  const epoch = signal(0);
  TestBed.configureTestingModule({
    providers: [
      { provide: REFRESH_JOBS, useValue: jobs },
      { provide: AppStore, useValue: { navigationEpoch: epoch } },
      { provide: DASHBOARD_CLOCK, useValue: { now: () => new Date("2026-11-14T10:00:00Z") } },
    ],
  });
  const host: LiveSyncHost & { bump(): void; selectionEpoch(): number } = {
    report: vi.fn(),
    authorizationLost: vi.fn(),
    authorizationRestored: vi.fn(),
    bump: () => epoch.update((value) => value + 1),
    selectionEpoch: () => epoch(),
  };
  const sync = TestBed.inject(LiveSyncService);
  sync.attach(host);
  return { sync, host };
}

type Registration = Parameters<LiveSyncService["register"]>[0];
const part = (sync: LiveSyncService, registration: Omit<Registration, "part"> & { part?: string }) =>
  sync.register({ part: "main", ...registration });

beforeEach(() => {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("LiveSyncService refresh registrations", () => {
  it("queues the jobs whose domains moved in declared order, whatever the registration order, with the token each one builds", async () => {
    const queue = vi.spyOn(RefreshQueue.prototype, "enqueue");
    const { sync } = setup([single("first", ["catalog"]), single("second", ["journal"]), single("third", ["catalog", "reads"])]);
    const ran: string[] = [];
    const job = (name: string, scope: string) => part(sync, { name, scope: () => scope, run: async () => { ran.push(name); return true; } });
    job("third", "c");
    job("first", "a");
    job("second", "b");

    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(true);
    expect(ran).toEqual(["first", "second", "third"]);
    // One scoped part: the token is the revision token, a colon and the segment, byte for byte.
    expect(queue.mock.calls.map((call) => call[0] + "=" + call[1])).toEqual([
      "first=" + revisionToken(snapshot(), ["catalog"]) + ":a",
      "second=" + revisionToken(snapshot(), ["journal"]) + ":b",
      "third=" + revisionToken(snapshot(), ["catalog", "reads"]) + ":c",
    ]);

    ran.length = 0;
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2 }), false)).toBe(true);
    expect(ran).toEqual(["second"]);

    ran.length = 0;
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2, reads: 2 }), false)).toBe(true);
    expect(ran).toEqual(["third"]);
  });

  it("declares the baseline job table: names, domains and part order", () => {
    expect(refreshJobs.map((job) => [job.name, job.depends.join("+"), job.parts.join(">")])).toEqual([
      ["catalog-and-reader", "catalog+documents", "shell"],
      ["reviews", "documents", "shell"],
      ["read-summary", "documents+reads", "shell"],
      ["open-read-baseline", "reads", "shell"],
      ["search", "catalog+documents", "shell"],
      ["journal-view", "journal", "view>activity>detail"],
      ["daily-digest", "journal+digests", "shell"],
    ]);
  });

  it("starts the parts of one job in declared order whatever the registration order, with one joined scope, and skips a null segment", async () => {
    const queue = vi.spyOn(RefreshQueue.prototype, "enqueue");
    const { sync } = setup([{ name: "journal", depends: ["journal"], parts: ["list", "activity", "detail"] }]);
    const ran: string[] = [];
    let segment: string | null = "view";
    part(sync, { name: "journal", part: "detail", run: async () => { ran.push("detail"); return true; } });
    part(sync, { name: "journal", part: "list", scope: () => segment, run: async () => { ran.push("list"); return true; } });
    part(sync, { name: "journal", part: "activity", scope: () => "act", run: async () => { ran.push("activity"); return true; } });

    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(true);
    expect(ran).toEqual(["list", "activity", "detail"]);
    // The scope is the non-null segments in part order.
    expect(queue.mock.calls[0][1]).toBe(revisionToken(snapshot(), ["journal"]) + ":view:act");

    ran.length = 0;
    segment = null;
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2 }), false)).toBe(true);
    expect(ran).toEqual([]);
  });

  it("fails the job when any part fails, and rejects an unknown name, an unknown part and a filled slot", async () => {
    const { sync } = setup([{ name: "journal", depends: ["journal"], parts: ["list", "detail"] }]);
    part(sync, { name: "journal", part: "list", scope: () => "s", run: async () => true });
    part(sync, { name: "journal", part: "detail", run: async () => false });
    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(false);
    expect(sync.revisionTracker.pending()).toContain("journal");
    expect(() => part(sync, { name: "missing", run: async () => true })).toThrow(/not declared/);
    expect(() => part(sync, { name: "journal", part: "other", run: async () => true })).toThrow(/no part/);
    expect(() => part(sync, { name: "journal", part: "list", scope: () => "t", run: async () => true })).toThrow(/already registered/);
  });

  it("fails loudly on the first reconcile when a declared slot was never registered or a job has no scope", async () => {
    const missing = setup([{ name: "journal", depends: ["journal"], parts: ["list", "detail"] }]).sync;
    part(missing, { name: "journal", part: "list", scope: () => "s", run: async () => true });
    await expect(missing.applyRevisionSnapshot(snapshot(), false)).rejects.toThrow(/part detail was never registered/);
    TestBed.resetTestingModule();

    const unscoped = setup().sync;
    part(unscoped, { name: "job", run: async () => true });
    await expect(unscoped.applyRevisionSnapshot(snapshot(), false)).rejects.toThrow(/has no scope/);
  });

  it("does not run a job again for the same token and runs it again when its scope changes", async () => {
    const { sync } = setup();
    let scope = "a";
    const run = vi.fn(async () => true);
    part(sync, { name: "job", scope: () => scope, run });
    const target = snapshot();
    await sync.enqueue("job", target);
    await sync.enqueue("job", target);
    expect(run).toHaveBeenCalledTimes(1);
    scope = "b";
    await sync.enqueue("job", target);
    expect(run).toHaveBeenCalledTimes(2);
    await sync.enqueue("job", snapshot({ journal: 2 }));
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("keeps a failed job dirty and retries it only when asked to", async () => {
    const { sync } = setup();
    let succeed = false;
    const run = vi.fn(async () => succeed);
    part(sync, { name: "job", scope: () => "s", run });
    const target = snapshot();
    expect(await sync.enqueue("job", target)).toBe(false);
    expect(sync.dirty("job")).toBe(true);
    expect(await sync.enqueue("job", target)).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
    succeed = true;
    expect(await sync.enqueue("job", target, true)).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
    expect(sync.dirty("job")).toBe(false);
  });

  it("queues with a replacement run for one call and does nothing for an unknown or inapplicable job", async () => {
    const { sync } = setup();
    let scope: string | null = null;
    const registered = vi.fn(async () => true);
    part(sync, { name: "job", scope: () => scope, run: registered });
    const replacement = vi.fn(async () => true);
    expect(await sync.enqueue("job", snapshot(), false, replacement)).toBe(true);
    expect(await sync.enqueue("missing", snapshot())).toBe(true);
    expect(replacement).not.toHaveBeenCalled();
    scope = "now";
    await sync.enqueue("job", snapshot(), false, replacement);
    expect(replacement).toHaveBeenCalledTimes(1);
    expect(registered).not.toHaveBeenCalled();
    expect(await sync.runNow("job")).toBe(true);
    expect(registered).toHaveBeenCalledTimes(1);
  });

  it("passes the changed domains and the epochs the reconcile started under", async () => {
    const { sync, host } = setup([single("job", ["catalog", "reads"])]);
    host.bump();
    const seen: unknown[] = [];
    part(sync, { name: "job", scope: () => "s", run: async (context) => { seen.push([...context.changes], context.selectionEpoch, context.authorizationEpoch); return true; } });
    await sync.applyRevisionSnapshot(snapshot(), false);
    expect(seen).toEqual([["catalog", "documents", "journal", "digests", "reads"], 1, 0]);
  });
});

describe("LiveSyncService refresh and activate", () => {
  const connected = (sync: LiveSyncService) => {
    const connection = { markReconciled: vi.fn(), markPaused: vi.fn() };
    sync.liveConnection = connection as never;
    sync.revisionTracker.accept(snapshot());
    return connection;
  };
  const job = { name: "job" as never };

  it("runs a refresh now without a live connection and queues it with one", async () => {
    const { sync } = setup();
    const run = vi.fn(async () => true);
    part(sync, { name: "job", scope: () => "s", run });
    expect(await sync.refresh("job" as never)).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
    const replacement = vi.fn(async () => true);
    expect(await sync.refresh("job" as never, { run: replacement })).toBe(true);
    expect(replacement).toHaveBeenCalledTimes(1);

    connected(sync);
    expect(await sync.refresh("job" as never)).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
    // The same token is not run twice.
    expect(await sync.refresh("job" as never)).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("activates the named jobs, reconciles a fully applied revision and pauses on a failure", async () => {
    const { sync } = setup();
    let succeed = true;
    part(sync, { name: "job", scope: () => "s" + succeed, run: async () => succeed });
    const { markReconciled, markPaused } = connected(sync);
    sync.revisionTracker.markApplied("i", snapshot(), ["catalog", "documents", "journal", "digests", "reads"]);
    await sync.activate([job], { dataLoaded: true });
    expect(markReconciled).toHaveBeenCalledTimes(1);
    succeed = false;
    await sync.activate([job], { dataLoaded: true });
    expect(markPaused).toHaveBeenCalledTimes(1);
  });

  it("loads the visible scope without waiting for a first live revision, only once the data and the connection exist", async () => {
    const { sync } = setup();
    const run = vi.fn(async () => true);
    part(sync, { name: "job", scope: () => "s", run });
    await sync.activate([job], { dataLoaded: true });
    expect(run).not.toHaveBeenCalled();
    sync.liveConnection = { markReconciled: vi.fn(), markPaused: vi.fn() } as never;
    await sync.activate([job], { dataLoaded: false });
    expect(run).not.toHaveBeenCalled();
    await sync.activate([job], { dataLoaded: true });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("does nothing while the tab is hidden or after destroy", async () => {
    const { sync } = setup();
    const run = vi.fn(async () => true);
    part(sync, { name: "job", scope: () => "s", run });
    sync.liveConnection = { markReconciled: vi.fn(), markPaused: vi.fn(), stop: vi.fn() } as never;
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await sync.activate([job], { dataLoaded: true });
    hidden.mockReturnValue(false);
    sync.destroy();
    await sync.activate([job], { dataLoaded: true });
    expect(run).not.toHaveBeenCalled();
  });
});

describe("LiveSyncService host", () => {
  it("accepts one host and refuses a second one", () => {
    const { sync } = setup();
    expect(() => sync.attach({ report: vi.fn(), authorizationLost: vi.fn(), authorizationRestored: vi.fn() })).toThrow("LiveSyncService already has a host.");
  });

  it("reports whether the live connection exists", () => {
    const { sync } = setup();
    expect(sync.connected).toBe(false);
    sync.liveConnection = {} as LiveConnectionController;
    expect(sync.connected).toBe(true);
  });
});

describe("LiveSyncService supersession and authorization", () => {
  it("follows up once per selection epoch when navigation superseded a reconcile", async () => {
    const { sync, host } = setup();
    let runs = 0;
    part(sync, {
      name: "job",
      // Like the Daily view, this job's scope carries the selection epoch, so the follow-up runs it for the new selection.
      scope: () => "epoch" + host.selectionEpoch(),
      run: async () => {
        runs++;
        if (runs === 1) host.bump();
        return true;
      },
    });
    const first = sync.applyRevisionSnapshot(snapshot(), false);
    expect(await first).toBe(true);
    expect(runs).toBe(2);
    expect(sync.revisionTracker.pending()).toEqual([]);
    expect(sync.lastSuccessfulRefresh()).toBe("2026-11-14T10:00:00.000Z");
  });

  it("follows up again for each newer selection epoch until a reconcile finishes unsuperseded", async () => {
    const { sync, host } = setup();
    let runs = 0;
    part(sync, {
      name: "job",
      scope: () => "run" + runs,
      run: async () => {
        runs++;
        if (runs <= 2) host.bump();
        return true;
      },
    });
    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(true);
    expect(runs).toBe(3);
    expect(sync.revisionTracker.pending()).toEqual([]);
  });

  it("drops a reconcile whose authorization was lost while it ran and accepts nothing until it is restored", async () => {
    const { sync } = setup();
    let release!: () => void;
    const run = vi.fn(() => new Promise<boolean>((resolve) => { release = () => resolve(true); }));
    part(sync, { name: "job", scope: () => "s", run });
    const applying = sync.applyRevisionSnapshot(snapshot(), false);
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    sync.invalidateAuthorization();
    expect(sync.unauthorized()).toBe(true);
    release();
    expect(await applying).toBe(false);
    expect(sync.revisionTracker.pending().length).toBeGreaterThan(0);
    expect(sync.lastSuccessfulRefresh()).toBeNull();

    // While unauthorized nothing is queued and nothing is received.
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2 }), false)).toBe(false);
    await sync.receiveRevision(snapshot({ journal: 3 }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(sync.authorizationEpoch).toBe(1);
    sync.invalidateAuthorization();
    expect(sync.authorizationEpoch).toBe(1);
  });

  it("cancels queued work for good when destroyed", async () => {
    const { sync } = setup();
    const run = vi.fn(async () => true);
    part(sync, { name: "job", scope: () => "s", run });
    sync.destroy();
    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(false);
    await sync.receiveRevision(snapshot());
    expect(run).not.toHaveBeenCalled();
  });

  it("merges the revisions that arrive during a reconcile into one follow-up", async () => {
    const { sync } = setup();
    let release!: () => void;
    const seen: number[] = [];
    part(sync, {
      name: "job",
      scope: () => "s",
      run: () => {
        seen.push(sync.revisionTracker.desired()!.journal);
        return seen.length === 1 ? new Promise<boolean>((resolve) => { release = () => resolve(true); }) : Promise.resolve(true);
      },
    });
    const first = sync.applyRevisionSnapshot(snapshot(), false);
    await vi.waitFor(() => expect(seen).toEqual([1]));
    void sync.applyRevisionSnapshot(snapshot({ journal: 2 }), false);
    void sync.applyRevisionSnapshot(snapshot({ journal: 4 }), false);
    release();
    await first;
    await vi.waitFor(() => expect(seen).toEqual([1, 4]));
  });
});

describe("LiveSyncService status", () => {
  it("keeps showing the previous steady state through a short Reconnecting and raises the bar after the grace period", async () => {
    vi.useFakeTimers();
    const { sync } = setup();
    sync.setLiveStatus("live");
    TestBed.tick();
    expect(sync.presentedLiveStatus()).toBe("live");
    sync.setLiveStatus("reconnecting");
    TestBed.tick();
    expect(sync.presentedLiveStatus()).toBe("live");
    expect(sync.liveBarVisible()).toBe(false);
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs - 100);
    expect(sync.liveBarVisible()).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(sync.presentedLiveStatus()).toBe("reconnecting");
    expect(sync.liveBarVisible()).toBe(true);
    expect(sync.liveAnnouncement()).toBe("Reconnecting");
  });

  it("announces paused and the return to live only after a real state change", () => {
    const { sync } = setup();
    sync.setLiveStatus("live");
    TestBed.tick();
    expect(sync.liveAnnouncement()).toBe("");
    sync.setLiveStatus("paused");
    TestBed.tick();
    expect(sync.liveAnnouncement()).toBe("Updates paused");
    expect(sync.liveBarVisible()).toBe(true);
    sync.setLiveStatus("live");
    TestBed.tick();
    expect(sync.liveAnnouncement()).toBe("Live");
    expect(sync.liveBarVisible()).toBe(false);
  });
});

describe("connecting and hidden-tab states (DEV-044, DEV-045)", () => {
  function setup() {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
    const store = TestBed.inject(AppStore);
    seed({ catalog: catalog });
    store.setReady(true);
    return { store };
  }

  it("keeps a first snapshot that arrives while the tab is hidden pending without pausing, then reconciles to Live", async () => {
    setup();
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const live = {
      stop: async () => {},
      markReconciling: vi.fn(),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markDeferred: vi.fn(),
      markPaused: vi.fn(() => TestBed.inject(LiveSyncService).setLiveStatus("paused")),
    };
    TestBed.inject(LiveSyncService).liveConnection = live as never;
    const snapshot = { instance: "i", catalog: 1, documents: 1, journal: 5, digests: 1, reads: 1, dirty: [] };
    const success = await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false);
    expect(success).toBe(false);
    expect(TestBed.inject(LiveSyncService)["deferredWhileHidden"]).toBe(true);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending().length).toBeGreaterThan(0);
    // The same revision again (a checkpoint) while still hidden is also only deferred.
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false)).toBe(false);
    expect(TestBed.inject(LiveSyncService)["deferredWhileHidden"]).toBe(true);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...snapshot, journal: 6 });
    expect(live.markPaused).not.toHaveBeenCalled();
    expect(live.markReconciling).not.toHaveBeenCalled();
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("connecting");

    // The tab becomes visible: the pending work reconciles and Live is shown.
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    stubLoaders();
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot({ ...snapshot, journal: 6 }, false)).toBe(true);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });

  it("is not Live while a newer revision waits for a hidden tab, and reconciles after it becomes visible (ANALYSIS-781)", async () => {
    setup();
    stubLoaders();
    TestBed.inject(LiveSyncService).liveConnection = fakeLive();
    const first = { instance: "i", catalog: 1, documents: 1, journal: 5, digests: 1, reads: 1, dirty: [] };
    await TestBed.inject(LiveSyncService).receiveRevision(first);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");

    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...first, journal: 6 });
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("connecting");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");

    hidden.mockReturnValue(false);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...first, journal: 6 });
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
  });

  it("does not pause when window focus resumes before the visibility change (ANALYSIS-781)", async () => {
    setup();
    stubLoaders();
    TestBed.inject(LiveSyncService).liveConnection = fakeLive();
    const snapshot = { instance: "i", catalog: 1, documents: 1, journal: 5, digests: 1, reads: 1, dirty: [] };
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false)).toBe(false);
    hidden.mockReturnValue(false);
    // Focus arrives first: the apply is not marked forced by visibilitychange yet.
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false)).toBe(true);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });
});

describe("presented status details", () => {
  function setup() {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
    const store = TestBed.inject(AppStore);
    seed({ catalog: catalog });
    store.setReady(true);
    return { store };
  }

  it("retries a failed refresh on the first visible apply after a deferral, whichever event comes first", async () => {
    setup();
    stubLoaders();
    TestBed.inject(LiveSyncService).liveConnection = fakeLive();
    let fail = true;
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockImplementation(async () => !fail);
    const snapshot = { instance: "i", catalog: 1, documents: 1, journal: 5, digests: 1, reads: 1, dirty: [] };
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false)).toBe(false);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false)).toBe(false);
    expect(TestBed.inject(LiveSyncService)["deferredWhileHidden"]).toBe(true);
    hidden.mockReturnValue(false);
    fail = false;
    expect(await TestBed.inject(LiveSyncService).applyRevisionSnapshot(snapshot, false)).toBe(true);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
  });
});
