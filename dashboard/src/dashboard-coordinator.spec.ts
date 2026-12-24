import { TestBed } from "@angular/core/testing";
import { Router, NavigationEnd } from "@angular/router";
import { Subject } from "rxjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardCoordinator, type DashboardBrowserAdapter } from "./dashboard-coordinator";
import { AppStore } from "./state/app-store";
import { LiveSyncService } from "./state/live-sync";
import { setNow } from "./state/app-store.testing";
import type { Catalog, Preferences, Timeline } from "./models";
import { archiveCatalog, demoCatalog, demoChange as change } from "./fixtures.testing";
import { seed } from "./state/app-store.testing";
import { routerStub, attachCoordinator } from "./mount.testing";
import { seedReviews, item, change as reviewChange } from "./reviews-server.testing";
import { dailyRouter, seedDaily, flush, type DailyOptions } from "./daily-fixtures.testing";
import { journalStore, puts } from "./journal-server.testing";

const timeline: Timeline = { snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } };

function setupCoordinator(options: { state?: Preferences; infoStatus?: number; path?: string; hash?: string } = {}) {
  const calls: { path: string; body?: any }[] = [];
  const catalog = {
    repositories: [{ id: "r", label: "Project" }], sources: [], changes: [], launchRepository: "r", revision: "1", notices: [], journalSnapshot: 2,
  } as Catalog;
  const server = {
    catalog,
    state: options.state ?? { schemaVersion: 1 } as Preferences,
    infoStatus: options.infoStatus ?? 200,
    calls,
    timezoneRepositories: [] as string[][],
  };
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const path = String(input);
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ path, body });
    if (path === "/api/bootstrap") return Response.json({}, { status: 200 });
    if (path === "/api/catalog") return Response.json(server.catalog);
    if (path === "/api/state" && init?.method === "PUT") return new Response(null, { status: 204 });
    if (path === "/api/state") return Response.json(server.state);
    if (path === "/api/info") return server.infoStatus === 200
      ? Response.json({ timezone: "UTC", version: "coordinator-test" })
      : Response.json({ error: "Unauthorized." }, { status: server.infoStatus });
    if (path === "/api/timeline") {
      server.timezoneRepositories.push(body.repositories);
      return Response.json(timeline);
    }
    if (path === "/api/ongoing/unlinked") return Response.json({ snapshot: 1, entries: [], truncated: false });
    if (path === "/api/ongoing") return Response.json({ snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } });
    if (path === "/api/daily") return Response.json({ day: null, previousDay: null, nextDay: null, items: [], today: [] });
    if (path === "/api/reviews") return Response.json({ items: [], unavailable: [] });
    if (path === "/api/reads/summary") return Response.json({ entries: {} });
    throw new Error("Unexpected request: " + path);
  });

  const events = new Subject();
  const router = {
    events,
    url: options.path ?? "/ongoing",
    navigate: vi.fn().mockResolvedValue(true),
    navigateByUrl: vi.fn(async (url: string) => { router.url = url; return true; }),
    parseUrl(url: string) {
      const parsed = new URL(url, "http://worklog.local");
      const queryParams: Record<string, string> = {};
      parsed.searchParams.forEach((value, key) => { queryParams[key] = value; });
      return { root: { children: { primary: { segments: parsed.pathname.split("/").filter(Boolean).map((path) => ({ path })) } } }, queryParams };
    },
  };
  TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
  const store = TestBed.inject(AppStore);
  setNow(() => new Date("2026-10-28T12:00:00Z"));
  const location = { hash: options.hash ?? "", pathname: options.path ?? "/ongoing", search: "" };
  const browser: DashboardBrowserAdapter = {
    readLaunchLocation: vi.fn(() => ({ ...location })),
    removeLaunchFragment: vi.fn((pathname, search) => { location.hash = ""; location.pathname = pathname; location.search = search; }),
    applyTheme: vi.fn(),
    isHidden: vi.fn(() => false),
  };
  const coordinator = TestBed.inject(DashboardCoordinator);
  coordinator.attach(browser);
  return { coordinator, store, server, router, events, browser, location };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("DashboardCoordinator startup ownership", () => {
  it("proves a spent launch token through the protected info endpoint using the typed browser adapter", async () => {
    const { coordinator, store, server, browser, location } = setupCoordinator({ hash: "#connect=spent-token" });
    const normalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      const path = String(input);
      if (path === "/api/bootstrap" || path === "/api/info") server.calls.push({ path, body: init?.body });
      if (path === "/api/bootstrap") return Response.json({ error: "Launch token expired." }, { status: 401 });
      if (path === "/api/info") return Response.json({ timezone: "UTC", version: "valid-cookie" });
      return normalFetch(input);
    });

    await coordinator.start();

    expect(store.ready()).toBe(true);
    expect(store.versionLabel()).toBe("valid-cookie");
    expect(browser.removeLaunchFragment).toHaveBeenCalledWith("/ongoing", "");
    expect(location.hash).toBe("");
    expect(server.calls.map((call) => call.path).slice(0, 2)).toEqual(["/api/bootstrap", "/api/info"]);
  });

  it("does not accept a spent token when the protected session proof is rejected", async () => {
    const { coordinator, store, server, location } = setupCoordinator({ hash: "#connect=invalid-session", infoStatus: 401 });
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      const path = String(input);
      server.calls.push({ path, body: init?.body });
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    });

    await coordinator.start();

    expect(server.calls.map((call) => call.path)).toEqual(["/api/bootstrap", "/api/info"]);
    expect(store.ready()).toBe(false);
    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
    expect(location.hash).toBe("");
  });

  it("keeps startup single-flight and retries a network-failed token from coordinator memory", async () => {
    const { coordinator, store, server, location, browser, events } = setupCoordinator({ hash: "#connect=retryable-token" });
    let bootstrapCalls = 0;
    let finishBootstrap!: (response: Response) => void;
    const delayedBootstrap = new Promise<Response>((resolve) => { finishBootstrap = resolve; });
    const normalFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (String(input) === "/api/bootstrap") {
        bootstrapCalls++;
        server.calls.push({ path: String(input), body: init?.body });
        expect(JSON.parse(init!.body as string).token).toBe("retryable-token");
        if (bootstrapCalls === 1) throw new TypeError("Failed to fetch");
        return delayedBootstrap;
      }
      return normalFetch(input, init);
    });

    const interval = vi.spyOn(globalThis, "setInterval");

    await Promise.all([coordinator.start(), coordinator.start()]);
    expect(store.ready()).toBe(false);
    expect(store.error()).toContain("Failed to fetch");
    expect(location.hash).toBe("");
    expect(browser.removeLaunchFragment).toHaveBeenCalledTimes(1);

    const retry = coordinator.retryStartup();
    const duplicateRetry = coordinator.retryStartup();
    expect(bootstrapCalls).toBe(2);
    finishBootstrap(Response.json({}));
    await Promise.all([retry, duplicateRetry]);
    expect(store.ready()).toBe(true);
    expect(store.versionLabel()).toBe("coordinator-test");
    expect(server.calls.filter((call) => call.path === "/api/catalog")).toHaveLength(1);
    expect(interval.mock.calls).toHaveLength(0);
    expect(events.observers).toHaveLength(1);
  });

  it("restores repository scope before probing a saved History timezone and restores the remembered route", async () => {
    const { coordinator, store, server, router } = setupCoordinator({
      path: "/",
      state: { schemaVersion: 1, repositories: ["r"], history: { timezone: "Europe/Warsaw" }, lastRoute: "/history" },
    });

    await coordinator.start();

    expect(server.timezoneRepositories[0]).toEqual(["r"]);
    expect(server.timezoneRepositories.every((repositories) => JSON.stringify(repositories) === '["r"]')).toBe(true);
    expect(store.selectedRepos()).toEqual(["r"]);
    expect(store.timezone()).toBe("Europe/Warsaw");
    expect(store.versionLabel()).toBe("coordinator-test");
    expect(router.navigateByUrl).toHaveBeenCalledWith("/history");
  });
});

