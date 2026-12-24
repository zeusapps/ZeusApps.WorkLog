import { TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { vi } from "vitest";
import { primeLiveRevision } from "./app-live-test-helpers";
import { DashboardShell } from "./components/dashboard-shell";
import { ReaderOverlay } from "./components/reader-overlay";
import type { Catalog, Change, DailyDigest, DocumentContent } from "./models";
import { mount } from "./mount.testing";
import { AppStore } from "./state/app-store";
import { seed, seedLiveSnapshot, setNow } from "./state/app-store.testing";
import { LiveSyncService } from "./state/live-sync";

export const change: Change = {
  sourceId: "s",
  name: "demo",
  directoryName: "demo",
  variant: "v",
  archived: false,
  archivedOn: null,
  repositories: ["r"],
  documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }],
  completedTasks: 2,
  totalTasks: 7,
  error: null,
};
export const timeline = {
  snapshot: 1,
  rows: [],
  total: 0,
  nextOffset: null,
  insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] },
};
export const design: DocumentContent = {
  sourceId: "s",
  change: "demo",
  path: "design.md",
  location: "project",
  revision: "r1",
  text: "# Design\n\nBody",
  archived: false,
  canComment: true,
  tasks: [],
};

export interface Call {
  path: string;
  method: string;
  body: any;
}

/** A fake server that records every request, a router stub and a visible page. */
export function serveJournal() {
  const calls: Call[] = [];
  const server = {
    calls,
    catalog: {
      repositories: [{ id: "r", label: "Project" }],
      sources: [],
      changes: [change],
      launchRepository: "r",
      revision: "1",
      notices: [],
      journalSnapshot: 5,
    } as Catalog,
    document: design,
    state: { schemaVersion: 1 } as any,
    stateStatus: 204,
    info: { timezone: "UTC" },
    daily: { day: null, previousDay: null, nextDay: null, items: [], today: [] } as DailyDigest,
    /** Zones the server answers with 400 "Unknown reporting timezone." although the browser knows them. */
    rejectedZones: [] as string[],
    /** When set, History answers with this status and message instead of a timeline. */
    timelineFailure: undefined as { status: number; error: string } | undefined,
    count: (path: string, method?: string) =>
      calls.filter((c) => c.path === path && (!method || c.method === method)).length,
  };
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
    const path = String(input);
    const method = options?.method ?? "GET";
    const body = options?.body ? JSON.parse(options.body as string) : undefined;
    calls.push({ path, method, body });
    if (path === "/api/catalog") return Response.json(server.catalog);
    if (path === "/api/state" && method === "GET") return Response.json(server.state);
    if (path === "/api/state")
      return server.stateStatus === 204
        ? new Response(null, { status: 204 })
        : Response.json({ error: "Dashboard preferences exceed 64 KiB." }, { status: server.stateStatus });
    if (path === "/api/info") return Response.json(server.info);
    if (path === "/api/timeline" && server.timelineFailure)
      return Response.json({ error: server.timelineFailure.error }, { status: server.timelineFailure.status });
    if (path === "/api/timeline")
      return server.rejectedZones.includes(body.timezone)
        ? Response.json({ error: "Unknown reporting timezone." }, { status: 400 })
        : Response.json(timeline);
    if (path === "/api/daily")
      return Response.json(server.daily ?? { day: null, previousDay: null, nextDay: null, items: [], today: [] });
    if (path === "/api/search") return Response.json({ matches: [], limitReached: false, unavailable: [] });
    if (path === "/api/reviews") return Response.json({ items: [], unavailable: [] });
    if (path === "/api/reads/summary") return Response.json({ entries: {} });
    if (path === "/api/reads/get") return Response.json(null);
    if (path === "/api/reads/mark") return Response.json({ revision: body.revision, fingerprint: "1:1" });
    if (path === "/api/document")
      return Response.json(
        body.knownRevision === server.document.revision
          ? { revision: server.document.revision, unchanged: true }
          : { ...server.document, path: body.path, change: body.change },
      );
    throw new Error("Unexpected request: " + path);
  });
  const events = new Subject<unknown>();
  const router = {
    events,
    navigate: vi.fn().mockResolvedValue(true),
    parseUrl: () => ({ queryParams: {}, root: { children: {} } }),
    url: "/ongoing",
  };
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  return { server, events, router, hidden };
}

/** Configures the root services over the fake server and seeds its catalog; nothing is mounted. */
export function journalStore() {
  const served = serveJournal();
  TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: served.router }] });
  const store = TestBed.inject(AppStore);
  seed({ catalog: served.server.catalog });
  return { ...served, store };
}

/** Mounts the shell over the fake server. Each test drives its lifecycle itself. */
export function mountJournalShell() {
  const { server, events, router, hidden } = serveJournal();
  // Zoneless change detection would start the DashboardShell on its own; each test drives it explicitly.
  vi.spyOn(DashboardShell.prototype, "ngAfterViewInit").mockImplementation(() => {});
  TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: router }] });
  const fixture = TestBed.createComponent(DashboardShell);
  const app = fixture.componentInstance;
  seed({ catalog: server.catalog });
  const reader = () => {
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay;
  };
  return { app, fixture, server, events, hidden, reader };
}

export const puts = (server: ReturnType<typeof serveJournal>["server"]) =>
  server.calls.filter((c) => c.path === "/api/state" && c.method === "PUT");

/** A ready store with a document open and a search run, at the live revision, with an empty request log. */
export async function openJournal(store: InstanceType<typeof AppStore>, server: ReturnType<typeof serveJournal>["server"], clock: { now: Date }) {
  store.setReady(true);
  setNow(() => clock.now);
  store.evaluateHistory();
  seedLiveSnapshot(server.catalog.journalSnapshot);
  store.setSearchText("needle");
  await store.search();
  await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
  primeLiveRevision();
  server.calls.length = 0;
}

export const stubLive = () => {
  TestBed.inject(LiveSyncService).liveConnection = {
    stop: async () => {},
    markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
    markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
    markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    authorizationLost: () => {},
  } as any;
};
/** The first request of `path` waits for `release`; later requests are served by `later` (default: the fake server). */
export const holdFirst = (path: string, later?: () => Response) => {
  const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
  let release!: (response: Response) => void;
  let seen = 0;
  vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
    const url = String(input);
    if (url === "/api/activity/changes") return Promise.resolve(Response.json([]));
    if (url === "/api/ongoing/unlinked") return Promise.resolve(Response.json({ snapshot: 7, entries: [], truncated: false }));
    if (url !== path) return realFetch(input, options);
    if (++seen === 1) return new Promise<Response>((resolve) => { release = resolve; });
    return later ? Promise.resolve(later()) : realFetch(input, options);
  });
  return { release: (response: Response) => release(response), requests: () => seen };
};

/** The reader over the journal server; `reader()` renders what was seeded since and returns it. */
export function journalReader() {
  const served = serveJournal();
  const { fixture, store } = mount(ReaderOverlay, { state: { catalog: served.server.catalog } });
  const reader = () => {
    fixture.detectChanges();
    return fixture.componentInstance;
  };
  return { ...served, fixture, store, reader };
}
