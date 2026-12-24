import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { change, design, journalReader } from "../journal-server.testing";
import { seed } from "../state/app-store.testing";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("reader focus and scroll across loads", () => {
  it("does not steal focus from a connected reader input used while a document navigation is pending", async () => {
    const { store, fixture } = journalReader();
    const selected = {
      ...change,
      documents: [
        { path: "design.md", label: "design", fingerprint: "1:1" },
        { path: "tasks.md", label: "tasks", fingerprint: "1:2" },
      ],
    };
    seed({ selectedChange: selected });
    seed({ document: design });
    store.renderDocument(design);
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
    const navigation = store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    filter.focus();
    finishDocument(Response.json({ ...design, path: "tasks.md", revision: "r2" }));
    await navigation;
    await new Promise((resolve) => setTimeout(resolve, 1));
    fixture.detectChanges();

    expect(document.activeElement).toBe(filter);
    fixture.destroy();
  });

  it("releases reader focus captures after failed document and baseline requests", async () => {
    const { store, fixture, reader } = journalReader();
    store.setReady(true);
    seed({ selectedChange: change });
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    fixture.detectChanges();
    const navFilter = fixture.nativeElement.querySelector(".document-navigation input") as HTMLInputElement;
    navFilter.focus();
    const captures = () => reader().retainedFocusCaptureCount;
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

    expect(await store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" })).toBe(false);
    expect.soft(captures()).toBe(baselineSize);

    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    pane.querySelector<HTMLElement>("[data-start]")!.focus();
    expect(await store.refreshOpenBaseline(store.navigationEpoch())).toBe(false);
    expect.soft(captures()).toBe(baselineSize);
    fixture.destroy();
  });

  it("releases a captured navigation element when its queued render restore becomes stale", async () => {
    const { store, fixture, reader } = journalReader();
    store.setReady(true);
    seed({ selectedChange: change });
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    const navFilter = fixture.nativeElement.querySelector(".document-navigation input") as HTMLInputElement;
    navFilter.focus();
    vi.useFakeTimers();

    expect(await store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" })).toBe(true);
    expect(reader().retainedFocusCaptureCount).toBe(1);
    store.clearReaderDocument();
    await vi.runOnlyPendingTimersAsync();
    expect(reader().retainedFocusCaptureCount).toBe(0);
    fixture.destroy();
  });

  it("does not schedule through a detached document host or cancel the newer host capture", async () => {
    const { store, server, fixture, reader } = journalReader();
    store.setReady(true);
    seed({ selectedChange: change });
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    vi.useFakeTimers();

    const hostA = reader().createPresentationBridge();
    store.detachReaderPresentation();
    store.attachReaderPresentation(hostA);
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
    const opening = store.loadDocument({ sourceId: "s", change: "demo", path: "tasks.md", variant: "v" });
    await vi.waitFor(() => expect(finishDocument).toBeTypeOf("function"));

    store.detachReaderPresentation();
    const hostB = reader().createPresentationBridge();
    store.attachReaderPresentation(hostB);
    const scheduleBaselineB = vi.spyOn(hostB, "scheduleBaselineRestore");
    const pane = fixture.nativeElement.querySelector(".document-scroll") as HTMLElement;
    pane.querySelector<HTMLElement>("[data-start]")!.focus();
    const baseline = store.refreshOpenBaseline(store.navigationEpoch());
    await vi.waitFor(() => expect(server.count("/api/reads/get")).toBeGreaterThanOrEqual(1));
    await baseline;
    expect(scheduleBaselineB).toHaveBeenCalledOnce();
    expect(reader().retainedFocusCaptureCount).toBe(1);

    finishDocument(Response.json({ ...server.document, path: "tasks.md" }));
    expect(await opening).toBe(true);
    expect(scheduleA).not.toHaveBeenCalled();
    expect(reader().retainedFocusCaptureCount).toBe(1);
    expect(store.readerHasPendingPositionRestore()).toBe(false);
    await vi.runOnlyPendingTimersAsync();
    expect(reader().retainedFocusCaptureCount).toBe(0);
    fixture.destroy();
  });

  it("does not revive the same adapter object for a baseline read started in its old attachment", async () => {
    const { store, fixture, reader } = journalReader();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    vi.useFakeTimers();

    const hostA = reader().createPresentationBridge();
    store.detachReaderPresentation();
    store.attachReaderPresentation(hostA);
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
    const refresh = store.refreshOpenBaseline(store.navigationEpoch());
    await vi.waitFor(() => expect(finishBaseline).toBeTypeOf("function"));

    store.detachReaderPresentation();
    store.attachReaderPresentation(hostA);
    finishBaseline(Response.json({ revision: "r1", text: "# Design" }));
    expect(await refresh).toBe(true);
    expect(readScrollA).not.toHaveBeenCalled();
    expect(scheduleA).not.toHaveBeenCalled();
    expect(store.readerHasPendingPositionRestore()).toBe(false);
    expect(reader().retainedFocusCaptureCount).toBe(0);
    await vi.runOnlyPendingTimersAsync();
    expect(reader().retainedFocusCaptureCount).toBe(0);
    fixture.destroy();
  });

  it("does not steal focus or scroll changed while a read baseline is loading", async () => {
    const { store, server, fixture } = journalReader();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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

    const refresh = store.refreshOpenBaseline(store.navigationEpoch());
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
    const { store, server, fixture } = journalReader();
    store.setReady(true);
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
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

    const refresh = store.refreshOpenBaseline(store.navigationEpoch());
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
});
