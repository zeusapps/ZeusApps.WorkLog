import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { NavigationEnd, Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DashboardShell } from "./components/dashboard-shell";
import { DashboardCoordinator } from "./dashboard-coordinator";
import { seed, seedLiveSnapshot, setNow, bumpNavigationEpoch } from "./state/app-store.testing";
import { documentLimit, positionLimit } from "./state/with-preferences";
import { AppStore } from "./state/app-store";
import { LiveSyncService } from "./state/live-sync";
import { localDate } from "./api";
import { validTimezone } from "./range";
import { Catalog, Change, DailyDigest, DocumentContent, Row, Timeline } from "./models";
import { HistoryView } from "./views/history-view";
import { primeLiveRevision, sendRevision } from "./app-live-test-helpers";
import { ReaderOverlay } from "./components/reader-overlay";

const change: Change = {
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
const timeline = {
  snapshot: 1,
  rows: [],
  total: 0,
  nextOffset: null,
  insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] },
};
const design: DocumentContent = {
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

const readerOf = (fixture: ComponentFixture<DashboardShell>) => {
  fixture.detectChanges();
  return fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay;
};

interface Call {
  path: string;
  method: string;
  body: any;
}
/** A fake server that records every request the DashboardShell makes. */
function setup() {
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
  // Zoneless change detection would start the DashboardShell on its own; each test drives it explicitly.
  vi.spyOn(DashboardShell.prototype, "ngAfterViewInit").mockImplementation(() => {});
  const events = new Subject();
  TestBed.configureTestingModule({
    imports: [DashboardShell],
    providers: [
      {
        provide: Router,
        useValue: {
          events,
          navigate: vi.fn().mockResolvedValue(true),
          parseUrl: () => ({ queryParams: {}, root: { children: {} } }),
          url: "/ongoing",
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(DashboardShell);
  const app = fixture.componentInstance;
  seed({ catalog: server.catalog });
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const reader = () => {
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay;
  };
  return { app, fixture, server, events, hidden, reader };
}
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});
async function acceptHistoryTimezone(app: DashboardShell, zone: string) {
  const store = TestBed.inject(AppStore);
  store.setHistoryTimezoneInput(zone);
  if (await store.acceptHistoryTimezone()) await app.acceptedHistoryTimezone();
}
const puts = (server: ReturnType<typeof setup>["server"]) =>
  server.calls.filter((c) => c.path === "/api/state" && c.method === "PUT");

describe("history range", () => {
  it("starts through the DashboardShell view lifecycle adapter exactly once", async () => {
    const { app, fixture } = setup();
    const coordinator = TestBed.inject(DashboardCoordinator);
    const start = vi.spyOn(coordinator, "start").mockResolvedValue();
    vi.spyOn(DashboardShell.prototype, "ngAfterViewInit").mockRestore();
    fixture.detectChanges();
    expect(start).toHaveBeenCalledTimes(1);
    expect(app.store.ready()).toBe(false);
    fixture.destroy();
  });

  it("recreates History from store state and routes selected work into the shell detail and reader", async () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    const store = TestBed.inject(AppStore);
    const row: Row = {
      id: "work-1", repository: "r", title: "History work", status: "in_progress", firstAt: "2026-10-27T10:00:00Z", startedAt: null,
      lastAt: "2026-10-27T10:00:00Z", elapsedSeconds: 0, activityDates: ["2026-10-27"], completionDates: [], resumedDates: [], changes: ["demo"], tickets: [],
      observationCount: 1, visibleCount: 1, clippedStart: false,
    };
    seed({ view: "history", historyTimeline: { ...timeline, rows: [row], total: 1 } as Timeline });
    expect(app.view()).toBe("history");
    store.evaluateHistory();
    store.setHistoryFromInput("2026-10-10");
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector("history-view")).not.toBeNull();
    const first = fixture.debugElement.query(By.directive(HistoryView)).componentInstance as HistoryView;
    expect(store.historyFromInput()).toBe("2026-10-10");
    seed({ view: "ongoing" });
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.directive(HistoryView))).toBeNull();
    seed({ view: "history" });
    fixture.detectChanges();
    const recreated = fixture.debugElement.query(By.directive(HistoryView)).componentInstance as HistoryView;
    expect(recreated).not.toBe(first);
    expect(store.historyFromInput()).toBe("2026-10-10");
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>(".row-label")!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(store.detail()?.id).toBe("work-1");
    expect(element.querySelector(".activity-detail h2")?.textContent).toContain("History work");
    element.querySelector<HTMLButtonElement>(".associated-docs button")!.click();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(["/history"], expect.objectContaining({
      queryParams: expect.objectContaining({ source: "s", change: "demo", doc: "design.md" }),
    }));
    fixture.destroy();
  });
  it("does not steal focus from a connected reader input used while a document navigation is pending", async () => {
    const { app, fixture } = setup();
    const selected = {
      ...change,
      documents: [
        { path: "design.md", label: "design", fingerprint: "1:1" },
        { path: "tasks.md", label: "tasks", fingerprint: "1:2" },
      ],
    };
    seed({ selectedChange: selected });
    seed({ document: design });
    app.store.renderDocument(design);
    fixture.detectChanges();
    const navigationControl = fixture.nativeElement.querySelector(".document-link") as HTMLButtonElement;
    const filter = fixture.nativeElement.querySelector("#document-filter-desktop") as HTMLInputElement;
    expect(navigationControl).not.toBeNull();
    expect(filter).not.toBeNull();
    navigationControl.focus();

    let finishDocument!: (response: Response) => void;
    const pendingDocument = new Promise<Response>((resolve) => { finishDocument = resolve; });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) =>
      String(input) === "/api/document" ? pendingDocument : serve(input, options),
    );
    const navigation = app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    filter.focus();
    finishDocument(Response.json({ ...design, path: "tasks.md", revision: "r2" }));
    await navigation;
    await new Promise((resolve) => setTimeout(resolve, 1));
    fixture.detectChanges();

    expect(document.activeElement).toBe(filter);
    fixture.destroy();
  });

  it("uses the default relative range for a saved range without a kind and rolls it forward", async () => {
    const { app, server, fixture } = setup();
    server.state = {
      schemaVersion: 1,
      history: { from: "2026-01-01", to: "2026-01-31", timezone: "UTC", groupBy: "ticket", scale: "day" },
    };
    setNow(() => new Date("2026-10-24T12:00:00Z"));
    await TestBed.inject(DashboardCoordinator).start();
    expect(TestBed.inject(AppStore).historyRange()).toEqual({ kind: "relative", days: 30 });
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-09-25", "2026-10-24"]);
    setNow(() => new Date("2026-10-27T12:00:00Z"));
    server.calls.length = 0;
    await app.store.loadHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-09-25", "2026-10-24"]);
    app.store.evaluateHistory();
    await app.store.loadHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-09-28", "2026-10-27"]);
    expect(app.store.historyQuery()?.from).toBe("2026-09-28T00:00:00.000Z");
    expect(app.store.historyQuery()?.to).toBe("2026-10-28T00:00:00.000Z");
    fixture.destroy();
  });

  it("shows the server's version label in the footer", async () => {
    const { app, server, fixture } = setup();
    server.info = { timezone: "UTC", version: "0.3.9001 dev 50df7b8 (2026-10-28 09:12 UTC)" } as typeof server.info;
    await TestBed.inject(DashboardCoordinator).start();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(".page-footer .version-label")?.textContent).toBe(
      "0.3.9001 dev 50df7b8 (2026-10-28 09:12 UTC)",
    );
    fixture.destroy();
  });

  it("shows no version label when the server sends none", async () => {
    const { app, fixture } = setup();
    await TestBed.inject(DashboardCoordinator).start();
    fixture.detectChanges();
    expect(app.store.versionLabel()).toBe("");
    expect(fixture.nativeElement.querySelector(".version-label")).toBeNull();
    fixture.destroy();
  });

  it("accepts an existing protected session after a spent launch token", async () => {
    const { app, server, fixture } = setup();
    window.history.replaceState(null, "", "/ongoing#connect=already-used");
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) =>
      String(input) === "/api/bootstrap"
        ? Response.json({ error: "Launch token expired." }, { status: 401 })
        : serve(input, options));

    await TestBed.inject(DashboardCoordinator).start();

    expect(server.calls.filter((call) => call.path === "/api/info")).toHaveLength(1);
    expect(app.store.ready()).toBe(true);
    expect(app.unauthorized()).toBe(false);
    expect(window.location.hash).toBe("");
    fixture.destroy();
  });

  it("does not enter the workspace when a spent launch token cannot prove the existing session", async () => {
    const { app, fixture } = setup();
    window.history.replaceState(null, "", "/ongoing#connect=already-used");
    const requests: string[] = [];
    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      const path = String(input);
      requests.push(path);
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    });

    await TestBed.inject(DashboardCoordinator).start();

    expect(requests).toEqual(["/api/bootstrap", "/api/info"]);
    expect(app.store.ready()).toBe(false);
    expect(app.unauthorized()).toBe(true);
    expect(window.location.hash).toBe("");
    fixture.destroy();
  });

  it("shows a retry after startup failure and keeps startup retries single-flight", async () => {
    const { app, fixture } = setup();
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let catalogCalls = 0;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      if (String(input) === "/api/catalog" && catalogCalls++ === 0)
        return Response.json({ error: "Temporary catalog failure." }, { status: 503 });
      return serve(input, options);
    });

    await Promise.all([TestBed.inject(DashboardCoordinator).start(), TestBed.inject(DashboardCoordinator).start()]);

    expect(catalogCalls).toBe(1);
    expect(app.store.ready()).toBe(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Could not open your workspace");
    expect(fixture.nativeElement.textContent).toContain("Retry");
    await TestBed.inject(DashboardCoordinator).retryStartup();
    expect(app.store.ready()).toBe(true);
    fixture.destroy();
  });

  it("retries a network-failed launch token from memory without starting a browser interval", async () => {
    const { app, fixture, events } = setup();
    window.history.replaceState(null, "", "/ongoing#connect=retryable-token");
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    const tokens: string[] = [];
    let bootstrapCalls = 0;
    let finishBootstrap!: (response: Response) => void;
    const delayedBootstrap = new Promise<Response>((resolve) => { finishBootstrap = resolve; });
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      if (String(input) === "/api/bootstrap") {
        bootstrapCalls++;
        tokens.push(JSON.parse(options!.body as string).token);
        if (bootstrapCalls === 1) throw new TypeError("Failed to fetch");
        return delayedBootstrap;
      }
      return serve(input, options);
    });
    const interval = vi.spyOn(globalThis, "setInterval");

    await TestBed.inject(DashboardCoordinator).start();
    expect(app.store.ready()).toBe(false);
    expect(app.store.error()).toContain("Failed to fetch");
    expect(window.location.hash).toBe("");

    const retry = TestBed.inject(DashboardCoordinator).retryStartup();
    const duplicateRetry = TestBed.inject(DashboardCoordinator).retryStartup();
    expect(bootstrapCalls).toBe(2);
    expect(tokens).toEqual(["retryable-token", "retryable-token"]);
    finishBootstrap(Response.json({}));
    await Promise.all([retry, duplicateRetry]);

    expect(app.store.ready()).toBe(true);
    expect(interval.mock.calls).toHaveLength(0);
    expect(events.observers).toHaveLength(1);
    fixture.destroy();
  });

  it("does not write dates when History loads and saves the timezone only after the user chose it", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    app.store.evaluateHistory();
    await app.store.loadHistory();
    await app.store.loadHistory();
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(puts(server)).toHaveLength(0);
    await app.store.persistPreferences();
    expect(puts(server)).toHaveLength(1);
    const saved = puts(server)[0].body;
    expect(saved.history.range).toEqual({ kind: "relative", days: 30 });
    expect(saved.history).not.toHaveProperty("from");
    expect(saved.history).not.toHaveProperty("to");
    expect(saved.history).not.toHaveProperty("timezone");
    await acceptHistoryTimezone(app, "Europe/Warsaw");
    await app.store.persistPreferences();
    expect(puts(server).at(-1)!.body.history.timezone).toBe("Europe/Warsaw");
    fixture.destroy();
  });

  it("rejects an invalid timezone inline without querying or remembering it", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    app.store.evaluateHistory();
    await app.store.loadHistory();
    server.calls.length = 0;
    await acceptHistoryTimezone(app, "Mars/Olympus");
    expect(TestBed.inject(AppStore).historyTimezoneError()).toContain("Mars/Olympus");
    expect(app.store.timezone()).toBe("UTC");
    expect(server.calls).toHaveLength(0);
    await app.store.persistPreferences();
    expect(puts(server)[0].body.history).not.toHaveProperty("timezone");
    fixture.destroy();
  });

  it("keeps the previous zone, results and saved preferences when the server rejects a zone the browser accepts", async () => {
    const { app, server, fixture } = setup();
    server.rejectedZones = ["+02:00"];
    expect(validTimezone("+02:00")).toBe(true);
    app.store.setReady(true);
    app.store.evaluateHistory();
    await app.store.loadHistory();
    const before = TestBed.inject(AppStore).historyTimeline();
    const historyQuery = app.store.historyQuery();
    server.calls.length = 0;
    await acceptHistoryTimezone(app, "+02:00");
    expect(TestBed.inject(AppStore).historyTimezoneError()).toContain("+02:00");
    expect(app.store.timezone()).toBe("UTC");
    expect(TestBed.inject(AppStore).historyTimeline()).toBe(before);
    expect(app.store.historyQuery()).toBe(historyQuery);
    expect(app.store.error()).toBe("");
    expect(server.calls.map((c) => c.path)).toEqual(["/api/timeline"]);
    await app.store.persistPreferences();
    expect(puts(server)[0].body.history).not.toHaveProperty("timezone");
    // A zone both sides accept is still remembered, and it clears the message.
    await acceptHistoryTimezone(app, "Europe/Warsaw");
    expect(TestBed.inject(AppStore).historyTimezoneError()).toBe("");
    await app.store.persistPreferences();
    expect(puts(server).at(-1)!.body.history.timezone).toBe("Europe/Warsaw");
    fixture.destroy();
  });

  it("invalidates a delayed History response when the application shell is destroyed", async () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    app.store.evaluateHistory();
    let finish!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input) === "/api/timeline") return new Promise<Response>((resolve) => { finish = resolve; });
      return Response.json({});
    });
    const loading = app.store.loadHistory();
    expect(TestBed.inject(AppStore).historyLoading()).toBe(true);
    fixture.destroy();
    finish(Response.json(timeline));
    expect(await loading).toBe(false);
    expect(TestBed.inject(AppStore).historyTimeline()).toBeNull();
  });

  it("ignores a saved zone the server rejects and starts in the server zone", async () => {
    const { app, server, fixture } = setup();
    server.rejectedZones = ["America/Ciudad_Juarez"];
    server.state = { schemaVersion: 1, history: { timezone: "America/Ciudad_Juarez" } };
    await TestBed.inject(DashboardCoordinator).start();
    expect(app.store.timezone()).toBe("UTC");
    await app.store.persistPreferences();
    expect(puts(server)[0].body.history).not.toHaveProperty("timezone");
    fixture.destroy();
  });

  it("keeps a saved zone and starts normally when the start-up probe fails for another reason", async () => {
    const { app, server, fixture } = setup();
    server.timelineFailure = { status: 503, error: "Journal unavailable." };
    server.state = { schemaVersion: 1, history: { timezone: "Europe/Warsaw" } };
    await TestBed.inject(DashboardCoordinator).start();
    expect(app.store.ready()).toBe(true);
    expect(TestBed.inject(AppStore).timeRefreshRunning()).toBe(true);
    expect(app.store.timezone()).toBe("Europe/Warsaw");
    await app.store.persistPreferences();
    expect(puts(server)[0].body.history.timezone).toBe("Europe/Warsaw");
    fixture.destroy();
  });

  it("does not treat a 400 with another message as a rejected zone", async () => {
    const { app, server, fixture } = setup();
    server.timelineFailure = { status: 400, error: "Something else is wrong." };
    server.state = { schemaVersion: 1, history: { timezone: "Europe/Warsaw" } };
    await TestBed.inject(DashboardCoordinator).start();
    expect(app.store.ready()).toBe(true);
    expect(app.store.timezone()).toBe("Europe/Warsaw");
    await acceptHistoryTimezone(app, "Asia/Tokyo");
    expect(TestBed.inject(AppStore).historyTimezoneError()).toBe("");
    expect(app.store.timezone()).toBe("Europe/Warsaw");
    fixture.destroy();
  });

  it("rejects a range whose start follows its end before querying", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    app.store.evaluateHistory();
    server.calls.length = 0;
    const before = TestBed.inject(AppStore).historyRange();
    TestBed.inject(AppStore).setHistoryFromInput("2026-10-20");
    TestBed.inject(AppStore).setHistoryToInput("2026-10-10");
    if (TestBed.inject(AppStore).acceptHistoryDates()) await TestBed.inject(AppStore).loadHistory();
    expect(TestBed.inject(AppStore).historyRangeError()).toContain("From must not be after Through");
    expect(server.calls).toHaveLength(0);
    expect(TestBed.inject(AppStore).historyRange()).toBe(before);
    TestBed.inject(AppStore).setHistoryFromInput("2026-10-01");
    if (TestBed.inject(AppStore).acceptHistoryDates()) await TestBed.inject(AppStore).loadHistory();
    expect(TestBed.inject(AppStore).historyRangeError()).toBe("");
    expect(TestBed.inject(AppStore).historyRange()).toEqual({ kind: "custom", from: "2026-10-01", to: "2026-10-10" });
    expect(server.count("/api/timeline")).toBe(1);
    fixture.destroy();
  });

  it("keeps a focused day transient so the remembered range survives", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    setNow(() => new Date("2026-10-27T12:00:00Z"));
    app.store.evaluateHistory();
    TestBed.inject(AppStore).selectHistoryPreset(90);
    await TestBed.inject(AppStore).loadHistory();
    TestBed.inject(AppStore).focusHistoryDay("2026-10-20");
    await TestBed.inject(AppStore).loadHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-10-20", "2026-10-20"]);
    await app.store.persistPreferences();
    expect(puts(server).at(-1)!.body.history.range).toEqual({ kind: "relative", days: 90 });
    expect(JSON.stringify(puts(server).at(-1)!.body)).not.toContain("2026-10-20");
    TestBed.inject(AppStore).clearHistoryDayFocus();
    await TestBed.inject(AppStore).loadHistory();
    expect(TestBed.inject(AppStore).historyFocusedDay()).toBeNull();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-07-30", "2026-10-27"]);
    fixture.destroy();
  });
});

