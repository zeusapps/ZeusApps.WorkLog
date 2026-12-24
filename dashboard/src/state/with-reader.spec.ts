import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { seed } from "./app-store.testing";
import { ReaderPresentationBridge } from "./with-reader";
import { primeLiveRevision, sendRevision } from "../app-live-test-helpers";
import { demoCatalog } from "../fixtures.testing";
import type { DocumentContent } from "../models";
import { bumpNavigationEpoch } from "./app-store.testing";
import { Router } from "@angular/router";
import { routerStub } from "../mount.testing";
import { seedReviews, html, changedStarts, design, marker, idA } from "../reviews-server.testing";

const bridge = (): ReaderPresentationBridge => ({
  captureLoad: () => ({ scrollTop: 0, focus: null }),
  releaseLoadCapture: () => {},
  scheduleLoadRestore: (_plan, _current, complete) => complete(),
  captureBaseline: () => ({ scrollTop: null, focus: null }),
  releaseBaselineCapture: () => {},
  currentScrollTop: () => null,
  scheduleBaselineRestore: (_plan, _current, complete) => complete(),
  scheduleTaskAnchors: () => {},
  syncStops: () => 0,
  cancel: vi.fn(),
});

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withReader", () => {
  it("keeps reader state data-only and requires one explicit presentation bridge", () => {
    const store = TestBed.inject(AppStore);
    const state = [store.selectedChange(), store.document(), store.baseline(), store.readMarks(), store.selection(),
      store.editingReview(), store.deletingReview(), store.copies(), store.documentNavigationGroups()];
    expect(state.some((value) => value instanceof HTMLElement || value instanceof Event)).toBe(false);
    expect(store.readerPresentationAttached()).toBe(false);

    const presentation = bridge();
    store.attachReaderPresentation(presentation);
    expect(store.readerPresentationAttached()).toBe(true);
    expect(() => store.attachReaderPresentation(bridge())).toThrow("Reader presentation bridge is already attached.");
    store.detachReaderPresentation();
    expect(presentation.cancel).toHaveBeenCalledOnce();
    expect(store.readerPresentationAttached()).toBe(false);
  });

  it("releases foreground waiters on reader disposal, even without an attached host", async () => {
    const store = TestBed.inject(AppStore);
    seed({ saving: true });
    let settled = false;
    const idle = store.waitForForegroundIdle().then(() => { settled = true; });
    expect(store.readerForegroundWaiters()).toBe(1);
    store.disposeReader();
    await idle;
    expect(settled).toBe(true);
    expect(store.readerForegroundWaiters()).toBe(0);
    expect(store.readerDisposed()).toBe(true);
  });

  it("completes document presentation requests immediately when no host is attached", async () => {
    const store = TestBed.inject(AppStore);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      switch (String(input)) {
        case "/api/document":
          return Response.json({ sourceId: "s", change: "demo", path: "design.md", location: "project", revision: "r1", text: "# Design", archived: false, canComment: true, tasks: [] });
        case "/api/reads/get": return Response.json(null);
        case "/api/reads/mark": return Response.json({ revision: "r1", fingerprint: "7:70" });
        default: throw new Error("Unexpected request: " + String(input));
      }
    });
    expect(store.readerPresentationAttached()).toBe(false);
    expect(await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" })).toBe(true);
    expect(store.documentLoading()).toBe(false);
    expect(store.readerHasPendingPositionRestore()).toBe(false);
  });

  it("cancels the attached presentation when the root store is destroyed", () => {
    const presentation = bridge();
    TestBed.inject(AppStore).attachReaderPresentation(presentation);
    TestBed.resetTestingModule();
    expect(presentation.cancel).toHaveBeenCalledOnce();
  });
});

