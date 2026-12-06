import { TestBed } from "@angular/core/testing";
import { HubConnectionBuilder } from "@microsoft/signalr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import type { HubConnectionLike } from "../live-connection";
import type { RevisionSnapshot } from "../live-updates";
import { AppStore } from "./app-store";
import { seedLiveRevision } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";
import { NewestLoads } from "./newest-loads";

const revision: RevisionSnapshot = { instance: "session-test", catalog: 1, documents: 1, journal: 1, digests: 1, reads: 1, dirty: [] };

class FakeHubConnection implements HubConnectionLike {
  starts = 0;
  stops = 0;
  readonly invokes: string[] = [];
  private closed?: (error?: Error) => void;
  on() {}
  onclose(handler: (error?: Error) => void) { this.closed = handler; }
  async start() { this.starts++; }
  async stop() { this.stops++; }
  async invoke<T>(method: string): Promise<T> {
    this.invokes.push(method);
    return revision as T;
  }
  close(error = new Error("transport closed")) { this.closed?.(error); }
}

afterEach(() => TestBed.resetTestingModule());

describe("withSession", () => {
  it("keeps shell readiness, retry, and version presentation behind session intents", () => {
    const store = TestBed.inject(AppStore);
    expect(store.ready()).toBe(false);
    expect(store.startupRetrying()).toBe(false);
    expect(store.versionLabel()).toBe("");
    store.setStartupRetrying(true);
    store.setVersionLabel("test-version");
    store.setReady(true);
    expect([store.ready(), store.startupRetrying(), store.versionLabel()]).toEqual([true, true, "test-version"]);
  });

  it("installs one live host and one NewestLoads configuration, and rejects duplicate shell adapters", () => {
    const store = TestBed.inject(AppStore);
    const live = TestBed.inject(LiveSyncService);
    const loads = TestBed.inject(NewestLoads);
    const adapter = { authorizationLost: vi.fn(), dispose: vi.fn() };

    expect(() => live.attach({ report: vi.fn(), authorizationLost: vi.fn(), authorizationRestored: vi.fn() }))
      .toThrow("LiveSyncService already has a host.");
    expect(() => loads.configure({ report: vi.fn(), clearError: vi.fn(), isDisposed: () => false }))
      .toThrow("NewestLoads is already configured.");
    store.registerSessionShell(adapter);
    expect(() => store.registerSessionShell(adapter)).toThrow("Session shell is already registered.");
  });

  it("reports 401 through shared authorization policy and disposes shell/time/live work once", () => {
    const store = TestBed.inject(AppStore);
    const live = TestBed.inject(LiveSyncService);
    const lost = vi.fn();
    const dispose = vi.fn(() => store.destroyTimeRefresh());
    store.registerSessionShell({ authorizationLost: lost, dispose });
    store.startTimeRefresh();
    expect(store.sessionDisposed()).toBe(false);

    store.reportError(new ApiError("expired", 401));
    expect(live.unauthorized()).toBe(true);
    expect(lost).toHaveBeenCalledTimes(1);
    expect(store.error()).toBe("expired");

    store.disposeSession();
    store.disposeSession();
    expect(store.sessionDisposed()).toBe(true);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(store.timeRefreshRunning()).toBe(false);
  });

  it("moves a REST 401 into controller authorization loss and requires explicit proof before recovery", async () => {
    const store = TestBed.inject(AppStore);
    const live = TestBed.inject(LiveSyncService);
    seedLiveRevision(revision);
    const authorizationNotice = vi.fn();
    store.registerSessionShell({ authorizationLost: authorizationNotice, dispose: vi.fn() });
    const hub = new FakeHubConnection();
    vi.spyOn(HubConnectionBuilder.prototype, "withUrl").mockReturnThis();
    vi.spyOn(HubConnectionBuilder.prototype, "configureLogging").mockReturnThis();
    vi.spyOn(HubConnectionBuilder.prototype, "build").mockReturnValue(hub as any);
    const proofStatuses = [401, 200];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input) !== "/api/info") throw new Error("Unexpected request");
      const status = proofStatuses.shift() ?? 200;
      return status === 401 ? Response.json({ error: "expired" }, { status }) : Response.json({ timezone: "UTC" });
    });

    live.start();
    await vi.waitFor(() => expect(hub.invokes).toEqual(["Snapshot"]));
    store.reportError(new ApiError("expired", 401));
    expect(live.unauthorized()).toBe(true);
    expect(authorizationNotice).toHaveBeenCalledTimes(1);
    expect(hub.stops).toBe(1);

    await live.resume();
    hub.close();
    await Promise.resolve();
    expect(hub.starts).toBe(1);
    expect(hub.invokes).toEqual(["Snapshot"]);

    expect(await live.retry()).toBe(false);
    expect(authorizationNotice).toHaveBeenCalledTimes(1);
    expect(hub.starts).toBe(1);
    expect(hub.invokes).toEqual(["Snapshot"]);
    expect(store.error()).toBe("expired");

    const retried = await live.retry();
    expect(hub.starts).toBe(2);
    expect(hub.invokes).toEqual(["Snapshot", "Snapshot"]);
    expect({ status: live.liveStatus(), pending: live.revisionTracker.pending(), error: store.error() }).toEqual({ status: "live", pending: [], error: "" });
    expect(retried).toBe(true);
    expect(live.unauthorized()).toBe(false);
    expect(store.error()).toBe("");
    expect(authorizationNotice).toHaveBeenCalledTimes(1);
  });

  it("uses the same idempotent disposal intent from root destruction and releases retained foreground waiters", async () => {
    const store = TestBed.inject(AppStore);
    let shellDisposed = false;
    const waiters = new Set<() => void>();
    const adapter = {
      authorizationLost: vi.fn(),
      dispose: vi.fn(() => {
        shellDisposed = true;
        for (const release of waiters) release();
        waiters.clear();
      }),
    };
    store.registerSessionShell(adapter);
    const foreground = new Promise<boolean>((resolve) => {
      waiters.add(() => resolve(!shellDisposed));
    });

    TestBed.resetTestingModule();

    expect(adapter.dispose).toHaveBeenCalledTimes(1);
    expect(await foreground).toBe(false);
    expect(waiters.size).toBe(0);
    expect(store.sessionDisposed()).toBe(true);
    expect(store.sessionIsDisposed()).toBe(true);
    store.disposeSession();
    expect(adapter.dispose).toHaveBeenCalledTimes(1);
  });
});
