import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enterRecordingAppWindow } from "../app-window.testing";
import { archiveCatalog, archiveDocument as document_, demoCatalog, demoChange as change, linkCatalog, linkChange } from "../fixtures.testing";
import { renderMarkdown } from "../markdown";
import type { Catalog, DocumentContent } from "../models";
import { mount } from "../mount.testing";
import { AppStore } from "../state/app-store";
import { seed } from "../state/app-store.testing";
import { ReaderOverlay } from "./reader-overlay";
import { catalog as liveCatalog, readerDocument } from "../live-fixtures.testing";
import { LiveSyncService, reconnectingGraceMs } from "../state/live-sync";
import { design, journalReader } from "../journal-server.testing";
import { documentLimit, positionLimit } from "../state/with-preferences";

/** Mounts the reader over a catalog; `reader()` renders what was seeded since and returns the component. */
function setup(catalog: Catalog, url = "/ongoing", ready = false) {
  const mounted = mount(ReaderOverlay, { url, state: { catalog }, ready });
  const reader = () => {
    mounted.fixture.detectChanges();
    return mounted.component;
  };
  return { ...mounted, reader };
}
afterEach(() => {
  Reflect.deleteProperty(window.document, "caretRangeFromPoint");
  Reflect.deleteProperty(window.document, "caretPositionFromPoint");
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("reader position across a live read-baseline refresh", () => {
  const doc = (path: string): DocumentContent => ({
    sourceId: "s", change: "reader", path, variant: "v", location: path, revision: "1:1", text: `# ${path}\n\nBody.\n`,
    archived: false, canComment: false, tasks: [],
  });
  const keyOf = (path: string) => `s:reader:${path}:v`;

  /** A scroll pane that clamps like a browser would not: it keeps exactly the value assigned. */
  function installPane(fixture: ReturnType<typeof setup>["fixture"]) {
    const pane = document.createElement("div");
    pane.className = "document-scroll";
    let top = 0;
    Object.defineProperty(pane, "scrollTop", { get: () => top, set: (value: number) => (top = value), configurable: true });
    pane.scrollTo = ((options: ScrollToOptions) => { top = options.top ?? top; }) as typeof pane.scrollTo;
    fixture.nativeElement.append(pane);
    return pane;
  }
  /**
   * The reader pane has `scroll-behavior: smooth`: assigning scrollTop only starts an animation (scrollTop keeps its value), and the
   * next scroll write of any kind cancels the animation in flight. scrollTo with behavior "instant" moves at once.
   */
  function installSmoothPane(fixture: ReturnType<typeof setup>["fixture"]) {
    const pane = document.createElement("div");
    pane.className = "document-scroll";
    let top = 0;
    let animatingTo: number | null = null;
    Object.defineProperty(pane, "scrollTop", { get: () => top, set: (value: number) => { animatingTo = value; }, configurable: true });
    pane.scrollTo = ((options: ScrollToOptions) => {
      animatingTo = null;
      if (options.behavior === "instant") top = options.top ?? top;
      else animatingTo = options.top ?? null;
    }) as typeof pane.scrollTo;
    fixture.nativeElement.append(pane);
    return { pane, finishAnimation: () => { if (animatingTo !== null) top = animatingTo; animatingTo = null; } };
  }
  function openReader() {
    const mounted = setup({ repositories: [], sources: [], changes: [], launchRepository: null, revision: "1", notices: [], journalSnapshot: 0 } as unknown as Catalog, "/ongoing", true);
    mounted.fixture.detectChanges();
    return mounted;
  }
  afterEach(() => {
    document.querySelectorAll(".document-scroll").forEach((pane) => pane.remove());
  });

  it("keeps the saved position of a document when a baseline refresh lands before the position is restored", async () => {
    const { store, fixture } = openReader();
    const pane = installPane(fixture);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path, options) => {
      const route = String(path);
      if (route.endsWith("/api/document")) return Response.json(doc(JSON.parse(options!.body as string).path));
      if (route.endsWith("/api/reads/get")) return Response.json({ revision: "1:1", text: doc("design.md").text });
      return Response.json(null);
    });
    seed({ document: doc("tasks.md") });
    seed({ preferences: { schemaVersion: 1, positions: { [keyOf("design.md")]: 700 } } });
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    // Returning to design.md: the document renders and its position restore waits in a timer.
    await store.loadDocument(doc("design.md"));
    expect(store.document()?.path).toBe("design.md");
    // A live read-baseline refresh lands before that timer: the pane is still at 0.
    await store.refreshOpenBaseline(store.navigationEpoch());
    vi.runAllTimers();
    expect(pane.scrollTop).toBe(700);
    expect(store.preferences().positions![keyOf("design.md")]).toBe(700);
    fixture.destroy();
  });

  it("still keeps the reading position when a baseline refresh renders a document that was already restored", async () => {
    const { store, fixture } = openReader();
    const pane = installPane(fixture);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path) =>
      String(path).endsWith("/api/reads/get") ? Response.json({ revision: "1:1", text: doc("design.md").text }) : Response.json(null),
    );
    seed({ document: doc("design.md") });
    pane.scrollTop = 420;
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    await store.refreshOpenBaseline(store.navigationEpoch());
    pane.scrollTop = 0;
    vi.runAllTimers();
    expect(pane.scrollTop).toBe(420);
    fixture.destroy();
  });

  it("restores the saved position at once, so a baseline refresh during the restore cannot cancel a smooth scroll", async () => {
    const { store, fixture } = openReader();
    const { pane, finishAnimation } = installSmoothPane(fixture);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path, options) => {
      const route = String(path);
      if (route.endsWith("/api/document")) return Response.json(doc(JSON.parse(options!.body as string).path));
      if (route.endsWith("/api/reads/get")) return Response.json({ revision: "1:1", text: doc("design.md").text });
      return Response.json(null);
    });
    seed({ document: doc("tasks.md") });
    seed({ preferences: { schemaVersion: 1, positions: { [keyOf("design.md")]: 700 } } });
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    await store.loadDocument(doc("design.md"));
    vi.runAllTimers();
    // The restore has run; with a smooth scroll the pane would still read 0 while it animates, and the refresh would write that 0 back.
    await store.refreshOpenBaseline(store.navigationEpoch());
    vi.runAllTimers();
    finishAnimation();
    expect(pane.scrollTop).toBe(700);
    fixture.destroy();
  });
});

