import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { seed } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";
import type { SearchResults } from "../models";
import { journalStore, stubLive, holdFirst } from "../journal-server.testing";

const results: SearchResults = { matches: [], limitReached: false, unavailable: [] };
const response = () => Response.json(results);

function setup() {
  TestBed.configureTestingModule({});
  const store = TestBed.inject(AppStore);
  const report = vi.spyOn(store, "reportError");
  return { store, report, sync: TestBed.inject(LiveSyncService) };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withSearch", () => {
  it("trims the request while retaining typed text and sends the selected scope and repositories", async () => {
    const { store } = setup();
    const bodies: any[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      bodies.push(JSON.parse(String((init as RequestInit).body)));
      return response();
    });
    seed({ selectedRepos: ["github.com/acme/api"] });
    store.setSearchText("  decision text  ");
    store.setSearchScope("archived");
    expect(await store.search()).toBe(true);
    expect(store.searchText()).toBe("  decision text  ");
    expect(bodies).toEqual([{ query: "decision text", repositories: ["github.com/acme/api"], scope: "archived" }]);
    expect(store.searchResults()).toEqual(results);
  });

  it("debounces for 300ms and continues across view navigation", async () => {
    vi.useFakeTimers();
    const { store } = setup();
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    store.setSearchText("needle");
    expect(store.searchRefreshScope()).toBe("needle:active:null");
    store.navigated("history");
    await vi.advanceTimersByTimeAsync(299);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(store.searchResults()).toEqual(results);
  });

  it("keeps cleared queries as successful refreshes and makes no request", async () => {
    const { store } = setup();
    const fetch = vi.spyOn(globalThis, "fetch");
    expect(await store.search()).toBe(true);
    store.setSearchText("needle");
    store.clearSearch();
    expect(store.searchText()).toBe("");
    expect(store.searchResults()).toBeNull();
    expect(await store.search()).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("resolves overlapping successful searches and a pending search cleared without replacement as complete", async () => {
    const { store } = setup();
    let releaseFirst!: (value: Response) => void;
    let releaseCleared!: (value: Response) => void;
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { releaseFirst = resolve; }))
      .mockResolvedValueOnce(response())
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { releaseCleared = resolve; }));

    store.setSearchText("first");
    const earlier = store.search();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    store.setSearchText("replacement");
    const newer = store.search();
    expect(await newer).toBe(true);
    releaseFirst(response());
    expect(await earlier).toBe(true);

    store.setSearchText("pending");
    const cleared = store.search();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    store.clearSearch();
    releaseCleared(response());
    expect(await cleared).toBe(true);
    expect(store.searchResults()).toBeNull();
  });

  it("reports the replacement failure and resolves the superseded search from the replacement", async () => {
    const { store, report } = setup();
    let release!: (value: Response) => void;
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementationOnce(() => new Promise<Response>((resolve) => { release = resolve; }))
      .mockResolvedValueOnce(Response.json({ error: "Search unavailable." }, { status: 503 }));
    store.setSearchText("first");
    const older = store.search();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    store.setSearchText("replacement");
    const newer = store.search();
    expect(await newer).toBe(false);
    release(response());
    expect(await older).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    expect(store.searchResults()).toBeNull();
  });

  it("reports a 401 from a search superseded by a cleared query", async () => {
    const { store, report } = setup();
    let release!: (value: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>((resolve) => { release = resolve; }));
    store.setSearchText("needle");
    const pending = store.search();
    await vi.waitFor(() => expect(release).toBeDefined());
    store.clearSearch();
    release(Response.json({ error: "Unauthorized." }, { status: 401 }));
    expect(await pending).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    expect(store.searchResults()).toBeNull();
    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
  });

  it("registers exactly the existing search shell slot and runs it only for a nonblank query", async () => {
    const { store, sync } = setup();
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    expect(await sync.runNow("search")).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    store.setSearchText("needle");
    expect(store.searchRefreshScope()).toBe("needle:active:null");
    expect(await sync.runNow("search")).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(() => sync.register({ name: "search", part: "shell", run: async () => true })).toThrow("Refresh search part shell is already registered.");
  });

  it("cancels the pending debounce when the store is destroyed", async () => {
    vi.useFakeTimers();
    const { store } = setup();
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    store.setSearchText("needle");
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(300);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("invalidates an in-flight result when the store is destroyed", async () => {
    const { store } = setup();
    let release!: (value: Response) => void;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>((resolve) => { release = resolve; }));
    store.setSearchText("needle");
    const pending = store.search();
    await vi.waitFor(() => expect(release).toBeDefined());
    TestBed.resetTestingModule();
    release(response());
    await pending;
    expect(store.searchResults()).toBeNull();
  });
});

describe("a search superseded during live updates", () => {
  it("sets the authorization state for a superseded search when the replacement is unauthorized", async () => {
      const { store } = journalStore();
      store.setReady(true);
      stubLive();
      store.setSearchText("needle");
      const held = holdFirst("/api/search", () => Response.json({ error: "Unauthorized." }, { status: 401 }));

      const superseded = store.search();
      await vi.waitFor(() => expect(held.requests()).toBe(1));
      store.setSearchText("replacement");
      const newer = store.search();
      held.release(Response.json({ matches: [], limitReached: false, unavailable: [] }));

      expect(await newer).toBe(false);
      expect(await superseded).toBe(false);
      expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
    });
});
