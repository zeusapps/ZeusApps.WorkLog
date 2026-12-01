import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { seed } from "./app-store.testing";
import { ReaderPresentationBridge } from "./with-reader";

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

afterEach(() => TestBed.resetTestingModule());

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