describe("coordinator teardown boundaries", () => {
  it("ignores a delayed bootstrap completion after session disposal", async () => {
    const { app, fixture, server } = setup();
    window.history.replaceState(null, "", "/ongoing#connect=one-shot");
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    vi.mocked(globalThis.fetch).mockImplementation((input) =>
      String(input) === "/api/bootstrap" ? pending : Promise.reject(new Error("Unexpected request after disposal")),
    );
    const start = TestBed.inject(DashboardCoordinator).start();
    await Promise.resolve();
    TestBed.inject(AppStore).disposeSession();
    finish(Response.json({}));
    await start;

    expect(app.store.ready()).toBe(false);
    expect(app.store.startupRetrying()).toBe(false);
    expect(server.calls).toEqual([]);
    expect(vi.mocked(globalThis.fetch)).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it("does not publish catalog, preferences, or startup completion after parallel loads finish post-disposal", async () => {
    const { app, fixture, server } = setup();
    const originalCatalog = app.store.catalog();
    let finishCatalog!: (response: Response) => void;
    const pendingCatalog = new Promise<Response>((resolve) => { finishCatalog = resolve; });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) =>
      String(input) === "/api/catalog" ? pendingCatalog : serve(input, options),
    );
    const start = TestBed.inject(DashboardCoordinator).start();
    await Promise.resolve();
    TestBed.inject(AppStore).disposeSession();
    finishCatalog(Response.json({ ...server.catalog, revision: "late" }));
    await start;

    expect(app.store.catalog()).toBe(originalCatalog);
    expect(app.store.versionLabel()).toBe("");
    expect(app.store.ready()).toBe(false);
    expect(server.count("/api/timeline")).toBe(0);
    fixture.destroy();
  });

  it("does not activate a live scope when visibility resume completes after disposal", async () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    const live = TestBed.inject(LiveSyncService);
    let finish!: () => void;
    vi.spyOn(live, "resume").mockImplementation(() => new Promise<boolean>((resolve) => { finish = () => resolve(true); }));
    const activate = vi.spyOn(TestBed.inject((await import("./dashboard-coordinator")).DashboardCoordinator), "activateLiveScope");
    const visible = app.coordinator.visibilityChanged();
    await Promise.resolve();
    app.store.disposeSession();
    finish();
    await visible;
    expect(activate).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it("unsubscribes the sole router listener so late navigation events cannot start work", () => {
    const { app, fixture, events, server } = setup();
    expect(events.observers).toHaveLength(1);
    app.store.disposeSession();
    events.next(new NavigationEnd(1, "/history", "/history"));
    expect(events.observers).toHaveLength(0);
    expect(server.calls).toEqual([]);
    fixture.destroy();
  });
});

describe("bounded preferences", () => {
  it("keeps the most recent 100 reading positions and 200 remembered documents", async () => {
    const { app, server, fixture } = setup();
    for (let i = 0; i < 150; i++) {
      seed({ document: { ...design, change: "c" + i } });
      readerOf(fixture).onScroll({ target: { scrollTop: i } } as unknown as Event);
    }
    const positions = Object.keys(app.store.preferences().positions!);
    expect(positions).toHaveLength(positionLimit);
    expect(positions.at(-1)).toBe("s:c149:design.md:");
    expect(app.store.preferences().positions!["s:c149:design.md:"]).toBe(149);
    expect(app.store.preferences().positions!["s:c0:design.md:"]).toBeUndefined();
    for (let i = 0; i < 250; i++) await app.store.loadDocument({ sourceId: "s", change: "d" + i, path: "design.md" });
    const documents = Object.keys(app.store.preferences().documents!);
    expect(documents).toHaveLength(documentLimit);
    expect(documents.at(-1)).toBe("s:d249");
    expect(documents).not.toContain("s:d0");
    expect(server.count("/api/document")).toBe(250);
    fixture.destroy();
  });

  it("reports repeated save failures once, without the global error", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    server.stateStatus = 413;
    await app.store.persistPreferences();
    expect(app.store.preferencesNotice()).toContain("could not be saved");
    const first = app.store.preferencesNotice();
    for (let i = 0; i < 3; i++) {
      app.store.setThemePreference(i % 2 ? "light" : "dark");
      await app.store.persistPreferences();
    }
    expect(puts(server)).toHaveLength(4);
    expect(app.store.preferencesNotice()).toBe(first);
    expect(app.store.error()).toBe("");
    TestBed.inject(AppStore).dismissPreferencesNotice();
    app.store.setThemePreference("light");
    await app.store.persistPreferences();
    expect(app.store.preferencesNotice()).toBe("");
    expect(app.store.error()).toBe("");
    expect(app.store.preferences().theme).toBe("light");
    fixture.destroy();
  });
});

