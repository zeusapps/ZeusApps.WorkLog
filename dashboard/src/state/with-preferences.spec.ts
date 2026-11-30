import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { LiveSyncService } from "./live-sync";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withPreferences", () => {
  it("restores without writing, keeps explicit changes idle, and saves at the requested debounce with a transient Daily day omitted", async () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    let ready = false;
    store.registerPreferencesShell({ ready: () => ready, routeToSave: () => "/daily?day=2026-11-29&group=ticket" });
    const requests: Array<{ path: string; body: any }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      requests.push({ path: String(input), body: JSON.parse(String(init?.body)) });
      return Response.json({});
    });

    store.restorePreferences({ schemaVersion: 1, theme: "light", editor: "cursor", lastRoute: "/ongoing" });
    store.restoreDaily({ format: "markdown", links: true });
    expect([store.theme(), store.editor(), store.dailyFormat(), store.dailyLinks()]).toEqual(["light", "cursor", "markdown", true]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(requests).toEqual([]);

    store.setThemePreference("dark");
    store.setEditorPreference("system");
    store.setDailyPreference({ format: "text", links: false });
    store.selectRepositories(["r1"]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(requests).toEqual([]);

    store.rememberPreferences();
    await vi.advanceTimersByTimeAsync(349);
    expect(requests).toEqual([]);
    ready = true;
    store.rememberPreferences();
    await vi.advanceTimersByTimeAsync(349);
    expect(requests).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    await Promise.resolve();

    expect(requests).toHaveLength(1);
    expect(requests[0].path).toBe("/api/state");
    expect(requests[0].body).toMatchObject({ theme: "dark", editor: "system", daily: { format: "text", links: false }, repositories: ["r1"] });
    expect(requests[0].body.lastRoute).toBe("/daily?group=ticket");
  });

  it("retains only the newest 200 document choices and 100 positions, moving an existing key to newest", () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    for (let index = 0; index < 205; index++) store.rememberDocumentSelection("change-" + index, "doc-" + index);
    for (let index = 0; index < 105; index++) store.rememberDocumentPosition("doc-" + index, index);
    store.rememberDocumentPosition("doc-5", 700);

    expect(Object.keys(store.preferences().documents ?? {})).toHaveLength(200);
    expect(store.preferences().documents).not.toHaveProperty("change-0");
    expect(store.preferences().documents?.["change-204"]).toBe("doc-204");
    expect(Object.keys(store.preferences().positions ?? {})).toHaveLength(100);
    expect(store.preferences().positions).not.toHaveProperty("doc-0");
    expect(store.preferences().positions?.["doc-5"]).toBe(700);
  });

  it("shows one nonblocking failure notice for repeated save errors while preserving preferences", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    store.registerPreferencesShell({ ready: () => true, routeToSave: () => "/ongoing" });
    store.setThemePreference("light");
    const fail = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: "state unavailable" }, { status: 503 }));

    await store.persistPreferences();
    const firstNotice = store.preferencesNotice();
    await store.persistPreferences();

    expect(fail).toHaveBeenCalledTimes(2);
    expect(firstNotice).toContain("could not be saved");
    expect(store.preferencesNotice()).toBe(firstNotice);
    expect(store.preferences().theme).toBe("light");
    expect(store.error()).toBe("");
  });

  it("routes a preference 401 through session authorization handling", async () => {
    TestBed.configureTestingModule({});
    const store = TestBed.inject(AppStore);
    const lost = vi.fn();
    store.registerSessionShell({ authorizationLost: lost, dispose: vi.fn() });
    store.registerPreferencesShell({ ready: () => true, routeToSave: () => "/ongoing" });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: "expired" }, { status: 401 }));

    await store.persistPreferences();

    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
    expect(lost).toHaveBeenCalledTimes(1);
    expect(store.preferencesNotice()).toBe("");
    expect(store.error()).toBe("expired");
  });
});