describe("Archive view and Open in editor", () => {
  afterEach(() => {
    document.body.querySelectorAll(".reader").forEach((e) => e.remove());
  });

  it("opens the reader's document at the first block at or below the top edge, in read and source views", async () => {
    const { fixture, reader: getReader } = setup(archiveCatalog(), "/archive");
    const positionedDocument = { ...document_, text: "# Design\n\nBody\n\n## Later\n\nLast body" };
    seed({ document: positionedDocument });
    const reader = getReader();
    TestBed.inject(AppStore).renderDocument(positionedDocument);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const scroller = root.querySelector<HTMLElement>(".document-scroll")!;
    scroller.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    const tops = [-50, 90, 99, 140];
    root.querySelectorAll<HTMLElement>(".markdown [data-start]").forEach((e, i) => (e.getBoundingClientRect = () => ({ top: tops[i] }) as DOMRect));
    expect(reader.readerLine()).toBe(6);
    tops[1] = 100;
    expect(reader.readerLine()).toBe(2);
    const bodies: { document: { variant: string }; line: number }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, options) => {
      bodies.push(JSON.parse(options!.body as string));
      return new Response(null, { status: 204 });
    });
    await reader.openCurrentInEditor();
    await reader.openCurrentInEditor(4);
    expect(bodies.map((b) => [b.document.variant, b.line])).toEqual([["v-old", 2], ["v-old", 4]]);
    seed({ sourceView: true });
    fixture.detectChanges();
    scroller.scrollTop = 0;
    expect(reader.readerLine()).toBe(0);
    // The text starts above the top edge and wraps: the line is the one holding the character at the top edge.
    const pre = root.querySelector<HTMLElement>(".source-text")!;
    pre.textContent = "# A\n\nvery long wrapped paragraph\nnext";
    pre.getBoundingClientRect = () => ({ top: -300, left: 0 }) as DOMRect;
    scroller.getBoundingClientRect = () => ({ top: 100, left: 0, right: 500 }) as DOMRect;
    scroller.scrollTop = 0;
    const node = pre.firstChild!;
    const caret = vi.fn(() => ({ startContainer: node, startOffset: 20 }) as unknown as Range);
    Object.defineProperty(window.document, "caretRangeFromPoint", { value: caret, configurable: true });
    Object.defineProperty(window.document, "caretPositionFromPoint", { value: undefined, configurable: true });
    expect(reader.readerLine()).toBe(2);
    expect(caret).toHaveBeenCalled();
    // Text still below the top edge: the document's first line.
    pre.getBoundingClientRect = () => ({ top: 150, left: 0 }) as DOMRect;
    expect(reader.readerLine()).toBe(0);
    fixture.destroy();
  });
});