describe("shared Search shell teardown", () => {
  it("cancels the debounce and prevents a delayed result from publishing after DashboardShell destruction", async () => {
    vi.useFakeTimers();
    const { fixture } = setup();
    const store = TestBed.inject(AppStore);
    let finish!: (response: Response) => void;
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>((resolve) => { finish = resolve; }));
    store.setSearchText("needle");
    await vi.advanceTimersByTimeAsync(300);
    expect(fetch).toHaveBeenCalledTimes(1);
    fixture.destroy();
    finish(Response.json({ matches: [], limitReached: false, unavailable: [] }));
    await vi.waitFor(() => expect(store.searchLoading()).toBe(false));
    expect(store.searchResults()).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("revision-driven updates", () => {
  async function open(app: DashboardShell, server: ReturnType<typeof setup>["server"], clock: { now: Date }) {
    app.store.setReady(true);
    setNow(() => clock.now);
    app.store.evaluateHistory();
    seedLiveSnapshot(server.catalog.journalSnapshot);
    const store = TestBed.inject(AppStore);
    store.setSearchText("needle");
    await store.search();
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
    primeLiveRevision();
    server.calls.length = 0;
  }

  describe("a load superseded by a foreground call of the same loader (ANALYSIS-702)", () => {
    const stubLive = (app: DashboardShell) => {
      TestBed.inject(LiveSyncService).liveConnection = {
        stop: async () => {},
        markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
        markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
        markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
        authorizationLost: () => {},
      } as any;
    };
    /** The first request of `path` waits for `release`; later requests are served by `later` (default: the fake server). */
    const holdFirst = (path: string, later?: () => Response) => {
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

    it("ends Live with no new revision when a scope change reloads the reviews during a live reconcile", async () => {
      const { app, fixture } = setup();
      app.store.setReady(true);
      primeLiveRevision();
      stubLive(app);
      const held = holdFirst("/api/reviews");

      const refresh = sendRevision( { documents: 2, dirty: ["documents"] });
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      app.selectAll();
      await vi.waitFor(() => expect(held.requests()).toBe(2));
      held.release(Response.json({ items: [], unavailable: [] }));
      await refresh;

      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
      expect(held.requests()).toBe(2);
      fixture.destroy();
    });

    it("still fails the reconcile when the newer call genuinely fails", async () => {
      const { app, fixture } = setup();
      app.store.setReady(true);
      primeLiveRevision();
      stubLive(app);
      const held = holdFirst("/api/reviews", () => Response.json({ error: "Reviews are unavailable." }, { status: 500 }));

      const refresh = sendRevision( { documents: 2, dirty: ["documents"] });
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      app.selectAll();
      await vi.waitFor(() => expect(held.requests()).toBe(2));
      held.release(Response.json({ items: [], unavailable: [] }));
      await refresh;

      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
      expect(TestBed.inject(LiveSyncService).revisionTracker.pending().length).toBeGreaterThan(0);
      fixture.destroy();
    });

    it("sets DashboardShell authorization state for a superseded search when the replacement is unauthorized", async () => {
      const { app, fixture } = setup();
      app.store.setReady(true);
      stubLive(app);
      const store = TestBed.inject(AppStore);
      store.setSearchText("needle");
      const held = holdFirst("/api/search", () => Response.json({ error: "Unauthorized." }, { status: 401 }));

      const superseded = store.search();
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      store.setSearchText("replacement");
      const newer = store.search();
      held.release(Response.json({ matches: [], limitReached: false, unavailable: [] }));

      expect(await newer).toBe(false);
      expect(await superseded).toBe(false);
      expect(app.unauthorized()).toBe(true);
      fixture.destroy();
    });

    it("sets DashboardShell authorization state for a search superseded by a cleared query", async () => {
      const { app, fixture } = setup();
      app.store.setReady(true);
      stubLive(app);
      const store = TestBed.inject(AppStore);
      store.setSearchText("needle");
      const held = holdFirst("/api/search");

      const superseded = store.search();
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      store.clearSearch();
      held.release(Response.json({ error: "Unauthorized." }, { status: 401 }));

      expect(await superseded).toBe(false);
      expect(app.unauthorized()).toBe(true);
      fixture.destroy();
    });

    it("keeps the journal revision pending when a live History reload is superseded by Load more (ANALYSIS-740)", async () => {
      const { app, fixture } = setup();
      const clock = { now: new Date("2026-10-27T10:00:00Z") };
      seed({ view: "history" });
      app.store.setReady(true);
      setNow(() => clock.now);
      app.store.evaluateHistory();
      await app.store.loadHistory();
      primeLiveRevision();
      stubLive(app);
      seed({ historyTimeline: { ...timeline, nextOffset: 10 } });
      const held = holdFirst("/api/timeline");

      const refresh = sendRevision( { journal: 2, dirty: ["journal"] });
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      const more = app.store.loadHistory(true);
      held.release(Response.json({ ...timeline, nextOffset: null }));
      await more;
      await refresh;

      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
      fixture.destroy();
    });
  });

  it("attaches task anchors again after the rendered document is replaced by a read-baseline refresh", async () => {
    const { app, fixture } = setup();
    fixture.detectChanges();
    try {
      const tasks = { ...design, tasks: [{ number: "1.2", text: "Implement", line: 2 }] };
      seed({ document: tasks });
      app.store.renderDocument(tasks);
      fixture.detectChanges();
      await new Promise((done) => setTimeout(done, 5));
      const host = fixture.nativeElement.querySelector("reader-overlay .markdown");
      const block = host.querySelector('[data-start="2"]') as HTMLElement;
      expect(block.id).toBe("task-1.2");
      block.removeAttribute("id");
      app.store.renderDocument(tasks);
      await new Promise((done) => setTimeout(done, 5));
      expect(host.querySelector('[data-start="2"]')!.id).toBe("task-1.2");
    } finally {
      fixture.destroy();
    }
  });

  it("does no REST work for identical vectors and has no periodic catalog poll", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await open(app, server, clock);
    const rendered = app.store.html();
    const current = app.store.document();
    const same = TestBed.inject(LiveSyncService).revisionTracker.desired()!;
    await TestBed.inject(LiveSyncService).receiveRevision(same);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...same, dirty: ["documents", "journal"] });
    expect(server.calls).toEqual([]);
    expect(puts(server)).toHaveLength(0);
    expect(app.store.html()).toBe(rendered);
    expect(app.store.document()).toBe(current);
    expect("timer" in DashboardShell).toBe(false);
    fixture.destroy();
  });

  it("settles the startup Snapshot and keeps duplicate checkpoints Live", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    app.store.setReady(true);
    setNow(() => clock.now);
    seed({ view: "history" });
    app.store.evaluateHistory();
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const initial = {
      instance: "startup-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 1,
      reads: 1,
      dirty: [],
    };

    await TestBed.inject(LiveSyncService).receiveRevision(initial);

    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).toBe(clock.now.toISOString());
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    const requestsAfterSnapshot = [...server.calls];
    await TestBed.inject(LiveSyncService).receiveRevision(initial);
    expect(server.calls).toEqual(requestsAfterSnapshot);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    fixture.destroy();
  });

  it("uses one Daily read for the initial Snapshot, overlapping activation, and journal or digest revisions", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    app.store.setReady(true);
    setNow(() => clock.now);
    seed({ view: "daily" });
    app.store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    let finishDaily!: (response: Response) => void;
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/daily") {
        server.calls.push({
          path: "/api/daily",
          method: options?.method ?? "GET",
          body: options?.body ? JSON.parse(options.body as string) : undefined,
        });
        return new Promise<Response>((resolve) => { finishDaily = resolve; });
      }
      return originalFetch(input, options);
    });
    const daily = { day: null, previousDay: null, nextDay: null, items: [], today: [] };
    const initial = {
      instance: "daily-startup-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };

    const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));
    const activation = app.coordinator.activateLiveScope(app.store.view());
    await Promise.resolve();
    expect(server.count("/api/daily")).toBe(1);
    finishDaily(Response.json(daily));
    await Promise.all([snapshot, activation]);

    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(AppStore).dailyData()?.digest).toEqual(daily);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");

    vi.mocked(globalThis.fetch).mockImplementation(originalFetch);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 6 });
    expect(server.count("/api/daily")).toBe(2);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 6, digests: 4 });
    expect(server.count("/api/daily")).toBe(3);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 7, digests: 5 });
    expect(server.count("/api/daily")).toBe(4);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    fixture.destroy();
  });

  it("keeps Daily journal and digest revisions pending when the single Daily read fails", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ view: "daily" });
    app.store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/daily") return originalFetch(input, options);
      server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: undefined });
      return Promise.resolve(Response.json({ error: "Daily unavailable." }, { status: 503 }));
    });
    const initial = {
      instance: "daily-failure-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };

    await TestBed.inject(LiveSyncService).receiveRevision(initial);

    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("digests");
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    expect(TestBed.inject(AppStore).dailyData()).toBeNull();
    fixture.destroy();
  });

  it("does not publish a superseded Daily response while the latest selected day is pending", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ view: "daily" });
    seed({ dailyDay: "2026-01-01" });
    app.store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const responses: Array<(response: Response) => void> = [];
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/daily") return originalFetch(input, options);
      server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return new Promise<Response>((resolve) => responses.push(resolve));
    });
    const initial = {
      instance: "daily-scope-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };
    const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));

    seed({ dailyDay: "2025-12-31" });
    bumpNavigationEpoch();
    const activation = app.coordinator.activateLiveScope(app.store.view());
    responses[0](Response.json({ day: "2026-01-01", previousDay: null, nextDay: null, items: [], today: [] }));
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(2));

    expect(TestBed.inject(AppStore).dailyDay()).toBe("2025-12-31");
    expect(TestBed.inject(AppStore).dailyData()).toBeNull();
    expect(TestBed.inject(AppStore).dailyLoading()).toBe(true);
    responses[1](Response.json({ day: "2025-12-31", previousDay: null, nextDay: null, items: [], today: [] }));
    await Promise.all([snapshot, activation]);

    expect(TestBed.inject(AppStore).dailyData()?.digest.day).toBe("2025-12-31");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    fixture.destroy();
  });

  it.each(["timezone", "repositories", "local-day"] as const)(
    "keeps reconciliation pending until the latest Daily %s scope succeeds",
    async (scopeChange) => {
      const { app, server, fixture } = setup();
      const clock = { now: new Date("2026-03-28T23:59:59.000Z") };
      app.store.setReady(true);
      setNow(() => clock.now);
      seed({ view: "daily" });
      seed({ dailyDay: "2026-03-25" });
      app.store.evaluateHistory();
      vi.spyOn(TestBed.inject(AppStore), "loadHistory").mockResolvedValue(true);
      vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
      vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
      TestBed.inject(LiveSyncService).liveConnection = {
        stop: async () => {},
        markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
        markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
        markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
      } as any;
      const responses: Array<(response: Response) => void> = [];
      const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
      vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
        if (String(input) !== "/api/daily") return originalFetch(input, options);
        server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
        return new Promise<Response>((resolve) => responses.push(resolve));
      });
      const initial = {
        instance: "daily-context-instance",
        catalog: 1,
        documents: 1,
        journal: 5,
        digests: 3,
        reads: 1,
        dirty: [],
      };
      const selectionEpoch = app.store.navigationEpoch();
      const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
      await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));

      let contextRefresh: Promise<unknown> = Promise.resolve();
      if (scopeChange === "timezone") {
        TestBed.inject(AppStore).setHistoryTimezoneInput("Europe/Warsaw");
        contextRefresh = acceptHistoryTimezone(app, "Europe/Warsaw");
      } else if (scopeChange === "repositories") {
        seed({ selectedRepos: ["r"] });
        contextRefresh = app.coordinator.refreshData();
      } else {
        clock.now = new Date("2026-03-29T00:00:01.000Z");
        TestBed.inject(AppStore).reevaluateTime();
      }
      expect(app.store.navigationEpoch()).toBe(selectionEpoch);
      if (scopeChange === "timezone") await vi.waitFor(() => expect(app.store.timezone()).toBe("Europe/Warsaw"));
      expect(server.count("/api/daily")).toBe(1);
      responses[0](Response.json({ day: "2026-03-25", previousDay: null, nextDay: null, items: [], today: [] }));
      await vi.waitFor(() => expect(server.count("/api/daily")).toBe(2));

      expect(TestBed.inject(AppStore).dailyData()).toBeNull();
      expect(TestBed.inject(AppStore).dailyLoading()).toBe(true);
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("reconnecting");
      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).not.toEqual([]);
      if (scopeChange === "timezone") expect(server.calls.filter((call) => call.path === "/api/daily")[1].body.timezone).toBe("Europe/Warsaw");
      if (scopeChange === "repositories") expect(server.calls.filter((call) => call.path === "/api/daily")[1].body.repositories).toEqual(["r"]);

      responses[1](Response.json({ day: "2026-03-25", previousDay: null, nextDay: null, items: [], today: [] }));
      await Promise.all([snapshot, contextRefresh]);
      expect(TestBed.inject(AppStore).dailyData()?.digest.day).toBe("2026-03-25");
      expect(TestBed.inject(AppStore).dailyLoading()).toBe(false);
      expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
      expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
      fixture.destroy();
    },
  );

  it("drains the latest Daily scope after a stale error and keeps a current authorization failure real", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ view: "daily" });
    seed({ dailyDay: "2026-01-01" });
    app.store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
      authorizationLost: vi.fn(),
    } as any;
    let failOld!: (response: Response) => void;
    const originalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/daily") return originalFetch(input, options);
      server.calls.push({ path: "/api/daily", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      if (server.count("/api/daily") === 1)
        return new Promise<Response>((resolve) => { failOld = resolve; });
      return Promise.resolve(Response.json({ error: "Latest authorization expired." }, { status: 401 }));
    });
    const initial = {
      instance: "daily-scope-error-instance",
      catalog: 1,
      documents: 1,
      journal: 5,
      digests: 3,
      reads: 1,
      dirty: [],
    };
    const snapshot = TestBed.inject(LiveSyncService).receiveRevision(initial);
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(1));
    seed({ dailyDay: "2025-12-31" });
    bumpNavigationEpoch();
    const activation = app.coordinator.activateLiveScope(app.store.view());
    failOld(Response.json({ error: "Old day unavailable." }, { status: 503 }));
    await vi.waitFor(() => expect(server.count("/api/daily")).toBe(2));
    await Promise.all([snapshot, activation]);

    expect(TestBed.inject(AppStore).dailyData()).toBeNull();
    expect(app.store.error()).toContain("Latest authorization expired.");
    expect(app.store.error()).not.toContain("Old day unavailable.");
    expect(app.unauthorized()).toBe(true);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("journal");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toContain("digests");
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    fixture.destroy();
  });

  it("loads Daily once when the active view changes after journal and digest updates", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ view: "history" });
    app.store.evaluateHistory();
    vi.spyOn(TestBed.inject(AppStore), "loadHistory").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadOngoing").mockResolvedValue(true);
    vi.spyOn(TestBed.inject(AppStore), "loadActivity").mockResolvedValue(true);
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    const initial = primeLiveRevision();
    await TestBed.inject(LiveSyncService).receiveRevision({ ...initial, journal: 2, digests: 2 });
    expect(server.count("/api/daily")).toBe(0);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);

    seed({ view: "daily" });
    await app.coordinator.activateLiveScope(app.store.view());

    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    fixture.destroy();
  });

  it("refreshes document-scoped data once on a document revision and leaves journal views alone", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await open(app, server, clock);
    server.catalog = { ...server.catalog, revision: "2" };
    server.document = { ...server.document, revision: "r2", text: "# Design\n\nUpdated" };
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(server.count("/api/search")).toBe(1);
    expect(server.count("/api/timeline")).toBe(0);
    expect(server.count("/api/reviews")).toBe(1);
    expect(server.count("/api/reads/summary")).toBe(1);
    expect(server.count("/api/catalog")).toBe(1);
    expect(server.count("/api/document")).toBe(1);
    expect(app.store.document()?.text).toContain("Updated");
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).not.toBeNull();
    fixture.destroy();
  });

  it("does not lose the reads revision when a same-document baseline response overlaps a document refresh", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    app.store.setReady(true);
    setNow(() => clock.now);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    expect(app.store.document()?.revision).toBe(server.document.revision);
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
    await vi.waitFor(() => expect(app.store.document()?.revision).toBe("r-next"));
    finishBaseline(Response.json({ revision: stored.revision, text: stored.text }));

    await refresh;
    expect(app.store.document()?.text).toContain("Latest text");
    expect(app.store.baseline()?.revision).toBe(stored.revision);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(server.count("/api/reads/get")).toBe(2);
    fixture.destroy();
  });

  it("keeps a comment draft and pending revisions when the baseline retry fails", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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
    await vi.waitFor(() => expect(app.store.document()?.revision).toBe("r-next"));
    finishBaseline(Response.json(stored));
    await refresh;

    expect(app.store.comment()).toBe("Unsaved comment");
    expect(app.store.document()?.text).toContain("Latest text");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual(["documents", "reads"]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    fixture.destroy();
  });

  it("releases reader focus captures after failed document and baseline requests", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ selectedChange: change });
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    fixture.detectChanges();
    const navFilter = fixture.nativeElement.querySelector(".document-navigation input") as HTMLInputElement;
    navFilter.focus();
    const captures = () => readerOf(fixture).retainedFocusCaptureCount;
    const baselineSize = captures();
    let failDocument = true;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/document" && failDocument) {
        failDocument = false;
        return Promise.resolve(Response.json({ error: "Unavailable" }, { status: 503 }));
      }
      if (String(input) === "/api/reads/get")
        return Promise.resolve(Response.json({ error: "Unavailable" }, { status: 503 }));
      return realFetch(input, options);
    });

    expect(await app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" })).toBe(false);
    expect.soft(captures()).toBe(baselineSize);

    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    pane.querySelector<HTMLElement>("[data-start]")!.focus();
    expect(await app.store.refreshOpenBaseline(app.store.navigationEpoch())).toBe(false);
    expect.soft(captures()).toBe(baselineSize);
    fixture.destroy();
  });

  it("releases a captured navigation element when its queued render restore becomes stale", async () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    seed({ selectedChange: change });
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    const navFilter = fixture.nativeElement.querySelector(".document-navigation input") as HTMLInputElement;
    navFilter.focus();
    vi.useFakeTimers();

    expect(await app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" })).toBe(true);
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(1);
    app.store.clearReaderDocument();
    await vi.runOnlyPendingTimersAsync();
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(0);
    fixture.destroy();
  });

  it("does not schedule through a detached document host or cancel the newer host capture", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ selectedChange: change });
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    vi.useFakeTimers();

    const hostA = readerOf(fixture).createPresentationBridge();
    app.store.detachReaderPresentation();
    app.store.attachReaderPresentation(hostA);
    const scheduleA = vi.spyOn(hostA, "scheduleLoadRestore");
    const navFilter = fixture.nativeElement.querySelector(".document-navigation input") as HTMLInputElement;
    navFilter.focus();

    let finishDocument!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/document" && JSON.parse(options?.body as string).path === "tasks.md")
        return new Promise<Response>((resolve) => { finishDocument = resolve; });
      return realFetch(input, options);
    });
    const opening = app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    await vi.waitFor(() => expect(finishDocument).toBeTypeOf("function"));

    app.store.detachReaderPresentation();
    const hostB = readerOf(fixture).createPresentationBridge();
    app.store.attachReaderPresentation(hostB);
    const scheduleBaselineB = vi.spyOn(hostB, "scheduleBaselineRestore");
    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    pane.querySelector<HTMLElement>("[data-start]")!.focus();
    const baseline = app.store.refreshOpenBaseline(app.store.navigationEpoch());
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBeGreaterThanOrEqual(1));
    await baseline;
    expect(scheduleBaselineB).toHaveBeenCalledOnce();
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(1);

    finishDocument(Response.json({ ...server.document, path: "tasks.md" }));
    expect(await opening).toBe(true);
    expect(scheduleA).not.toHaveBeenCalled();
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(1);
    expect(app.store.readerHasPendingPositionRestore()).toBe(false);
    await vi.runOnlyPendingTimersAsync();
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(0);
    fixture.destroy();
  });

  it("does not revive the same adapter object for a baseline read started in its old attachment", async () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    vi.useFakeTimers();

    const hostA = readerOf(fixture).createPresentationBridge();
    app.store.detachReaderPresentation();
    app.store.attachReaderPresentation(hostA);
    const scheduleA = vi.spyOn(hostA, "scheduleBaselineRestore");
    const readScrollA = vi.spyOn(hostA, "currentScrollTop");
    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    pane.querySelector<HTMLElement>("[data-start]")!.focus();
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get")
        return new Promise<Response>((resolve) => { finishBaseline = resolve; });
      return realFetch(input, options);
    });
    const refresh = app.store.refreshOpenBaseline(app.store.navigationEpoch());
    await vi.waitFor(() => expect(finishBaseline).toBeTypeOf("function"));

    app.store.detachReaderPresentation();
    app.store.attachReaderPresentation(hostA);
    finishBaseline(Response.json({ revision: "r1", text: "# Design" }));
    expect(await refresh).toBe(true);
    expect(readScrollA).not.toHaveBeenCalled();
    expect(scheduleA).not.toHaveBeenCalled();
    expect(app.store.readerHasPendingPositionRestore()).toBe(false);
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(0);
    await vi.runOnlyPendingTimersAsync();
    expect(readerOf(fixture).retainedFocusCaptureCount).toBe(0);
    fixture.destroy();
  });

  it("does not publish an initial baseline response after its document is closed", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get")
        return new Promise<Response>((resolve) => { finishBaseline = resolve; });
      return realFetch(input, options);
    });

    const opening = app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await vi.waitFor(() => expect(finishBaseline).toBeTypeOf("function"));
    app.store.clearReaderDocument();
    finishBaseline(Response.json({ revision: "r1", text: "# Design" }));
    expect(await opening).toBe(false);
    expect(app.store.document()).toBeNull();
    expect(app.store.baseline()).toBeNull();
    fixture.destroy();
  });

  it("does not let an older initial baseline overwrite the document opened after it", async () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    const held: { path: string; resolve: (response: Response) => void }[] = [];
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get") {
        const body = JSON.parse(options?.body as string);
        return new Promise<Response>((resolve) => held.push({ path: body.document.path, resolve }));
      }
      return realFetch(input, options);
    });

    const openingA = app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await vi.waitFor(() => expect(held.map((item) => item.path)).toEqual(["design.md"]));
    const openingB = app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    await vi.waitFor(() => expect(held.map((item) => item.path)).toEqual(["design.md", "tasks.md"]));
    held[1].resolve(Response.json({ revision: "r1", text: "# Tasks" }));
    expect(await openingB).toBe(true);
    expect(app.store.document()?.path).toBe("tasks.md");
    expect(app.store.baseline()?.text).toBe("# Tasks");
    held[0].resolve(Response.json({ revision: "r1", text: "# Design" }));
    expect(await openingA).toBe(true);
    expect(app.store.document()?.path).toBe("tasks.md");
    expect(app.store.baseline()?.text).toBe("# Tasks");
    fixture.destroy();
  });

  it("does not publish or auto-mark an initial baseline after authorization loss", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) === "/api/reads/get")
        return new Promise<Response>((resolve) => { finishBaseline = resolve; });
      return realFetch(input, options);
    });

    const opening = app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await vi.waitFor(() => expect(finishBaseline).toBeTypeOf("function"));
    TestBed.inject(LiveSyncService).invalidateAuthorization();
    finishBaseline(Response.json(null));
    expect(await opening).toBe(false);
    expect(app.store.document()).toBeNull();
    expect(app.store.baseline()).toBeNull();
    expect(server.count("/api/reads/mark")).toBe(0);
    fixture.destroy();
  });

  it("rejects an old selection baseline and follows up for the newer logical document", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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

    expect(app.store.document()?.path).toBe("tasks.md");
    expect(app.store.baseline()?.revision).toBe("current-baseline");
    expect(server.count("/api/reads/get")).toBe(2);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    fixture.destroy();
  });

  it("reconciles a newer selected document after an overlapped baseline is superseded", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    finishOldBaseline(Response.json({ revision: "stale", text: "# Old design" }));
    await refresh;

    expect(app.store.document()?.path).toBe("tasks.md");
    expect(app.store.baseline()?.revision).toBe("tasks-baseline");
    expect(server.count("/api/reads/get")).toBe(3);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    fixture.destroy();
  });

  it("reconciles a documents-only revision after navigation and an identical checkpoint", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    finishFirstCatalog(Response.json(server.catalog));
    await refresh;

    const catalogCount = server.count("/api/catalog");
    await sendRevision( documentsCheckpoint);
    expect(app.store.document()?.path).toBe("tasks.md");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(catalogCount).toBeGreaterThanOrEqual(2);
    expect(server.count("/api/catalog")).toBe(catalogCount);
    fixture.destroy();
  });

  it("does not steal focus or scroll changed while a read baseline is loading", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    seed({ comment: "Draft" });
    seed({ selection: { start: 0, end: 5, text: "Design" } });
    fixture.detectChanges();
    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    const oldPassage = pane.querySelector<HTMLElement>("[data-start]")!;
    const textarea = fixture.nativeElement.querySelector(".review-composer textarea") as HTMLTextAreaElement;
    oldPassage.focus();
    pane.scrollTop = 5;
    server.calls.length = 0;
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/reads/get") return realFetch(input, options);
      server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return new Promise<Response>((resolve) => { finishBaseline = resolve; });
    });

    const refresh = app.store.refreshOpenBaseline(app.store.navigationEpoch());
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBe(1));
    textarea.focus();
    seed({ comment: "Draft newer input" });
    fixture.detectChanges();
    pane.scrollTop = 41;
    finishBaseline(Response.json(null));
    expect(await refresh).toBe(true);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(document.activeElement).toBe(textarea);
    expect(textarea.value).toBe("Draft newer input");
    expect(pane.scrollTop).toBe(41);
    fixture.destroy();
  });

  it("keeps a newer connected input focused when the delayed reader-focus restore runs", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    seed({ selection: { start: 0, end: 5, text: "Design" } });
    fixture.detectChanges();
    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    const oldPassage = pane.querySelector<HTMLElement>("[data-start]")!;
    const textarea = fixture.nativeElement.querySelector(".review-composer textarea") as HTMLTextAreaElement;
    oldPassage.focus();
    server.calls.length = 0;
    let finishBaseline!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/reads/get") return realFetch(input, options);
      server.calls.push({ path: "/api/reads/get", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return new Promise<Response>((resolve) => { finishBaseline = resolve; });
    });

    const refresh = app.store.refreshOpenBaseline(app.store.navigationEpoch());
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBe(1));
    finishBaseline(Response.json(null));
    await refresh;
    textarea.focus();
    seed({ comment: "Keep focus here" });
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(document.activeElement).toBe(textarea);
    expect(textarea.value).toBe("Keep focus here");
    fixture.destroy();
  });

  it("releases foreground revision waiters and ignores a catalog response after destruction", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    seed({ saving: true });
    let finishCatalog!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => String(input) === "/api/catalog"
      ? new Promise<Response>((resolve) => { finishCatalog = resolve; })
      : realFetch(input, options));
    const refresh = sendRevision( { catalog: 2, dirty: ["catalog"] });
    await vi.waitFor(() => expect(finishCatalog).toBeTypeOf("function"));
    expect(app.store.readerForegroundWaiters()).toBeGreaterThan(0);

    app.ngOnDestroy();
    finishCatalog(Response.json({ ...server.catalog, revision: "late" }));
    await refresh;

    expect(app.store.readerForegroundWaiters()).toBe(0);
    expect(app.store.catalog()?.revision).toBe(server.catalog.revision);
    expect(server.count("/api/reads/get")).toBe(0);
    fixture.destroy();
  });

  it("does not start or publish Ongoing work when startup resumes after shell destruction", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-28T12:00:00.000Z"));
    const { app, server, fixture } = setup();
    const store = TestBed.inject(AppStore);
    let releaseState!: (response: Response) => void;
    const lateReads: { path: string; resolve: (response: Response) => void }[] = [];
    let stateHeld = false;
    let deferLateReads = false;
    let startupFinished = false;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      const path = String(input);
      const method = options?.method ?? "GET";
      const body = options?.body ? JSON.parse(options.body as string) : undefined;
      if (path === "/api/state" && method === "GET" && !stateHeld) {
        stateHeld = true;
        return new Promise<Response>((resolve) => { releaseState = resolve; });
      }
      if (deferLateReads && (path === "/api/timeline" || path === "/api/ongoing/unlinked")) {
        server.calls.push({ path, method, body });
        return new Promise<Response>((resolve) => lateReads.push({ path, resolve }));
      }
      return realFetch(input, options);
    });
    const lateRow: Row = {
      id: "after-destroy", repository: "r", title: "Late work", status: "in_progress", firstAt: "2026-10-27T10:00:00Z", startedAt: null,
      lastAt: "2026-10-27T10:00:00Z", elapsedSeconds: 0, activityDates: [], completionDates: [], resumedDates: [], changes: [], tickets: [],
      observationCount: 1, visibleCount: 1, clippedStart: false,
    };

    const starting = TestBed.inject(DashboardCoordinator).start().finally(() => { startupFinished = true; });
    await vi.waitFor(() => expect(releaseState).toBeTypeOf("function"));
    fixture.destroy();
    deferLateReads = true;
    releaseState(Response.json(server.state));
    while (!startupFinished || lateReads.length > 0) {
      await vi.waitFor(() => startupFinished || lateReads.length > 0);
      const pending = lateReads.splice(0);
      for (const request of pending) request.resolve(Response.json(
        request.path === "/api/timeline" ? { ...timeline, rows: [lateRow] } : { snapshot: 1, entries: [], truncated: false },
      ));
    }
    await starting;

    expect(store.timeRefreshRunning()).toBe(false);
    const tickBeforeAdvance = store.tick();
    const callsBeforeAdvance = server.calls.length;
    await vi.advanceTimersByTimeAsync(60_001);
    expect(store.tick()).toBe(tickBeforeAdvance);
    expect(server.calls.length).toBe(callsBeforeAdvance);
    store.setTimezone("Europe/Warsaw");
    seed({ activity: [...store.activity()] });
    expect(store.timeRefreshRunning()).toBe(false);
    await vi.advanceTimersByTimeAsync(60_001);
    expect(store.tick()).toBe(tickBeforeAdvance);
    expect(server.calls.length).toBe(callsBeforeAdvance);

    expect(store.ongoing()).toEqual([]);
    expect(store.ongoingQuery()).toBeNull();
    expect(store.ongoingReady()).toBe(false);
    expect(store.ongoingLoading()).toBe(false);
    const requestsBeforeDisposedCall = server.count("/api/timeline") + server.count("/api/ongoing/unlinked");
    expect(await store.loadOngoing()).toBe(false);
    expect(server.count("/api/timeline") + server.count("/api/ongoing/unlinked")).toBe(requestsBeforeDisposedCall);
  });

  it("does not request an Ongoing next page or unlinked entries after destruction during page one", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    server.calls.length = 0;
    let finishPage!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/timeline") return realFetch(input, options);
      server.calls.push({ path: "/api/timeline", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return new Promise<Response>((resolve) => { finishPage = resolve; });
    });
    const loading = app.store.loadOngoing();
    await vi.waitFor(() => expect(server.count("/api/timeline")).toBe(1));

    app.ngOnDestroy();
    finishPage(Response.json({ ...timeline, nextOffset: 10 }));
    expect(await loading).toBe(false);

    expect(server.count("/api/timeline")).toBe(1);
    expect(server.count("/api/ongoing/unlinked")).toBe(0);
    fixture.destroy();
  });

  it("does not paginate or read unlinked entries after destruction during a later Ongoing page", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    server.calls.length = 0;
    let finishSecondPage!: (response: Response) => void;
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/timeline") return realFetch(input, options);
      const count = server.count("/api/timeline") + 1;
      server.calls.push({ path: "/api/timeline", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return count === 1
        ? Promise.resolve(Response.json({ ...timeline, nextOffset: 10 }))
        : new Promise<Response>((resolve) => { finishSecondPage = resolve; });
    });
    const loading = app.store.loadOngoing();
    await vi.waitFor(() => expect(server.count("/api/timeline")).toBe(2));

    app.ngOnDestroy();
    finishSecondPage(Response.json({ ...timeline, nextOffset: 20 }));
    expect(await loading).toBe(false);

    expect(server.count("/api/timeline")).toBe(2);
    expect(server.count("/api/ongoing/unlinked")).toBe(0);
    fixture.destroy();
  });

  it("stops revision follow-up after a protected reconciliation request returns 401", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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

    expect(app.unauthorized()).toBe(true);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    expect(server.count("/api/reads/get")).toBe(1);
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual(["reads"]);
    fixture.destroy();
  });

  it("refreshes only the active History snapshot on journal changes", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    seed({ view: "history" });
    app.store.setReady(true);
    setNow(() => clock.now);
    app.store.evaluateHistory();
    await app.store.loadHistory();
    primeLiveRevision();
    server.calls.length = 0;
    await sendRevision( { journal: 2, dirty: ["journal"] });
    expect(server.count("/api/timeline")).toBe(1);
    expect(server.count("/api/ongoing/unlinked")).toBe(0);
    expect(server.count("/api/reviews")).toBe(0);
    fixture.destroy();
  });

  it("reloads full document metadata after a documents-only archive change without retransmitting unchanged text", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await open(app, server, clock);
    server.catalog = {
      ...server.catalog,
      changes: [{ ...change, directoryName: "2026-10-27-demo", archived: true }],
    };
    server.document = { ...design, archived: true, canComment: false };
    await sendRevision( { documents: 2, dirty: ["documents"] });
    const read = server.calls.find((c) => c.path === "/api/document");
    expect(read).toBeDefined();
    expect(read!.body).not.toHaveProperty("knownRevision");
    expect(app.store.document()?.archived).toBe(true);
    expect(app.store.document()?.canComment).toBe(false);
    fixture.destroy();
  });

  it("keeps unchanged document validation conditional when its archive metadata is stable", async () => {
    const { app, server, fixture } = setup();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await open(app, server, clock);

    server.calls.length = 0;
    await sendRevision( { documents: 2, dirty: ["documents"] });

    const read = server.calls.find((c) => c.path === "/api/document");
    expect(read).toBeDefined();
    expect(read!.body.knownRevision).toBe(design.revision);
    expect(app.store.document()?.archived).toBe(false);
    expect(app.store.document()?.canComment).toBe(true);
    fixture.destroy();
  });

  it("retains document invalidation during comment saving and reads it after the save settles", async () => {
    const { app, server, fixture } = setup();
    app.store.setReady(true);
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
    primeLiveRevision();
    server.document = { ...server.document, revision: "r2", text: "# Design\n\nSaved after external edit" };
    seed({ saving: true });
    server.calls.length = 0;
    const refresh = sendRevision( { documents: 2, dirty: ["documents"] });
    await vi.waitFor(() => expect(server.count("/api/catalog")).toBe(1));
    expect(server.count("/api/document")).toBe(0);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("reconnecting");
    seed({ saving: false });
    app.store.releaseForegroundWaiters();
    await refresh;
    expect(server.count("/api/document")).toBe(1);
    expect(app.store.document()?.text).toContain("Saved after external edit");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).not.toBeNull();
    fixture.destroy();
  });

  it("shows an accessible paused status and preserves the last successful refresh", () => {
    const { app, fixture } = setup();
    app.store.setReady(true);
    TestBed.inject(LiveSyncService).setLiveStatus("paused");
    TestBed.inject(LiveSyncService).lastSuccessfulRefresh.set("2026-10-27T10:00:00.000Z");
    fixture.detectChanges();
    const status = fixture.nativeElement.querySelector(".live-status") as HTMLElement;
    const announcer = fixture.nativeElement.querySelector("[data-testid=live-announcer]") as HTMLElement;
    expect(announcer.getAttribute("role")).toBe("status");
    expect(announcer.getAttribute("aria-live")).toBe("polite");
    expect(announcer.textContent).toContain("Updates paused");
    expect(status.dataset["state"]).toBe("paused");
    expect(status.textContent).toContain("Updates paused");
    expect(status.textContent).toContain("Last successful refresh");
    expect(status.querySelector("button")?.textContent).toContain("Retry updates");
    fixture.destroy();
  });

  describe("connection status inside the open reader", () => {
    async function openReader() {
      const ctx = setup();
      ctx.app.store.setReady(true);
      await ctx.app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
      ctx.fixture.detectChanges();
      return ctx;
    }
    const reader = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement.querySelector(".reader-live") as HTMLElement;

    for (const [state, label] of [["live", "Live"], ["reconnecting", "Reconnecting"], ["paused", "Updates paused"]] as const) {
      it(`shows ${state} truthfully, with one live region and a state-bound dot`, async () => {
        const { app, fixture } = await openReader();
        TestBed.inject(LiveSyncService).setLiveStatus(state);
        TestBed.inject(LiveSyncService).lastSuccessfulRefresh.set("2026-10-27T10:00:00.000Z");
        fixture.detectChanges();
        // Reconnecting is presented only after the grace period; paused and Live are immediate.
        if (state === "reconnecting") {
          TestBed.inject(LiveSyncService)["reconnectingLong"].set(true);
          fixture.detectChanges();
        }
        const el = reader(fixture);
        expect(el.dataset["state"]).toBe(state);
        expect(el.textContent).toContain(label);
        expect(el.textContent).toContain("Last successful refresh");
        expect(!!el.querySelector("button")).toBe(state === "paused");
        const dot = fixture.nativeElement.querySelector(".reader-meta .live-dot") as HTMLElement;
        expect(dot.dataset["state"]).toBe(state);
        const announcer = fixture.nativeElement.querySelector("[data-testid=live-announcer]") as HTMLElement;
        expect(announcer.getAttribute("role")).toBeNull();
        expect(fixture.nativeElement.querySelector(".live-indicator").dataset["state"]).toBe(state);
        expect(fixture.nativeElement.querySelectorAll("[role=status][data-state]").length).toBe(1);
        fixture.destroy();
      });
    }

    it("retries once from the reader without closing it or touching the document", async () => {
      const { app, fixture } = await openReader();
      const retry = vi.fn(async () => {});
      const stop = vi.fn();
      TestBed.inject(LiveSyncService).liveConnection = { retry, stop } as never;
      TestBed.inject(LiveSyncService).setLiveStatus("paused");
      fixture.detectChanges();
      const before = app.store.document();
      const button = reader(fixture).querySelector("button") as HTMLButtonElement;
      expect(button.type).toBe("button");
      // A pointer press must not steal focus from an active review draft.
      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      button.dispatchEvent(press);
      expect(press.defaultPrevented).toBe(true);
      button.click();
      await vi.waitFor(() => expect(retry).toHaveBeenCalledTimes(1));
      await fixture.whenStable();
      expect(app.store.document()).toBe(before);
      expect(fixture.nativeElement.querySelector(".reader")).not.toBeNull();
      fixture.destroy();
    });

    it("restores the header status live region when the reader closes", async () => {
      const { app, fixture } = await openReader();
      readerOf(fixture).closeDocument();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector(".reader-live")).toBeNull();
      expect((fixture.nativeElement.querySelector("[data-testid=live-announcer]") as HTMLElement).getAttribute("role")).toBe("status");
      fixture.destroy();
    });
  });

  it("expires an Ongoing card exactly seven days after its last recorded instant without REST reads", async () => {
    vi.useFakeTimers();
    const start = new Date("2026-10-07T23:59:59.999Z");
    vi.setSystemTime(start);
    const { app, server, fixture } = setup();
    setNow(() => new Date());
    app.store.setReady(true);
    seed({ unlinked: [{
      id: "entry",
      repository: "r",
      change: null,
      status: "in_progress",
      summary: "Small task",
      occurredAt: "2026-10-01T00:00:00.000Z",
      agent: null,
      branch: null,
      tickets: [],
    }] , ongoingScope: "[]" });
    app.store.evaluateHistory();
    expect(app["store"].fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(true);
    TestBed.inject(AppStore).startTimeRefresh();
    await vi.advanceTimersByTimeAsync(1);
    expect(app["store"].fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(false);
    expect(server.calls).toEqual([]);
    fixture.destroy();
  });

  it("schedules quiet state by selected-zone calendar day and keeps explicit History dates unchanged", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T22:59:59.999Z"));
    const { app, server, fixture } = setup();
    setNow(() => new Date());
    app.store.setTimezone("Europe/Warsaw");
    app.store.setReady(true);
    seed({ activity: [{ repository: "r", change: "demo", firstAt: "2026-10-23T12:00:00.000Z", lastAt: "2026-10-23T12:00:00.000Z", lastStatus: "in_progress" }] });
    seed({ activityScope: "[]" });
    app.store.evaluateHistory();
    const card = app["store"].fullBoard().in_progress.find((item) => item.kind === "change")!;
    expect(app["store"].quiet(card)).toBe(false);
    TestBed.inject(AppStore).startTimeRefresh();
    await vi.advanceTimersByTimeAsync(1);
    expect(app["store"].quiet(card)).toBe(true);
    expect(server.calls).toEqual([]);

    seed({ view: "history" });
    TestBed.inject(AppStore).setHistoryFromInput("2026-10-01");
    TestBed.inject(AppStore).setHistoryToInput("2026-10-03");
    expect(TestBed.inject(AppStore).acceptHistoryDates()).toBe(true);
    app.store.evaluateHistory();
    const loadHistory = vi.spyOn(TestBed.inject(AppStore), "loadHistory").mockResolvedValue(true);
    const fixed = [TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()];
    vi.setSystemTime(new Date("2026-11-07T00:10:00Z"));
    TestBed.inject(AppStore).reevaluateTime();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(fixed);
    expect(loadHistory).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it("reevaluates relative History at Warsaw midnight after the 23-hour DST day without unrelated reads or writes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    const { app, server, fixture } = setup();
    setNow(() => new Date());
    app.store.setTimezone("Europe/Warsaw");
    seed({ view: "history" });
    TestBed.inject(AppStore).selectHistoryPreset(7);
    app.store.setReady(true);
    app.store.evaluateHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-03-23", "2026-03-29"]);
    expect(TestBed.inject(AppStore).nextTimeBoundary() - Date.now()).toBe(23 * 60 * 60 * 1000);
    await app.store.loadHistory();
    TestBed.inject(AppStore).startTimeRefresh();
    server.calls.length = 0;

    vi.setSystemTime(new Date("2026-03-29T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    await vi.waitFor(() => expect(server.count("/api/timeline")).toBe(1));
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-03-24", "2026-03-30"]);
    expect(server.calls.map((call) => call.path)).toEqual(["/api/timeline"]);
    expect(server.count("/api/state", "PUT")).toBe(0);
    expect(app.store.error()).toBe("");

    TestBed.inject(AppStore).setHistoryFromInput("2026-03-01");
    TestBed.inject(AppStore).setHistoryToInput("2026-03-10");
    expect(TestBed.inject(AppStore).acceptHistoryDates()).toBe(true);
    app.store.evaluateHistory();
    TestBed.inject(AppStore).startTimeRefresh();
    server.calls.length = 0;
    vi.setSystemTime(new Date("2026-03-30T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    await Promise.resolve();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-03-01", "2026-03-10"]);
    expect(server.calls).toEqual([]);

    TestBed.inject(AppStore).focusHistoryDay("2026-03-12");
    app.store.evaluateHistory();
    TestBed.inject(AppStore).startTimeRefresh();
    vi.setSystemTime(new Date("2026-03-31T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    await Promise.resolve();
    expect(TestBed.inject(AppStore).historyFocusedDay()).toBe("2026-03-12");
    expect(server.calls).toEqual([]);
    fixture.destroy();
  });

  it("routes History rollovers through the final loader instance and keeps custom and focused ranges guarded", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    const { app, server, fixture } = setup();
    setNow(() => new Date());
    app.store.setTimezone("Europe/Warsaw");
    seed({ view: "history" });
    const store = TestBed.inject(AppStore);
    store.selectHistoryPreset(7);
    app.store.setReady(true);
    app.store.evaluateHistory();
    const loadHistory = vi.spyOn(store, "loadHistory").mockResolvedValue(true);
    store.startTimeRefresh();
    server.calls.length = 0;

    vi.setSystemTime(new Date("2026-03-29T22:00:00.000Z"));
    store.reevaluateTime();
    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(server.calls).toEqual([]);
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-03-24", "2026-03-30"]);

    store.setHistoryFromInput("2026-03-01");
    store.setHistoryToInput("2026-03-10");
    expect(store.acceptHistoryDates()).toBe(true);
    app.store.evaluateHistory();
    store.startTimeRefresh();
    vi.setSystemTime(new Date("2026-03-30T22:00:00.000Z"));
    store.reevaluateTime();
    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(server.calls).toEqual([]);

    store.focusHistoryDay("2026-03-12");
    app.store.evaluateHistory();
    store.startTimeRefresh();
    vi.setSystemTime(new Date("2026-03-31T22:00:00.000Z"));
    store.reevaluateTime();
    expect(store.historyFocusedDay()).toBe("2026-03-12");
    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(server.calls).toEqual([]);
    fixture.destroy();
  });

  it("loads Daily for the new Warsaw day while retaining an explicitly selected past day", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-29T21:59:59.999Z"));
    const { app, server, fixture } = setup();
    setNow(() => new Date());
    app.store.setTimezone("Europe/Warsaw");
    seed({ view: "daily" });
    seed({ dailyDay: "2026-03-25" });
    app.store.setReady(true);
    app.store.evaluateHistory();
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
    } as any;
    primeLiveRevision();
    const dailyLine = (id: string, summary: string) => ({
      id,
      title: "Current work",
      repository: "r",
      tickets: [],
      changes: [],
      status: "in_progress",
      primary: {
        id: id + "-entry",
        repository: "r",
        change: null,
        status: "in_progress",
        summary,
        occurredAt: new Date().toISOString(),
        agent: null,
        branch: null,
        tickets: [],
      },
      others: [],
    });
    server.daily = {
      day: "2026-03-25",
      previousDay: "2026-03-24",
      nextDay: "2026-03-26",
      items: [],
      today: [dailyLine("today-before", "Before rollover")],
    };
    expect(await TestBed.inject(AppStore).refreshDaily()).toBe(true);
    expect(TestBed.inject(AppStore).dailyData()?.before).toBe("2026-03-28T23:00:00.000Z");
    expect(TestBed.inject(AppStore).dailyData()?.digest.today[0]?.primary.summary).toBe("Before rollover");
    const store = TestBed.inject(AppStore);
    const reloadDaily = store.refreshDaily.bind(store);
    const refreshDaily = vi.spyOn(store, "refreshDaily").mockImplementation((retryFailed) => reloadDaily(retryFailed));
    store.startTimeRefresh();
    server.calls.length = 0;

    server.daily = {
      ...server.daily,
      today: [dailyLine("today-after", "After rollover")],
    };
    vi.setSystemTime(new Date("2026-03-29T22:00:00.000Z"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refreshDaily).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(TestBed.inject(AppStore).dailyData()?.digest.today[0]?.id).toBe("today-after"));
    expect(server.count("/api/daily")).toBe(1);
    expect(TestBed.inject(AppStore).dailyLoading()).toBe(false);
    expect(app.store.error()).toBe("");
    expect(TestBed.inject(AppStore).dailyData()?.before).toBe("2026-03-29T22:00:00.000Z");
    expect(TestBed.inject(AppStore).dailyDay()).toBe("2026-03-25");
    expect(server.calls.find((call) => call.path === "/api/daily")?.body).toEqual({
      before: "2026-03-29T22:00:00.000Z",
      timezone: "Europe/Warsaw",
      repositories: [],
      day: "2026-03-25",
    });
    expect(server.count("/api/catalog")).toBe(0);
    expect(server.count("/api/state", "PUT")).toBe(0);
    expect(server.calls.some((call) => call.path.includes("observations"))).toBe(false);
    fixture.destroy();
  });

  it("reevaluates a long-hidden Ongoing view before one authoritative resume while preserving its route and draft", async () => {
    const { app, server, fixture, hidden } = setup();
    app.store.setReady(true);
    seed({ view: "ongoing" });
    await app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    seed({ comment: "Keep this draft" });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    setNow(() => new Date());
    app.store.setTimezone("Europe/Warsaw");
    seed({ activity: [{
      repository: "r",
      change: "demo",
      firstAt: "2026-03-15T10:00:00.000Z",
      lastAt: "2026-03-15T10:00:00.000Z",
      lastStatus: "in_progress",
    }] });
    seed({ unlinked: [{
      id: "stale-entry",
      repository: "r",
      change: null,
      status: "in_progress",
      summary: "Old task",
      occurredAt: "2026-03-22T00:00:00.000Z",
      agent: null,
      branch: null,
      tickets: [],
    }], ongoingScope: "[]" });
    seed({ activityScope: "[]" });
    seed({ activityKey: "1|[]" });
    app.store.evaluateHistory();
    const changeCard = app["store"].fullBoard().in_progress.find((card) => card.kind === "change")!;
    expect(app["store"].quiet(changeCard)).toBe(false);
    expect(app["store"].fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(true);
    primeLiveRevision();

    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/ongoing/unlinked") return realFetch(input, options);
      server.calls.push({ path: "/api/ongoing/unlinked", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return Promise.resolve(Response.json({ entries: app["store"].unlinked(), truncated: false }));
    });
    const liveStatesWereReconciled = [] as boolean[];
    const live = {
      resume: vi.fn(async () => TestBed.inject(LiveSyncService).applyRevisionSnapshot({
        instance: "fixture-instance",
        catalog: 1,
        documents: 2,
        journal: 1,
        digests: 1,
        reads: 1,
        dirty: ["documents"],
      }, true)),
      markReconciled: vi.fn(() => {
        liveStatesWereReconciled.push(
          TestBed.inject(LiveSyncService).lastSuccessfulRefresh() !== null
          && TestBed.inject(AppStore).historyEvaluatedDate() === "2026-04-06"
          && app["store"].quiet(app["store"].fullBoard().in_progress.find((card) => card.kind === "change")!)
          && !app["store"].fullBoard().in_progress.some((card) => card.kind === "adhoc"),
        );
        TestBed.inject(LiveSyncService).setLiveStatus("live");
      }),
      markPaused: vi.fn(() => TestBed.inject(LiveSyncService).setLiveStatus("paused")),
      markReconciling: vi.fn(() => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting")),
      stop: async () => {},
    };
    TestBed.inject(LiveSyncService).liveConnection = live as any;
    server.calls.length = 0;
    TestBed.inject(AppStore).startTimeRefresh();
    hidden.mockReturnValue(true);
    await app.coordinator.visibilityChanged();
    expect(live.resume).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    vi.setSystemTime(new Date("2026-04-06T12:00:00.000Z"));
    hidden.mockReturnValue(false);
    await app.coordinator.visibilityChanged();

    expect(live.resume).toHaveBeenCalledTimes(1);
    expect(liveStatesWereReconciled.length).toBeGreaterThan(0);
    expect(liveStatesWereReconciled.every(Boolean)).toBe(true);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).toBe(new Date().toISOString());
    expect(app.view()).toBe("ongoing");
    expect(app.store.document()?.path).toBe("design.md");
    expect(app.store.comment()).toBe("Keep this draft");
    expect(app["store"].quiet(app["store"].fullBoard().in_progress.find((card) => card.kind === "change")!)).toBe(true);
    expect(app["store"].fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(false);
    expect(server.count("/api/catalog")).toBe(1);
    expect(server.count("/api/state", "PUT")).toBe(0);
    expect(server.calls.some((call) => call.path.includes("observations"))).toBe(false);
    expect(app.store.observations()).toEqual([]);
    fixture.destroy();
    expect(TestBed.inject(AppStore).timeRefreshRunning()).toBe(false);
  });
});
