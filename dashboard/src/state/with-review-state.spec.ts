import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { registerShellParts, seed } from "./app-store.testing";
import { LiveSyncService } from "./live-sync";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withReviewState", () => {
  it("owns each historical live slot exactly once and preserves the review request scope", async () => {
    const registrations = vi.spyOn(LiveSyncService.prototype, "register");
    const requests: { url: string; body: unknown }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
      requests.push({ url: String(input), body: options?.body ? JSON.parse(String(options.body)) : undefined });
      return Response.json({ items: [], unavailable: [] });
    });

    const store = TestBed.inject(AppStore);
    seed({ selectedRepos: ["repo-a", "repo-b"] });
    const reviewSlots = registrations.mock.calls.filter(([slot]) => slot.name === "reviews" || slot.name === "read-summary");
    expect(reviewSlots.map(([slot]) => [slot.name, slot.part])).toEqual([
      ["reviews", "shell"],
      ["read-summary", "shell"],
    ]);
    expect(() => TestBed.inject(LiveSyncService).register({ name: "reviews", part: "shell", run: () => Promise.resolve(true) })).toThrow();
    expect(() => TestBed.inject(LiveSyncService).register({ name: "read-summary", part: "shell", run: () => Promise.resolve(true) })).toThrow();

    registerShellParts();
    expect(await TestBed.inject(LiveSyncService).runNow("reviews")).toBe(true);
    expect(requests).toEqual([{ url: "/api/reviews", body: { repositories: ["repo-a", "repo-b"], scope: "all" } }]);
    expect(store.inbox()).toEqual({ items: [], unavailable: [] });
  });

  it("lets a newer review response publish while the superseded request joins it", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => (++calls === 1 ? first.promise : second.promise));
    const store = TestBed.inject(AppStore);

    const oldLoad = store.loadReviews();
    const newestLoad = store.loadReviews();
    second.resolve(Response.json({ items: [{ comment: "latest" }], unavailable: [] }));
    expect(await newestLoad).toBe(true);
    first.resolve(Response.json({ items: [{ comment: "stale" }], unavailable: [] }));
    expect(await oldLoad).toBe(true);
    expect(store.inbox()?.items.map((item) => item.comment)).toEqual(["latest"]);
  });

  it("reports an ordinary review-list failure and retains the last readable list", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ error: "Reviews unavailable" }, { status: 503 }),
    );
    const store = TestBed.inject(AppStore);
    seed({ inbox: { items: [], unavailable: ["previous unavailable entry"] } });

    expect(await store.loadReviews()).toBe(false);
    expect(store.inbox()).toEqual({ items: [], unavailable: ["previous unavailable entry"] });
    expect(store.error()).toBe("Reviews unavailable");
  });

  it("reports a superseded review 401 through the session owner without replacing current data", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => (++calls === 1 ? first.promise : second.promise));
    const store = TestBed.inject(AppStore);
    const report = vi.spyOn(store, "reportError");

    const oldLoad = store.loadReviews();
    const newestLoad = store.loadReviews();
    second.resolve(Response.json({ items: [{ comment: "latest" }], unavailable: [] }));
    expect(await newestLoad).toBe(true);
    first.resolve(Response.json({ error: "Unauthorized" }, { status: 401 }));

    expect(await oldLoad).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    expect(store.inbox()?.items.map((item) => item.comment)).toEqual(["latest"]);
  });

  it("clears unavailable summary decorations and reports authorization failures only", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ error: "Unavailable" }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ error: "Unauthorized" }, { status: 401 }));
    const store = TestBed.inject(AppStore);
    const report = vi.spyOn(store, "reportError");
    seed({ readSummary: { "s/demo/design.md": "before" } });

    expect(await store.loadReadSummary()).toBe(false);
    expect(store.readSummary()).toEqual({});
    expect(report).not.toHaveBeenCalled();
    seed({ readSummary: { "s/demo/design.md": "again" } });
    expect(await store.loadReadSummary()).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(store.readSummary()).toEqual({});
    expect(store.error()).toBe("Unauthorized");
  });

  it("invalidates an in-flight summary when disposed and does not publish late data", async () => {
    const held = deferred<Response>();
    vi.spyOn(globalThis, "fetch").mockImplementation(() => held.promise);
    const store = TestBed.inject(AppStore);
    seed({ readSummary: { "s/demo/design.md": "before" } });

    const pending = store.loadReadSummary();
    store.disposeReviewState();
    held.resolve(Response.json({ entries: { "s/demo/design.md": "after" } }));

    expect(await pending).toBe(false);
    expect(store.readSummary()).toEqual({ "s/demo/design.md": "before" });
    expect(await store.loadReviews()).toBe(false);
  });

  it("settles late authorization failures after root injector destruction without resolving the destroyed reporter", async () => {
    const reviews = deferred<Response>();
    const summary = deferred<Response>();
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => (++calls === 1 ? reviews.promise : summary.promise));
    const store = TestBed.inject(AppStore);
    seed({
      inbox: { items: [], unavailable: [] },
      readSummary: { "s/demo/design.md": "before" },
    });
    const reviewLoad = store.loadReviews();
    const summaryLoad = store.loadReadSummary();
    TestBed.resetTestingModule();

    reviews.resolve(Response.json({ error: "Unauthorized" }, { status: 401 }));
    summary.resolve(Response.json({ error: "Unauthorized" }, { status: 401 }));

    expect(await Promise.all([reviewLoad, summaryLoad])).toEqual([false, false]);
    expect(store.inbox()).toEqual({ items: [], unavailable: [] });
    expect(store.readSummary()).toEqual({ "s/demo/design.md": "before" });
  });
});