describe("links in the application window", () => {
  let leave: () => void;
  const opened: unknown[] = [];
  function enter() {
    opened.length = 0;
    leave = enterRecordingAppWindow(opened);
  }
  afterEach(() => {
    leave();
    vi.unstubAllGlobals();
  });

  it.each([true, false])("opens a reader link the right way, in the window: %s", (inWindow) => {
    const { fixture, component: reader } = setup(linkCatalog(), "/ongoing", true);
    if (inWindow) enter();
    else leave = () => {};
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    seed({ selectedChange: linkChange("recent"), document: { sourceId: "s", change: "recent", path: "design.md", text: "", tasks: [] } as never, headings: [] });
    fixture.detectChanges();
    const anchor = document.createElement("a");
    anchor.setAttribute("href", "https://example.com/doc");
    reader.readerClick({ target: anchor, preventDefault: vi.fn() } as unknown as MouseEvent);
    if (inWindow) {
      expect(opened).toEqual([["/api/open-external", { url: "https://example.com/doc" }]]);
      expect(open).not.toHaveBeenCalled();
    } else expect(open).toHaveBeenCalledExactlyOnceWith("https://example.com/doc", "_blank", "noopener,noreferrer");
    fixture.destroy();
  });
});

describe("Angular workspace behavior", () => {
  it("retains an existing-note edit across document navigation and a conflict reload", async () => {
    const { store, fixture, reader } = setup(demoCatalog());
    const text = 'Passage\n\n<!-- REVIEW: id=123456781234123412341234567890ab\nTarget: preceding passage\nQuote: Passage\nComment:\nOriginal note\n-->';
    const design: DocumentContent = {
      sourceId: "s", change: "demo", path: "design.md", location: "project",
      revision: "before", text, archived: false, canComment: true, tasks: [],
    };
    seed({ document: design });
    const review = renderMarkdown(text, true).reviews[0];
    reader().editReview(review);
    seed({ comment: "Keep this unsaved edit" });
    const tasks = { ...design, path: "tasks.md", text: "# Tasks" };
    const changed = { ...design, revision: "after", text: text.replace("Original note", "Agent edited note") };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path, options) => {
      if (path === "/api/comments/edit") {
        const request = JSON.parse(options!.body as string);
        expect(request.markerText).toBe(review.marker);
        expect(request.comment).toBe("Keep this unsaved edit");
        return Response.json({ error: "This review comment changed." }, { status: 409 });
      }
      if (path === "/api/document") return Response.json(JSON.parse(options!.body as string).path === "tasks.md" ? tasks : changed);
      throw new Error("Unexpected request: " + path);
    });
    await store.loadDocument(tasks);
    await store.loadDocument(design);
    expect(store.comment()).toBe("Keep this unsaved edit");
    expect(store.editingReview()?.marker).toBe(review.marker);
    await reader().saveComment();
    expect(store.comment()).toBe("Keep this unsaved edit");
    expect(store.commentStatus()).toContain("changed");
    expect(store.editingReview()?.marker).toBe(review.marker);
    reader().cancelReviewEdit();
    expect(store.comment()).toBe("");
    expect(store.editingReview()).toBeNull();
    fixture.destroy();
  });

  it("shows full relative paths, explicit current state, local filtering and source-reference context", () => {
    const { fixture } = setup(demoCatalog());
    const documents = [
      { path: "proposal.md", label: "proposal", fingerprint: "1:1" },
      { path: "specs/accounts/spec.md", label: "spec", fingerprint: "1:2" },
      { path: "specs/billing/spec.md", label: "spec", fingerprint: "1:3" },
      { path: "notes/rollout/plan.md", label: "plan", fingerprint: "1:4" },
    ];
    TestBed.inject(AppStore).selectReaderChange({ ...change, documents });
    seed({ document: {
      sourceId: "s", change: "demo", path: "specs/billing/spec.md", location: "project", revision: "r1",
      text: "# Billing", archived: false, canComment: true, tasks: [],
    } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll(".document-picker-desktop .document-link")).toHaveLength(4);
    expect(fixture.nativeElement.querySelector(".document-link[aria-current='page']")?.textContent).toContain("specs/billing/spec.md");
    seed({ documentFilter: "accounts/spec.md" });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll(".document-picker-desktop .document-link")).toHaveLength(1);
    expect(fixture.nativeElement.querySelector(".document-current")?.textContent).toContain("specs/billing/spec.md");

    TestBed.inject(AppStore).selectReaderChange(null);
    seed({ documentFilter: "" });
    seed({ document: {
      sourceId: "s", change: "@source", path: "standards/guidance.md", location: "project", revision: "r2",
      text: "# Guidance", archived: false, canComment: false, tasks: [],
    } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(".source-document-context")?.textContent).toContain("Reference document from project");
    expect(fixture.nativeElement.querySelector(".document-picker-desktop")).toBeNull();
    fixture.destroy();
  });

  it("dismisses the mobile selector without closing the reader", () => {
    const { store, fixture, component: reader } = setup(demoCatalog());
    seed({ document: {
      sourceId: "s", change: "demo", path: "design.md", location: "project", revision: "r1",
      text: "# Design", archived: false, canComment: true, tasks: [],
    } });
    TestBed.inject(AppStore).selectReaderChange(change);
    seed({ mobileDocumentNavigationOpen: true });
    fixture.detectChanges();
    const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    reader.handleKeyboard(event);
    fixture.detectChanges();
    expect(store.mobileDocumentNavigationOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector(".reader")).not.toBeNull();
    fixture.destroy();
  });
});