describe("Angular workspace behavior", () => {
  it("keeps a document switch when an earlier catalog notification finishes during loading", async () => {
    const store = TestBed.inject(AppStore);
    seed({ catalog: demoCatalog() });
    const design: DocumentContent = {
      sourceId: "s", change: "demo", path: "design.md", location: "project",
      revision: "design", text: "# Design", archived: false, canComment: true, tasks: [],
    };
    const proposal = { ...design, path: "proposal.md", revision: "proposal", text: "# Proposal" };
    seed({ document: design });
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    let finishCatalog!: (value: Response) => void;
    let finishProposal!: (value: Response) => void;
    const catalog = new Promise<Response>((resolve) => finishCatalog = resolve);
    const documentRequest = new Promise<Response>((resolve) => finishProposal = resolve);
    vi.spyOn(globalThis, "fetch").mockImplementation((path, options) => {
      if (path === "/api/catalog") return catalog;
      if (path === "/api/document")
        return JSON.parse(options!.body as string).path === "proposal.md"
          ? documentRequest : Promise.resolve(Response.json(design));
      throw new Error("Unexpected request: " + path);
    });
    primeLiveRevision();
    const refresh = sendRevision( { catalog: 2, dirty: ["catalog"] });
    bumpNavigationEpoch();
    const navigation = store.loadDocument(proposal);
    finishCatalog(Response.json(store.catalog()!));
    await refresh;
    finishProposal(Response.json(proposal));
    await navigation;
    expect(store.document()?.path).toBe("proposal.md");
    expect(store.documentLoading()).toBe(false);
  });
});

describe("read baselines in the reader", () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
    return seedReviews();
  }

  it("records the displayed revision on the first open and highlights nothing", async () => {
    const { store, server, open } = setup();
    const stored = server.seed("design.md", design);
    await open("design.md");
    expect(server.marks()).toEqual([["design.md", stored.revision]]);
    expect(store.baseline()).toEqual(stored);
    expect(store.readMarks()).toBeNull();
    expect(changedStarts(html(store))).toEqual([]);
  });

  it("shows a live agent edit of the open document against the last read without moving the baseline", async () => {
    const { store, server, open } = setup();
    const first = server.seed("design.md", design);
    await open("design.md");
    primeLiveRevision();
    server.edit("design.md", design.replace("Third paragraph.", "Third paragraph, edited live."));
    server.calls.length = 0;
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(changedStarts(html(store))).toEqual(["6"]);
    expect(server.marks()).toEqual([]);
    expect(store.baseline()).toEqual(first);
  });

  it("shows nothing to compare when the baseline cannot be read, and still renders the document", async () => {
    const { store, server, open } = setup();
    server.seed("design.md", design);
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) =>
      String(input).startsWith("/api/reads/") ? Response.json({ error: "Unavailable" }, { status: 503 }) : serve(input, options));
    await open("design.md");
    expect(store.document()!.path).toBe("design.md");
    expect(store.baseline()).toBeNull();
    expect(store.readMarks()).toBeNull();
    expect(store.error()).toBe("");
    // Opening again and refreshing the hints repeats the failure without a notice, and no document is shown as updated.
    await open("design.md");
    await store.loadReadSummary();
    await store.loadReadSummary();
    expect(store.error()).toBe("");
    expect(store.notice()).toBe("");
    expect(store.readSummary()).toEqual({});
  });
});

describe("removed since last read", () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
    return seedReviews();
  }

  it("lists the comments that were in the last read and are gone, with their quote", async () => {
    const { store, server, open } = setup();
    const withComment = design + "\n" + marker(idA, "Third paragraph.", "Say more about the third.") + "\n";
    server.seed("design.md", withComment);
    server.seed("tasks.md", "# Tasks\n");
    await open("design.md");
    primeLiveRevision();
    expect(store.removedComments()).toEqual([]);
    // The agent addresses the comment: the marker is removed and the paragraph rewritten.
    server.edit("design.md", design.replace("Third paragraph.", "Third paragraph, now much longer."));
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(store.removedComments().map((r) => [r.id, r.quote, r.text])).toEqual([[idA, "Third paragraph.", "Say more about the third."]]);
    expect(changedStarts(html(store))).toEqual(["6"]);
    const cached = store.readerRemovedReviewsMemo();
    store.renderDocument(store.document()!);
    expect(store.readerRemovedReviewsMemo()).toBe(cached);
    server.edit("design.md", server.docs.get("design.md")!.text + "\nAn additional current paragraph.\n");
    await sendRevision( { documents: 3, dirty: ["documents"] });
    expect(store.readerRemovedReviewsMemo()).not.toBe(cached);
    await open("tasks.md");
    expect(store.readerRemovedReviewsMemo()).toBeNull();
  });

  it("keeps a comment that is still present, even when its text was edited", async () => {
    const { store, server, open } = setup();
    server.seed("design.md", design + "\n" + marker(idA, "Third paragraph.", "Original") + "\n");
    await open("design.md");
    primeLiveRevision();
    server.edit("design.md", design + "\n" + marker(idA, "Third paragraph.", "Reworded") + "\n");
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(store.readMarks()).not.toBeNull();
    expect(store.removedComments()).toEqual([]);
  });
});
