import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { primeLiveRevision, sendRevision } from "../app-live-test-helpers";
import { change, design, journalStore, openJournal } from "../journal-server.testing";
import { attachCoordinator } from "../mount.testing";
import { bumpNavigationEpoch, seed, setNow } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("the open document under live revisions", () => {
  it("refreshes document-scoped data once on a document revision and leaves journal views alone", async () => {
    const { store, server } = journalStore();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await openJournal(store, server, clock);
    server.catalog = { ...server.catalog, revision: "2" };
    server.document = { ...server.document, revision: "r2", text: "# Design\n\nUpdated" };
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(server.count("/api/search")).toBe(1);
    expect(server.count("/api/timeline")).toBe(0);
    expect(server.count("/api/reviews")).toBe(1);
    expect(server.count("/api/reads/summary")).toBe(1);
    expect(server.count("/api/catalog")).toBe(1);
    expect(server.count("/api/document")).toBe(1);
    expect(store.document()?.text).toContain("Updated");
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).not.toBeNull();
  });

  it("does not lose the reads revision when a same-document baseline response overlaps a document refresh", async () => {
    const { store, server } = journalStore();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    store.setReady(true);
    setNow(() => clock.now);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    expect(store.document()?.revision).toBe(server.document.revision);
    primeLiveRevision();
    server.calls.length = 0;
    server.catalog = { ...server.catalog, revision: "2" };
    const stored = { revision: server.document.revision, text: server.document.text };
    server.document = { ...server.document, revision: "r-next", text: "# Design\n\nLatest text" };

    let finishBaseline!: (response: Response) => void;
    let baselineReads = 0;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/reads/get") return realFetch(input, options);
      server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return ++baselineReads === 1
        ? new Promise<Response>((resolve) => { finishBaseline = resolve; })
        : Promise.resolve(Response.json(stored));
    });

    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const refresh = sendRevision( { documents: 2, reads: 2, dirty: ["documents", "reads"] });
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBe(1));
    await vi.waitFor(() => expect(store.document()?.revision).toBe("r-next"));
    finishBaseline(Response.json({ revision: stored.revision, text: stored.text }));

    await refresh;
    expect(store.document()?.text).toContain("Latest text");
    expect(store.baseline()?.revision).toBe(stored.revision);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(server.count("/api/reads/get")).toBe(2);
  });

  it("keeps a comment draft and pending revisions when the baseline retry fails", async () => {
    const { store, server } = journalStore();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    seed({ comment: "Unsaved comment" });
    primeLiveRevision();
    server.calls.length = 0;
    server.catalog = { ...server.catalog, revision: "2" };
    server.document = { ...server.document, revision: "r-next", text: "# Design\n\nLatest text" };
    const stored = { revision: "r1", text: "# Design\n\nBody" };

    let finishBaseline!: (response: Response) => void;
    let baselineReads = 0;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/reads/get") return realFetch(input, options);
      server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return ++baselineReads === 1
        ? new Promise<Response>((resolve) => { finishBaseline = resolve; })
        : Promise.resolve(Response.json({ error: "Read baseline is unavailable." }, { status: 503 }));
    });
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;

    const refresh = sendRevision( { documents: 2, reads: 2, dirty: ["documents", "reads"] });
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBe(1));
    await vi.waitFor(() => expect(store.document()?.revision).toBe("r-next"));
    finishBaseline(Response.json(stored));
    await refresh;

    expect(store.comment()).toBe("Unsaved comment");
    expect(store.document()?.text).toContain("Latest text");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual(["documents", "reads"]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
  });

  it("does not publish an initial baseline response after its document is closed", async () => {
    const { store } = journalStore();
    store.setReady(true);
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get")
        return new Promise<Response>((resolve) => { finishBaseline = resolve; });
      return realFetch(input, options);
    });

    const opening = store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await vi.waitFor(() => expect(finishBaseline).toBeTypeOf("function"));
    store.clearReaderDocument();
    finishBaseline(Response.json({ revision: "r1", text: "# Design" }));
    expect(await opening).toBe(false);
    expect(store.document()).toBeNull();
    expect(store.baseline()).toBeNull();
  });

  it("does not let an older initial baseline overwrite the document opened after it", async () => {
    const { store } = journalStore();
    store.setReady(true);
    const held: { path: string; resolve: (response: Response) => void }[] = [];
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get") {
        const body = JSON.parse(options?.body as string);
        return new Promise<Response>((resolve) => held.push({ path: body.document.path, resolve }));
      }
      return realFetch(input, options);
    });

    const openingA = store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await vi.waitFor(() => expect(held.map((item) => item.path)).toEqual(["design.md"]));
    const openingB = store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    await vi.waitFor(() => expect(held.map((item) => item.path)).toEqual(["design.md", "tasks.md"]));
    held[1].resolve(Response.json({ revision: "r1", text: "# Tasks" }));
    expect(await openingB).toBe(true);
    expect(store.document()?.path).toBe("tasks.md");
    expect(store.baseline()?.text).toBe("# Tasks");
    held[0].resolve(Response.json({ revision: "r1", text: "# Design" }));
    expect(await openingA).toBe(true);
    expect(store.document()?.path).toBe("tasks.md");
    expect(store.baseline()?.text).toBe("# Tasks");
  });

  it("does not publish or auto-mark an initial baseline after authorization loss", async () => {
    const { store, server } = journalStore();
    // The session adapter that handles a lost authorization.
    attachCoordinator();
    store.setReady(true);
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get")
        return new Promise<Response>((resolve) => { finishBaseline = resolve; });
      return realFetch(input, options);
    });

    const opening = store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await vi.waitFor(() => expect(finishBaseline).toBeTypeOf("function"));
    TestBed.inject(LiveSyncService).invalidateAuthorization();
    finishBaseline(Response.json(null));
    expect(await opening).toBe(false);
    expect(store.document()).toBeNull();
    expect(store.baseline()).toBeNull();
    expect(server.count("/api/reads/mark")).toBe(0);
  });

  it("rejects an old selection baseline and follows up for the newer logical document", async () => {
    const { store, server } = journalStore();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    primeLiveRevision();
    server.calls.length = 0;
    let finishBaseline!: (response: Response) => void;
    let reads = 0;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/reads/get") return realFetch(input, options);
      server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      if (++reads === 1) return new Promise<Response>((resolve) => { finishBaseline = resolve; });
      return Promise.resolve(Response.json({ revision: "current-baseline", text: "# Current selection" }));
    });
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;

    const refresh = sendRevision( { reads: 2, dirty: ["reads"] });
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBe(1));
    const newer = { ...server.document, path: "tasks.md", revision: "new-selection" };
    bumpNavigationEpoch();
    seed({ baseline: { revision: "selection-baseline", text: "new selection baseline" } });
    seed({ document: newer });
    finishBaseline(Response.json({ revision: "stale", text: "old selection baseline" }));
    await refresh;

    expect(store.document()?.path).toBe("tasks.md");
    expect(store.baseline()?.revision).toBe("current-baseline");
    expect(server.count("/api/reads/get")).toBe(2);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });

  it("reconciles a newer selected document after an overlapped baseline is superseded", async () => {
    const { store, server } = journalStore();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    primeLiveRevision();
    server.calls.length = 0;
    let finishOldBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let baselineReads = 0;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/reads/get") return realFetch(input, options);
      server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      if (++baselineReads === 1) return new Promise<Response>((resolve) => { finishOldBaseline = resolve; });
      return Promise.resolve(Response.json({ revision: "tasks-baseline", text: "# Tasks\n\nBody" }));
    });
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;

    const refresh = sendRevision( { reads: 2, dirty: ["reads"] });
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBe(1));
    bumpNavigationEpoch();
    await store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    finishOldBaseline(Response.json({ revision: "stale", text: "# Old design" }));
    await refresh;

    expect(store.document()?.path).toBe("tasks.md");
    expect(store.baseline()?.revision).toBe("tasks-baseline");
    expect(server.count("/api/reads/get")).toBe(3);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
  });

  it("reconciles a documents-only revision after navigation and an identical checkpoint", async () => {
    const { store, server } = journalStore();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    primeLiveRevision();
    server.calls.length = 0;
    let finishFirstCatalog!: (response: Response) => void;
    let catalogLoads = 0;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/catalog") return realFetch(input, options);
      server.calls.push({ path: "/api/catalog", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return ++catalogLoads === 1
        ? new Promise<Response>((resolve) => { finishFirstCatalog = resolve; })
        : realFetch(input, options);
    });
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;

    const documentsCheckpoint = { catalog: 1, documents: 2, dirty: ["documents"] };
    const refresh = sendRevision( documentsCheckpoint);
    await vi.waitFor(() => expect(server.count("/api/catalog")).toBe(1));
    bumpNavigationEpoch();
    await store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    finishFirstCatalog(Response.json(server.catalog));
    await refresh;

    const catalogCount = server.count("/api/catalog");
    await sendRevision( documentsCheckpoint);
    expect(store.document()?.path).toBe("tasks.md");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(catalogCount).toBeGreaterThanOrEqual(2);
    expect(server.count("/api/catalog")).toBe(catalogCount);
  });

  it("stops revision follow-up after a protected reconciliation request returns 401", async () => {
    const { store, server } = journalStore();
    // The session adapter that handles a lost authorization.
    attachCoordinator();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    primeLiveRevision();
    server.calls.length = 0;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => String(input) === "/api/reads/get"
      ? (server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined }), Promise.resolve(Response.json({ error: "Unauthorized" }, { status: 401 })))
      : realFetch(input, options));
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      authorizationLost: () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;

    await sendRevision( { reads: 2, dirty: ["reads"] });
    await Promise.resolve();

    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    expect(server.count("/api/reads/get")).toBe(1);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual(["reads"]);
  });

  it("reloads full document metadata after a documents-only archive change without retransmitting unchanged text", async () => {
    const { store, server } = journalStore();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await openJournal(store, server, clock);
    server.catalog = {
      ...server.catalog,
      changes: [{ ...change, directoryName: "2026-10-27-demo", archived: true }],
    };
    server.document = { ...design, archived: true, canComment: false };
    await sendRevision( { documents: 2, dirty: ["documents"] });
    const read = server.calls.find((c) => c.path === "/api/document");
    expect(read).toBeDefined();
    expect(read!.body).not.toHaveProperty("knownRevision");
    expect(store.document()?.archived).toBe(true);
    expect(store.document()?.canComment).toBe(false);
  });

  it("keeps unchanged document validation conditional when its archive metadata is stable", async () => {
    const { store, server } = journalStore();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await openJournal(store, server, clock);

    server.calls.length = 0;
    await sendRevision( { documents: 2, dirty: ["documents"] });

    const read = server.calls.find((c) => c.path === "/api/document");
    expect(read).toBeDefined();
    expect(read!.body.knownRevision).toBe(design.revision);
    expect(store.document()?.archived).toBe(false);
    expect(store.document()?.canComment).toBe(true);
  });

  it("retains document invalidation during comment saving and reads it after the save settles", async () => {
    const { store, server } = journalStore();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
    primeLiveRevision();
    server.document = { ...server.document, revision: "r2", text: "# Design\n\nSaved after external edit" };
    seed({ saving: true });
    server.calls.length = 0;
    const refresh = sendRevision( { documents: 2, dirty: ["documents"] });
    await vi.waitFor(() => expect(server.count("/api/catalog")).toBe(1));
    expect(server.count("/api/document")).toBe(0);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("reconnecting");
    seed({ saving: false });
    store.releaseForegroundWaiters();
    await refresh;
    expect(server.count("/api/document")).toBe(1);
    expect(store.document()?.text).toContain("Saved after external edit");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).not.toBeNull();
  });
});