describe("Archive view and Open in editor", () => {
  it("posts only the document identity, line and preset, and reports a launch failure", async () => {
    const { coordinator, store } = setupCoordinator();
    seed({ catalog: archiveCatalog() });
    const calls: { path: string; body: unknown }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path, options) => {
      calls.push({ path: String(path), body: JSON.parse(options!.body as string) });
      return calls.length === 1 ? new Response(null, { status: 204 }) : Response.json({ error: "Could not open Cursor. Choose another editor." }, { status: 503 });
    });
    await coordinator.openInEditor({ sourceId: "s", change: "old", path: "design.md", variant: "v-old" }, 11);
    expect(calls[0]).toEqual({
      path: "/api/open",
      body: { document: { sourceId: "s", change: "old", path: "design.md", variant: "v-old" }, line: 11, editor: "vscode" },
    });
    expect(store.notice()).toBe("");
    store.setEditorPreference("cursor");
    await coordinator.openInEditor({ sourceId: "s", change: "old", path: "design.md" }, 0);
    expect((calls[1].body as { editor: string }).editor).toBe("cursor");
    expect(store.notice()).toBe("Could not open Cursor. Choose another editor.");
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(Response.json({ error: "Authorization expired." }, { status: 401 }));
    await coordinator.openInEditor({ sourceId: "s", change: "old", path: "design.md" }, 4);
    expect(store.error()).toBe("Authorization expired.");
    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
  });
});

