import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { LiveSyncService } from "./live-sync";
import { seedBoard, boardChanges, saves } from "../board-fixtures.testing";
import { registerPreferencesStub } from "../mount.testing";
import { seed } from "./app-store.testing";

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

    // A server that refuses the size is told once too, over later changes, and a dismissed notice stays away after a save.
    fail.mockClear();
    fail.mockImplementation(async () => Response.json({ error: "Dashboard preferences exceed 64 KiB." }, { status: 413 }));
    await store.persistPreferences();
    for (let i = 0; i < 3; i++) {
      store.setThemePreference(i % 2 ? "light" : "dark");
      await store.persistPreferences();
    }
    expect(fail).toHaveBeenCalledTimes(4);
    expect(store.preferencesNotice()).toBe(firstNotice);
    expect(store.error()).toBe("");
    store.dismissPreferencesNotice();
    fail.mockImplementation(async () => new Response(null, { status: 204 }));
    store.setThemePreference("light");
    await store.persistPreferences();
    expect(store.preferencesNotice()).toBe("");
    expect(store.error()).toBe("");
    expect(store.preferences().theme).toBe("light");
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

describe("loading and saving", () => {
  function boardPreferences() {
    TestBed.configureTestingModule({});
    const seeded = seedBoard(boardChanges());
    registerPreferencesStub();
    return seeded;
  }

  it("saves nothing about the board for preferences that never had one", async () => {
    const { store, calls } = boardPreferences();
    seed({ preferences: { schemaVersion: 1, theme: "light" } });
    await store.persistPreferences();
    expect(saves(calls)).toHaveLength(1);
    expect(saves(calls)[0].body).not.toHaveProperty("board");
    expect(store.boardOrder()).toEqual([]);
  });

  it("drops the lowest ranks before a save that would exceed 64 KiB", async () => {
    const { store, calls } = boardPreferences();
    const repo2 = "github.com/some-organization/a-long-repository-name";
    const order = Array.from({ length: 200 }, (_, i) => "change:" + repo2 + "," + repo2 + "-two/a-fairly-long-change-name-" + i);
    seed({ preferences: { schemaVersion: 1, positions: { filler: 1 }, documents: { filler: "x".repeat(50000) }, board: { order } } });
    seed({ boardOrder: order });
    await store.persistPreferences();
    const body = saves(calls)[0].body;
    expect(new TextEncoder().encode(JSON.stringify(body)).length).toBeLessThanOrEqual(65536);
    expect(body.board.order.length).toBeLessThan(200);
    expect(body.board.order).toEqual(order.slice(0, body.board.order.length));
    expect(store.boardOrder()).toEqual(body.board.order);
  });

  it("keeps the saved preferences within the server's byte count, which escapes some characters to 6 bytes", async () => {
    const { store, calls } = boardPreferences();
    const repo2 = "github.com/some-organization/a-long-repository-name";
    const order = Array.from({ length: 200 }, (_, i) => "change:" + repo2 + "," + repo2 + "-two/a-fairly-long-change-name-" + i);
    seed({ preferences: {
      schemaVersion: 1,
      lastRoute: "/ongoing?" + "a=1&".repeat(40),
      positions: { "Ünï/spec&plan+x.md": 1 },
      documents: { filler: "x".repeat(46000) },
      board: { order },
    } });
    seed({ boardOrder: order });
    await store.persistPreferences();
    const body = JSON.stringify(saves(calls)[0].body);
    // The server's default encoder writes `&`, `+`, `<`, `>`, `'`, the backtick and every non-ASCII UTF-16 unit as \uXXXX (6 bytes).
    let serverBytes = 0;
    for (const char of body) serverBytes += /[&+<>'`]/.test(char) || char.charCodeAt(0) > 127 ? 6 * char.length : 1;
    expect(serverBytes).toBeLessThanOrEqual(65536);
    expect(saves(calls)[0].body.board.order.length).toBeLessThan(200);
  });

  it("loads a saved order and keeps it in later saves", async () => {
    const { store, calls } = boardPreferences();
    const order = ["change:github.com/acme/api/second"];
    seed({ preferences: { schemaVersion: 1, board: { order } } });
    seed({ boardOrder: order });
    await store.persistPreferences();
    expect(saves(calls)[0].body.board).toEqual({ order });
  });
});

describe("board rendering", () => {
  function boardPreferences() {
    TestBed.configureTestingModule({});
    const seeded = seedBoard(boardChanges());
    registerPreferencesStub();
    return seeded;
  }

  it("does not remember the filter in preferences", async () => {
    const { store, calls } = boardPreferences();
    TestBed.inject(AppStore).setBoardFilter("busy");
    await store.persistPreferences();
    expect(JSON.stringify(saves(calls)[0].body)).not.toContain("busy");
  });
});