/** The reader over the live catalog, in a visible tab. */
function liveReader() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const mounted = mount(ReaderOverlay, { state: { catalog: liveCatalog }, ready: true });
  return { fixture: mounted.fixture };
}
const el = (fixture: { nativeElement: HTMLElement }, selector: string) =>
  fixture.nativeElement.querySelector(selector) as HTMLElement | null;

describe("reader status follows the grace period (ANALYSIS-782, QA-650)", () => {
  it("never shows or announces Reconnecting in the open reader for a reconcile shorter than the grace period", async () => {
    vi.useFakeTimers();
    const { fixture } = liveReader();
    seed({ document: readerDocument });
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    const strip = () => el(fixture, "[data-testid=reader-live-status]")!;
    const dot = () => el(fixture, ".reader-meta .live-dot")!;
    expect(strip().dataset["state"]).toBe("live");
    TestBed.inject(LiveSyncService).setLiveStatus("reconnecting");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs - 200);
    fixture.detectChanges();
    expect(strip().dataset["state"]).toBe("live");
    expect(strip().textContent).not.toContain("Reconnecting");
    expect(dot().dataset["state"]).toBe("live");
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    expect(strip().textContent).not.toContain("Reconnecting");
    // Paused stays immediate, with Retry.
    TestBed.inject(LiveSyncService).setLiveStatus("paused");
    fixture.detectChanges();
    expect(strip().dataset["state"]).toBe("paused");
    expect(strip().querySelector("button")).not.toBeNull();
    // A Reconnecting that outlasts the grace period is shown.
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    TestBed.inject(LiveSyncService).setLiveStatus("reconnecting");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs + 50);
    fixture.detectChanges();
    expect(strip().dataset["state"]).toBe("reconnecting");
    fixture.destroy();
  });

  it("shows the connecting state on the reader dot and strip, not Live", () => {
    const { fixture } = liveReader();
    seed({ document: readerDocument });
    fixture.detectChanges();
    expect(el(fixture, ".reader-meta .live-dot")!.dataset["state"]).toBe("connecting");
    expect(el(fixture, "[data-testid=reader-live-status]")!.textContent).toContain("Connecting");
    fixture.destroy();
  });
});

describe("presented status details", () => {
  it("shows paused, not Live, when paused and reconnecting happen with no rendering between (ANALYSIS-800)", () => {
    const { fixture } = liveReader();
    seed({ document: readerDocument });
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    TestBed.inject(LiveSyncService).setLiveStatus("paused");
    TestBed.inject(LiveSyncService).setLiveStatus("reconnecting");
    fixture.detectChanges();
    expect(el(fixture, "[data-testid=reader-live-status]")!.dataset["state"]).toBe("paused");
    expect(el(fixture, ".reader-meta .live-dot")!.dataset["state"]).toBe("paused");
    fixture.destroy();
  });
});