describe("Angular workspace behavior", () => {
  it("defaults to design and honors the remembered task document", async () => {
    const { coordinator, router } = setupCoordinator();
    seed({ catalog: demoCatalog() });
    await coordinator.openChange(change);
    expect(router.navigate.mock.calls[0][1].queryParams.doc).toBe("design.md");
    seed({ preferences: { schemaVersion: 1, documents: { "s:demo": "tasks.md" } } });
    await coordinator.openChange(change);
    expect(router.navigate.mock.calls[1][1].queryParams.doc).toBe("tasks.md");
  });
});

describe("open review comments panel", () => {
  function setup() {
    const router = routerStub("/ongoing");
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
    const seeded = seedReviews();
    attachCoordinator();
    return { ...seeded, navigate: router.navigate };
  }

  it("opens a listed comment at its note", async () => {
    const { store, server, navigate } = setup();
    server.reviews = { items: [item(reviewChange, "design.md", 9, "Second")], unavailable: [] };
    await store.loadReviews();
    await TestBed.inject(DashboardCoordinator).openReview(store.inbox()!.items[0]);
    expect(navigate.mock.calls.at(-1)![1].queryParams).toMatchObject({ source: "s", change: "demo", doc: "design.md", anchor: "note:9" });
  });
});

describe("Daily view navigation", () => {
  function setup(options: DailyOptions = {}) {
    const router = dailyRouter(options);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
    const seeded = seedDaily(options);
    const coordinator = attachCoordinator();
    return { ...seeded, router, coordinator };
  }

  it("reads the day from the URL when the route changes and loads when it changes", async () => {
    const { store, coordinator, calls } = setup({ query: { day: "2026-10-20" } });
    await coordinator["routeChanged"]();
    await flush();
    expect(store.view()).toBe("daily");
    expect(store.dailyDay()).toBe("2026-10-20");
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    expect(calls.find((c) => c.path === "/api/daily")!.body.day).toBe("2026-10-20");
    await coordinator["routeChanged"]();
    await flush();
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
  });

  it("ignores an invalid day in the URL", async () => {
    const { store, coordinator, calls } = setup({ query: { day: "yesterday" } });
    await coordinator["routeChanged"]();
    await flush();
    expect(store.dailyDay()).toBeNull();
    expect(calls.find((c) => c.path === "/api/daily")!.body.day).toBeUndefined();
  });
});

