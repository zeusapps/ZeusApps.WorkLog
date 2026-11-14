import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RevisionSnapshot } from "../live-updates";
import { LiveSyncHost, LiveSyncService, reconnectingGraceMs } from "./live-sync";

const snapshot = (patch: Partial<RevisionSnapshot> = {}): RevisionSnapshot => ({
  instance: "i", catalog: 1, documents: 1, journal: 1, digests: 1, reads: 1, dirty: [], ...patch,
});

function setup() {
  let epoch = 0;
  const host: LiveSyncHost & { bump(): void } = {
    selectionEpoch: () => epoch,
    now: () => new Date("2026-11-14T10:00:00Z"),
    report: vi.fn(),
    authorizationLost: vi.fn(),
    authorizationRestored: vi.fn(),
    bump: () => { epoch++; },
  };
  const sync = TestBed.inject(LiveSyncService);
  sync.attach(host);
  return { sync, host };
}

beforeEach(() => {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("LiveSyncService refresh registrations", () => {
  it("queues the jobs whose domains moved in registration order with the token each one builds", async () => {
    const { sync } = setup();
    const ran: string[] = [];
    const job = (name: string, depends: ("catalog" | "documents" | "journal" | "digests" | "reads")[], scope: string) =>
      sync.register({ name, depends, scope: () => scope, run: async () => { ran.push(name); return true; } });
    job("first", ["catalog"], "a");
    job("second", ["journal"], "b");
    job("third", ["catalog", "reads"], "c");

    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(true);
    expect(ran).toEqual(["first", "second", "third"]);

    ran.length = 0;
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2 }), false)).toBe(true);
    expect(ran).toEqual(["second"]);

    ran.length = 0;
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2, reads: 2 }), false)).toBe(true);
    expect(ran).toEqual(["third"]);
  });

  it("runs the parts of one name together in registration order with the one scope, and skips a null scope", async () => {
    const { sync } = setup();
    const ran: string[] = [];
    let scope: string | null = "view";
    sync.register({ name: "journal", depends: ["journal"], scope: () => scope, run: async () => { ran.push("list"); return true; } });
    sync.register({ name: "journal", depends: ["journal"], run: async () => { ran.push("activity"); return true; } });
    sync.register({ name: "journal", depends: ["journal"], run: async () => { ran.push("detail"); return true; } });

    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(true);
    expect(ran).toEqual(["list", "activity", "detail"]);

    ran.length = 0;
    scope = null;
    expect(await sync.applyRevisionSnapshot(snapshot({ journal: 2 }), false)).toBe(true);
    expect(ran).toEqual([]);
  });

  it("fails the job when any part fails, and rejects inconsistent registrations", async () => {
    const { sync } = setup();
    sync.register({ name: "journal", depends: ["journal"], scope: () => "s", run: async () => true });
    sync.register({ name: "journal", depends: ["journal"], run: async () => false });
    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(false);
    expect(sync.revisionTracker.pending()).toContain("journal");
    expect(() => sync.register({ name: "journal", depends: ["catalog"], run: async () => true })).toThrow();
    expect(() => sync.register({ name: "journal", depends: ["journal"], scope: () => "t", run: async () => true })).toThrow();
  });

  it("does not run a job again for the same token and runs it again when its scope changes", async () => {
    const { sync } = setup();
    let scope = "a";
    const run = vi.fn(async () => true);
    sync.register({ name: "job", depends: ["journal"], scope: () => scope, run });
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
    sync.register({ name: "job", depends: ["journal"], scope: () => "s", run });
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
    sync.register({ name: "job", depends: ["journal"], scope: () => scope, run: registered });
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
    const { sync, host } = setup();
    host.bump();
    const seen: unknown[] = [];
    sync.register({ name: "job", depends: ["catalog", "reads"], scope: () => "s", run: async (context) => { seen.push([...context.changes], context.selectionEpoch, context.authorizationEpoch); return true; } });
    await sync.applyRevisionSnapshot(snapshot(), false);
    expect(seen).toEqual([["catalog", "documents", "journal", "digests", "reads"], 1, 0]);
  });
});

describe("LiveSyncService supersession and authorization", () => {
  it("follows up once per selection epoch when navigation superseded a reconcile", async () => {
    const { sync, host } = setup();
    let runs = 0;
    sync.register({
      name: "job",
      depends: ["journal"],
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
    sync.register({
      name: "job",
      depends: ["journal"],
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
    sync.register({ name: "job", depends: ["journal"], scope: () => "s", run });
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
    sync.register({ name: "job", depends: ["journal"], scope: () => "s", run });
    sync.destroy();
    expect(await sync.applyRevisionSnapshot(snapshot(), false)).toBe(false);
    await sync.receiveRevision(snapshot());
    expect(run).not.toHaveBeenCalled();
  });

  it("merges the revisions that arrive during a reconcile into one follow-up", async () => {
    const { sync } = setup();
    let release!: () => void;
    const seen: number[] = [];
    sync.register({
      name: "job",
      depends: ["journal"],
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