describe("keyboard focus during Retry updates (ANALYSIS-705)", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });
  function paused() {
    const { fixture } = liveReader();
    document.body.appendChild(fixture.nativeElement);
    TestBed.inject(LiveSyncService).liveConnection = { retry: () => new Promise<boolean>(() => {}), stop: async () => {}, markPaused: () => {} } as never;
    seed({ document: readerDocument });
    TestBed.inject(LiveSyncService).setLiveStatus("paused");
    fixture.detectChanges();
    return { fixture };
  }
  const retryButton = (fixture: { nativeElement: HTMLElement }, scope: string) =>
    fixture.nativeElement.querySelector(`${scope} button`) as HTMLButtonElement;

  it("keeps focus in the reader when the reader Retry is activated while focused", () => {
    const { fixture } = paused();
    const button = retryButton(fixture, "[data-testid=reader-live-status]");
    button.focus();
    expect(document.activeElement).toBe(button);
    button.click();
    // Synchronous: before any recovery is awaited, and before the button is disabled or removed.
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector(".reader"));
    fixture.detectChanges();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector(".reader"));
    expect(fixture.componentInstance.liveRetrying()).toBe(true);
    fixture.destroy();
  });

  it("leaves focus in a draft when Retry is triggered by pointer (reader)", () => {
    const { fixture } = paused();
    const draft = document.createElement("textarea");
    fixture.nativeElement.appendChild(draft);
    draft.focus();
    retryButton(fixture, "[data-testid=reader-live-status]").click();
    expect(document.activeElement).toBe(draft);
    fixture.detectChanges();
    expect(document.activeElement).toBe(draft);
    fixture.destroy();
  });
});

describe("reader over the journal server", () => {
  it("keeps the most recent 100 reading positions and 200 remembered documents", async () => {
    const { store, server, fixture, reader } = journalReader();
    for (let i = 0; i < 150; i++) {
      seed({ document: { ...design, change: "c" + i } });
      reader().onScroll({ target: { scrollTop: i } } as unknown as Event);
    }
    const positions = Object.keys(store.preferences().positions!);
    expect(positions).toHaveLength(positionLimit);
    expect(positions.at(-1)).toBe("s:c149:design.md:");
    expect(store.preferences().positions!["s:c149:design.md:"]).toBe(149);
    expect(store.preferences().positions!["s:c0:design.md:"]).toBeUndefined();
    for (let i = 0; i < 250; i++) await store.loadDocument({ sourceId: "s", change: "d" + i, path: "design.md" });
    const documents = Object.keys(store.preferences().documents!);
    expect(documents).toHaveLength(documentLimit);
    expect(documents.at(-1)).toBe("s:d249");
    expect(documents).not.toContain("s:d0");
    expect(server.count("/api/document")).toBe(250);
    fixture.destroy();
  });

  it("attaches task anchors again after the rendered document is replaced by a read-baseline refresh", async () => {
    const { store, fixture } = journalReader();
    fixture.detectChanges();
    try {
      const tasks = { ...design, tasks: [{ number: "1.2", text: "Implement", line: 2 }] };
      seed({ document: tasks });
      store.renderDocument(tasks);
      fixture.detectChanges();
      await new Promise((done) => setTimeout(done, 5));
      const host = fixture.nativeElement.querySelector(".markdown");
      const block = host.querySelector('[data-start="2"]') as HTMLElement;
      expect(block.id).toBe("task-1.2");
      block.removeAttribute("id");
      store.renderDocument(tasks);
      await new Promise((done) => setTimeout(done, 5));
      expect(host.querySelector('[data-start="2"]')!.id).toBe("task-1.2");
    } finally {
      fixture.destroy();
    }
  });

  it("retries once from the reader without closing it or touching the document", async () => {
      const { store, fixture } = journalReader();
      store.setReady(true);
      await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
      fixture.detectChanges();
      const retry = vi.fn(async () => {});
      const stop = vi.fn();
      TestBed.inject(LiveSyncService).liveConnection = { retry, stop } as never;
      TestBed.inject(LiveSyncService).setLiveStatus("paused");
      fixture.detectChanges();
      const before = store.document();
      const button = fixture.nativeElement.querySelector(".reader-live button") as HTMLButtonElement;
      expect(button.type).toBe("button");
      // A pointer press must not steal focus from an active review draft.
      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      button.dispatchEvent(press);
      expect(press.defaultPrevented).toBe(true);
      button.click();
      await vi.waitFor(() => expect(retry).toHaveBeenCalledTimes(1));
      await fixture.whenStable();
      expect(store.document()).toBe(before);
      expect(fixture.nativeElement.querySelector(".reader")).not.toBeNull();
      fixture.destroy();
    });
});
