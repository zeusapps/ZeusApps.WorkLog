import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardCoordinator, type DashboardBrowserAdapter } from "./dashboard-coordinator";
import { AppStore } from "./state/app-store";
import { LiveSyncService } from "./state/live-sync";
import { setNow } from "./state/app-store.testing";
import type { Catalog, Preferences, Timeline } from "./models";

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
    const { coordinator, store, server } = setupCoordinator({ hash: "#connect=invalid-session", infoStatus: 401 });
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      const path = String(input);
      server.calls.push({ path, body: init?.body });
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    });

    await coordinator.start();

    expect(server.calls.map((call) => call.path)).toEqual(["/api/bootstrap", "/api/info"]);
    expect(store.ready()).toBe(false);
    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
  });

  it("keeps startup single-flight and retries a network-failed token from coordinator memory", async () => {
    const { coordinator, store, server, location, browser } = setupCoordinator({ hash: "#connect=retryable-token" });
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