describe("startup with a saved History range", () => {
  function setup() {
    const served = journalStore();
    return { ...served, coordinator: attachCoordinator() };
  }

  it("uses the default relative range for a saved range without a kind and rolls it forward", async () => {
    const { store, server, coordinator } = setup();
    server.state = {
      schemaVersion: 1,
      history: { from: "2026-01-01", to: "2026-01-31", timezone: "UTC", groupBy: "ticket", scale: "day" },
    };
    setNow(() => new Date("2026-10-24T12:00:00Z"));
    await coordinator.start();
    expect(TestBed.inject(AppStore).historyRange()).toEqual({ kind: "relative", days: 30 });
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-09-25", "2026-10-24"]);
    setNow(() => new Date("2026-10-27T12:00:00Z"));
    server.calls.length = 0;
    await store.loadHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-09-25", "2026-10-24"]);
    store.evaluateHistory();
    await store.loadHistory();
    expect([TestBed.inject(AppStore).historyFrom(), TestBed.inject(AppStore).historyTo()]).toEqual(["2026-09-28", "2026-10-27"]);
    expect(store.historyQuery()?.from).toBe("2026-09-28T00:00:00.000Z");
    expect(store.historyQuery()?.to).toBe("2026-10-28T00:00:00.000Z");
  });

  it("ignores a saved zone the server rejects and starts in the server zone", async () => {
    const { store, server, coordinator } = setup();
    server.rejectedZones = ["America/Ciudad_Juarez"];
    server.state = { schemaVersion: 1, history: { timezone: "America/Ciudad_Juarez" } };
    await coordinator.start();
    expect(store.timezone()).toBe("UTC");
    await store.persistPreferences();
    expect(puts(server)[0].body.history).not.toHaveProperty("timezone");
  });

  it("keeps a saved zone and starts normally when the start-up probe fails for another reason", async () => {
    const { store, server, coordinator } = setup();
    server.timelineFailure = { status: 503, error: "Journal unavailable." };
    server.state = { schemaVersion: 1, history: { timezone: "Europe/Warsaw" } };
    await coordinator.start();
    expect(store.ready()).toBe(true);
    expect(TestBed.inject(AppStore).timeRefreshRunning()).toBe(true);
    expect(store.timezone()).toBe("Europe/Warsaw");
    await store.persistPreferences();
    expect(puts(server)[0].body.history.timezone).toBe("Europe/Warsaw");
  });

  it("does not treat a 400 with another message as a rejected zone", async () => {
    const { store, server, coordinator } = setup();
    server.timelineFailure = { status: 400, error: "Something else is wrong." };
    server.state = { schemaVersion: 1, history: { timezone: "Europe/Warsaw" } };
    await coordinator.start();
    expect(store.ready()).toBe(true);
    expect(store.timezone()).toBe("Europe/Warsaw");
    store.setHistoryTimezoneInput("Asia/Tokyo");
    expect(await store.acceptHistoryTimezone()).toBe(false);
    expect(TestBed.inject(AppStore).historyTimezoneError()).toBe("");
    expect(store.timezone()).toBe("Europe/Warsaw");
  });
});

describe("coordinator teardown boundaries", () => {
  function setup(hash = "") {
    const served = journalStore();
    return { ...served, coordinator: attachCoordinator(hash) };
  }

  it("ignores a delayed bootstrap completion after session disposal", async () => {
    const { store, server, coordinator } = setup("#connect=one-shot");
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    vi.mocked(globalThis.fetch).mockImplementation((input) =>
      String(input) === "/api/bootstrap" ? pending : Promise.reject(new Error("Unexpected request after disposal")),
    );
    const start = coordinator.start();
    await Promise.resolve();
    TestBed.inject(AppStore).disposeSession();
    finish(Response.json({}));
    await start;

    expect(store.ready()).toBe(false);
    expect(store.startupRetrying()).toBe(false);
    expect(server.calls).toEqual([]);
    expect(vi.mocked(globalThis.fetch)).toHaveBeenCalledTimes(1);
  });

  it("does not publish catalog, preferences, or startup completion after parallel loads finish post-disposal", async () => {
    const { store, server, coordinator } = setup();
    const originalCatalog = store.catalog();
    let finishCatalog!: (response: Response) => void;
    const pendingCatalog = new Promise<Response>((resolve) => { finishCatalog = resolve; });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) =>
      String(input) === "/api/catalog" ? pendingCatalog : serve(input, options),
    );
    const start = coordinator.start();
    await Promise.resolve();
    TestBed.inject(AppStore).disposeSession();
    finishCatalog(Response.json({ ...server.catalog, revision: "late" }));
    await start;

    expect(store.catalog()).toBe(originalCatalog);
    expect(store.versionLabel()).toBe("");
    expect(store.ready()).toBe(false);
    expect(server.count("/api/timeline")).toBe(0);
  });

  it("does not activate a live scope when visibility resume completes after disposal", async () => {
    const { store, coordinator } = setup();
    store.setReady(true);
    const live = TestBed.inject(LiveSyncService);
    let finish!: () => void;
    vi.spyOn(live, "resume").mockImplementation(() => new Promise<boolean>((resolve) => { finish = () => resolve(true); }));
    const activate = vi.spyOn(coordinator, "activateLiveScope");
    const visible = coordinator.visibilityChanged();
    await Promise.resolve();
    store.disposeSession();
    finish();
    await visible;
    expect(activate).not.toHaveBeenCalled();
  });

  it("unsubscribes the sole router listener so late navigation events cannot start work", () => {
    const { store, events, server } = setup();
    expect(events.observers).toHaveLength(1);
    store.disposeSession();
    events.next(new NavigationEnd(1, "/history", "/history"));
    expect(events.observers).toHaveLength(0);
    expect(server.calls).toEqual([]);
  });
});
