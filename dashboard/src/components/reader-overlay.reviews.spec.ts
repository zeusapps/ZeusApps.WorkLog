import { ComponentFixture, TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { primeLiveRevision, sendRevision } from "../app-live-test-helpers";
import { mount } from "../mount.testing";
import { baselineKey } from "../reviews";
import { changedStarts, change, design, html, idA, item, marker, other, seedReviews } from "../reviews-server.testing";
import { seed } from "../state/app-store.testing";
import { LiveSyncService } from "../state/live-sync";
import { ReaderOverlay } from "./reader-overlay";

/** Renders what was seeded since and returns the reader. */
const readerOf = (fixture: ComponentFixture<ReaderOverlay>) => {
  fixture.detectChanges();
  return fixture.componentInstance;
};

function setup() {
  const { fixture } = mount(ReaderOverlay);
  return { ...seedReviews(), fixture };
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("read baselines in the reader", () => {
  it("highlights what an agent changed after the last read, and Mark as read clears it", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    await open("design.md");
    const agent = server.edit("design.md", design.replace("Second paragraph.", "Second paragraph, rewritten.") + "\nFourth paragraph, added.\n");
    // A later visit opens the document again; the baseline is the earlier content.
    seed({ document: null });
    await open("design.md");
    expect(store.readMarks()).not.toBeNull();
    expect(changedStarts(html(store))).toEqual(["4", "8"]);
    expect(store.baseline()!.revision).not.toBe(agent.revision);
    server.calls.length = 0;
    await readerOf(fixture).markRead();
    expect(server.marks()).toEqual([["design.md", agent.revision]]);
    expect(store.readMarks()).toBeNull();
    expect(changedStarts(html(store))).toEqual([]);
    expect(store.baseline()).toEqual(agent);
    // The stored length and write time now match what the catalog reports, so the card hint clears too.
    expect(store.readSummary()[baselineKey("s", "demo", "design.md")]).toBe("100:5000");
    fixture.destroy();
  });

  it("does not highlight the user's own comment when the document was read just before saving it", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    await open("design.md");
    server.calls.length = 0;
    seed({ selection: { start: 2, end: 3, text: "Intro paragraph." } });
    seed({ comment: "Please expand this." });
    await readerOf(fixture).saveComment();
    const saved = server.docs.get("design.md")!;
    expect(server.marks()).toEqual([["design.md", saved.revision]]);
    expect(store.baseline()).toEqual(saved);
    expect(store.readMarks()).toBeNull();
    expect(changedStarts(html(store))).toEqual([]);
    expect(store.reviews()).toHaveLength(1);
    expect(store.removedComments()).toEqual([]);
    // Deleting the user's own comment is not a change either.
    server.calls.length = 0;
    const review = store.reviews()[0];
    readerOf(fixture).requestDeleteReview(review);
    await readerOf(fixture).deleteReview();
    expect(server.marks()).toEqual([["design.md", server.docs.get("design.md")!.revision]]);
    expect(store.readMarks()).toBeNull();
    expect(store.removedComments()).toEqual([]);
    fixture.destroy();
  });

  it("keeps an unread agent edit highlighted when the user saves a comment after it", async () => {
    const { store, server, open, fixture } = setup();
    const first = server.seed("design.md", design);
    await open("design.md");
    primeLiveRevision();
    server.edit("design.md", design.replace("Second paragraph.", "Second paragraph, rewritten by the agent."));
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(changedStarts(html(store))).toEqual(["4"]);
    server.calls.length = 0;
    seed({ selection: { start: 2, end: 3, text: "Intro paragraph." } });
    seed({ comment: "A note after the agent's edit." });
    await readerOf(fixture).saveComment();
    // The baseline did not move, so the agent's edit stays highlighted; no mark was requested.
    expect(server.marks()).toEqual([]);
    expect(store.baseline()).toEqual(first);
    expect(changedStarts(html(store))).toContain("4");
    expect(store.reviews()).toHaveLength(1);
    fixture.destroy();
  });

  it("treats a stale mark as a conflict and keeps the baseline", async () => {
    const { store, server, open, fixture } = setup();
    const first = server.seed("design.md", design);
    await open("design.md");
    const shown = store.document()!;
    server.edit("design.md", design + "\nAgent addition.\n");
    await readerOf(fixture).markRead();
    expect(server.marks().at(-1)).toEqual(["design.md", shown.revision]);
    expect(store.baseline()).toEqual(first);
    expect(store.notice()).toContain("changed while you were reading");
    fixture.destroy();
  });

  it("marks every document of the open change read", async () => {
    const { store, server, open, fixture } = setup();
    const a = server.seed("design.md", design);
    const b = server.seed("tasks.md", "# Tasks\n\n- [ ] 1.1 One\n");
    await open("design.md");
    server.edit("design.md", design + "\nMore.\n");
    server.edit("tasks.md", "# Tasks\n\n- [ ] 1.1 One\n- [ ] 1.2 Two\n");
    seed({ document: null });
    await open("design.md");
    expect(store.readMarks()).not.toBeNull();
    server.calls.length = 0;
    await readerOf(fixture).markChangeRead();
    expect(server.marks()).toEqual([
      ["design.md", server.docs.get("design.md")!.revision],
      ["tasks.md", server.docs.get("tasks.md")!.revision],
    ]);
    expect(server.docs.get("design.md")!.revision).not.toBe(a.revision);
    expect(server.docs.get("tasks.md")!.revision).not.toBe(b.revision);
    expect(store.readMarks()).toBeNull();
    expect(store.notice()).toContain("marked as read");
    expect(server.baselines.get(baselineKey("s", "demo", "tasks.md"))!.text).toContain("1.2 Two");
    fixture.destroy();
  });

  it("reports a deleted document without claiming the dashboard connection failed", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    server.seed("tasks.md", "# Tasks\n\n- [ ] 1.1 One\n");
    await open("design.md");
    seed({ selection: { start: 1, end: 2, text: "Intro paragraph." } });
    seed({ comment: "Keep this draft when a document disappears." });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      const body = options?.body ? JSON.parse(options.body as string) : undefined;
      if (String(input) === "/api/document" && body.path === "tasks.md")
        return Response.json({ error: "Document unavailable." }, { status: 404 });
      return serve(input, options);
    });

    await readerOf(fixture).markChangeRead();

    expect(store.readSummary()[baselineKey("s", "demo", "design.md")]).toBe("100:5000");
    expect(store.notice()).toContain("1 document was marked as read");
    expect(store.notice()).toContain("1 document could not be marked");
    expect(store.notice()).toContain("refresh the change, confirm its documents and read state are available, then retry");
    expect(store.notice()).not.toContain("connection");
    expect(store.notice()).not.toContain("Document unavailable");
    expect(store.selection()).toEqual({ start: 1, end: 2, text: "Intro paragraph." });
    expect(store.comment()).toBe("Keep this draft when a document disappears.");
    fixture.destroy();
  });

  it("reports a read-state storage failure with one aggregate retry hint", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    server.seed("tasks.md", "# Tasks\n\n- [ ] 1.1 One\n");
    await open("design.md");
    seed({ selection: { start: 1, end: 2, text: "Intro paragraph." } });
    seed({ comment: "Keep this draft when read state cannot be saved." });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      const body = options?.body ? JSON.parse(options.body as string) : undefined;
      if (String(input) === "/api/reads/mark" && body.document.path === "tasks.md")
        return Response.json({ error: "Read storage unavailable." }, { status: 503 });
      return serve(input, options);
    });

    await readerOf(fixture).markChangeRead();

    expect(store.readSummary()[baselineKey("s", "demo", "design.md")]).toBe("100:5000");
    expect(store.notice()).toContain("1 document was marked as read");
    expect(store.notice()).toContain("1 document could not be marked");
    expect(store.notice()).toContain("refresh the change, confirm its documents and read state are available, then retry");
    expect(store.notice().match(/could not be marked/g)).toHaveLength(1);
    expect(store.notice()).not.toContain("connection");
    expect(store.notice()).not.toContain("Read storage unavailable");
    expect(store.selection()).toEqual({ start: 1, end: 2, text: "Intro paragraph." });
    expect(store.comment()).toBe("Keep this draft when read state cannot be saved.");
    fixture.destroy();
  });

  it("summarizes mixed mark outcomes while retaining successful fingerprints", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    server.seed("tasks.md", "# Tasks\n\n- [ ] 1.1 One\n");
    server.seed("proposal.md", "# Proposal\n\nOne more document.\n");
    await open("design.md");
    seed({ selectedChange: { ...change, documents: [...change.documents, { path: "proposal.md", label: "proposal", fingerprint: "20:7000" }] } });
    seed({ selection: { start: 1, end: 2, text: "Intro paragraph." } });
    seed({ comment: "Keep this draft across a partial mark failure." });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let marks = 0;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      if (String(input) === "/api/reads/mark") {
        marks++;
        if (marks === 2) return Response.json({ error: "Changed during mark." }, { status: 409 });
        if (marks === 3) throw new TypeError("Failed to fetch");
      }
      return serve(input, options);
    });

    await readerOf(fixture).markChangeRead();

    expect(marks).toBe(3);
    expect(store.readSummary()[baselineKey("s", "demo", "design.md")]).toBe("100:5000");
    expect(store.readSummary()[baselineKey("s", "demo", "tasks.md")]).toBeUndefined();
    expect(store.readSummary()[baselineKey("s", "demo", "proposal.md")]).toBeUndefined();
    expect(store.notice()).toContain("1 document was marked as read");
    expect(store.notice()).toContain("1 document changed while being marked");
    expect(store.notice()).toContain("1 document could not be marked");
    expect(store.notice()).toContain("refresh the change, confirm its documents and read state are available, then retry");
    expect(store.selection()).toEqual({ start: 1, end: 2, text: "Intro paragraph." });
    expect(store.comment()).toBe("Keep this draft across a partial mark failure.");
    fixture.destroy();
  });

  it("stops a change-wide mark on authorization loss and reports other failures separately", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    server.seed("tasks.md", "# Tasks\n\n- [ ] 1.1 One\n");
    server.seed("proposal.md", "# Proposal\n\nOne more document.\n");
    await open("design.md");
    seed({ selectedChange: { ...change, documents: [...change.documents, { path: "proposal.md", label: "proposal", fingerprint: "20:7000" }] } });
    seed({ selection: { start: 1, end: 2, text: "Intro paragraph." } });
    seed({ comment: "Keep this draft after authorization loss." });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let marks = 0;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      if (String(input) === "/api/reads/mark") {
        marks++;
        return Response.json({ error: "Unavailable." }, { status: marks === 1 ? 503 : 401 });
      }
      return serve(input, options);
    });

    await readerOf(fixture).markChangeRead();

    expect(marks).toBe(2);
    expect(store.notice()).toContain("1 document could not be marked");
    expect(store.notice()).toContain("refresh the change, confirm its documents and read state are available, then retry");
    expect(store.notice()).toContain("Authorization was lost");
    expect(store.notice()).not.toContain("changed while being marked");
    expect(store.selection()).toEqual({ start: 1, end: 2, text: "Intro paragraph." });
    expect(store.comment()).toBe("Keep this draft after authorization loss.");
    fixture.destroy();
  });

  it("gives a fresh dashboard launch action when marking one document loses authorization", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    await open("design.md");
    seed({ comment: "Keep this single-document draft." });
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) =>
      String(input) === "/api/reads/mark"
        ? Response.json({ error: "Unauthorized." }, { status: 401 })
        : serve(input, options));

    await readerOf(fixture).markRead();

    expect(TestBed.inject(LiveSyncService).unauthorized()).toBe(true);
    expect(store.notice()).toContain("run `worklog dashboard` again");
    expect(store.comment()).toBe("Keep this single-document draft.");
    fixture.destroy();
  });
});

describe("open review comments panel", () => {
  it("scrolls the reader to the note of the listed comment", async () => {
    const { server, open, fixture } = setup();
    server.seed("design.md", design + "\n" + marker(idA, "Third paragraph.", "Say more.") + "\n");
    await open("design.md");
    fixture.detectChanges();
    const root = fixture.nativeElement.querySelector(".markdown") as HTMLElement;
    const note = document.createElement("aside");
    note.dataset["reviewLine"] = "8";
    root.append(note);
    const scroll = vi.spyOn(note, "scrollIntoView");
    readerOf(fixture).scrollTo("note:8");
    expect(scroll).toHaveBeenCalled();
    note.remove();
    fixture.destroy();
  });

  it("still resolves a heading whose slug starts with review-", () => {
    const { store, fixture } = setup();
    fixture.detectChanges();
    const root = document.createElement("article");
    root.className = "markdown";
    const heading = document.createElement("h2");
    heading.id = "review-after-editing";
    root.append(heading);
    fixture.nativeElement.append(root);
    const scroll = vi.spyOn(heading, "scrollIntoView");
    readerOf(fixture).scrollTo("review-after-editing");
    expect(scroll).toHaveBeenCalled();
    expect(store.notice()).toBe("");
    root.remove();
    fixture.destroy();
  });

  it("shows the open comments of the change in the reader", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    server.reviews = { items: [item(change, "design.md", 4, "One"), item(change, "tasks.md", 2, "Two"), item(other, "design.md", 1, "Elsewhere")], unavailable: [] };
    await store.loadReviews();
    await open("design.md");
    expect(readerOf(fixture).readerComments().map((i) => i.comment)).toEqual(["One", "Two"]);
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector(".comment-menu") as HTMLElement;
    expect(menu.querySelector("summary")!.textContent!.replace(/\s+/g, " ")).toContain("2 open comments in this change · 1 in this document");
    fixture.destroy();
  });
});

describe("navigating between changes", () => {
  async function changed() {
    const context = setup();
    context.server.seed("design.md", design);
    await context.open("design.md");
    context.server.edit(
      "design.md",
      design.replace("Intro paragraph.", "Intro, rewritten.").replace("Third paragraph.", "Third, rewritten.") + "\nFourth, added.\n",
    );
    seed({ document: null });
    await context.open("design.md");
    context.fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 5));
    context.fixture.detectChanges();
    return context;
  }

  it("steps through the changes with the buttons and wraps around", async () => {
    const { store, fixture } = await changed();
    // The rewritten intro (with the passage it replaced) is one stop; the rewritten third paragraph and the added fourth form the other.
    const stops = readerOf(fixture)["stops"]();
    expect(stops).toHaveLength(2);
    expect(store.changeCount()).toBe(stops.length);
    expect(fixture.nativeElement.querySelector(".read-banner")!.textContent).toContain("Changed since last read");
    readerOf(fixture).navigateChange(1);
    expect(store.changePosition()).toBe(1);
    readerOf(fixture).navigateChange(1);
    expect(store.changePosition()).toBe(2);
    for (let i = 0; i < stops.length - 2; i++) readerOf(fixture).navigateChange(1);
    expect(store.changePosition()).toBe(stops.length);
    readerOf(fixture).navigateChange(1);
    expect(store.changePosition()).toBe(1);
    readerOf(fixture).navigateChange(-1);
    expect(store.changePosition()).toBe(stops.length);
    fixture.destroy();
  });

  it("highlights the changed lines of the source view and offers the same stops", async () => {
    const { store, fixture } = await changed();
    readerOf(fixture).setSourceView(true);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const marked = Array.from(fixture.nativeElement.querySelectorAll(".source-text .changed-since-read")) as HTMLElement[];
    expect(marked.length).toBeGreaterThanOrEqual(2);
    expect(marked.some((e) => e.textContent!.includes("Intro, rewritten."))).toBe(true);
    expect(fixture.nativeElement.querySelector(".source-text")!.textContent).toBe(store.document()!.text);
    expect(store.changeCount()).toBe(marked.length);
    readerOf(fixture).navigateChange(1);
    expect(store.changePosition()).toBe(1);
    fixture.destroy();
  });

  it("keeps the post-render work of an explicit load when a live poll that renders nothing starts right after it (ANALYSIS-701)", async () => {
    const { store, server, open, content, fixture } = setup();
    server.seed("design.md", design);
    await open("design.md");
    primeLiveRevision();
    TestBed.inject(LiveSyncService).liveConnection = {
      stop: async () => {},
      markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
      markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
      markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
      authorizationLost: () => {},
    } as any;
    const edited = server.edit("design.md", design.replace("Intro paragraph.", "Intro, rewritten."));

    // Hold the explicit load, then queue a Documents revision behind it.
    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let finishExplicit!: (response: Response) => void;
    let held = false;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/document" || held) return realFetch(input, options);
      held = true;
      return new Promise<Response>((resolve) => { finishExplicit = resolve; });
    });
    const scrolled = vi.spyOn(readerOf(fixture), "scrollTo").mockImplementation(() => {});
    const explicit = store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" }, "line-3");
    await vi.waitFor(() => expect(held).toBe(true));
    const live = sendRevision( { documents: 2, dirty: ["documents"] });
    await vi.waitFor(() => expect(store.readerForegroundWaiters()).toBe(1));

    // The poll starts in a microtask of the release and is served `unchanged`, so it renders nothing.
    finishExplicit(Response.json(content("design.md")));
    await explicit;
    await live;
    await new Promise((resolve) => setTimeout(resolve, 5));
    fixture.detectChanges();

    expect(store.document()?.revision).toBe(edited.revision);
    expect(server.calls.filter((c) => c.path === "/api/document" && c.body.knownRevision === edited.revision).length).toBeGreaterThan(0);
    expect(store.changeCount()).toBeGreaterThan(0);
    expect(scrolled).toHaveBeenCalledWith("line-3");
    fixture.destroy();
  });

  it("still cancels the post-render work when the document is closed before the timer runs", async () => {
    const { store, server, open, fixture } = setup();
    server.seed("design.md", design);
    await open("design.md");
    server.edit("design.md", design.replace("Intro paragraph.", "Intro, rewritten."));
    const scrolled = vi.spyOn(readerOf(fixture), "scrollTo").mockImplementation(() => {});
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" }, "line-3");
    seed({ document: null });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(scrolled).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it("uses a focusable document-level stop when a large comparison is incomplete, including an empty current document", async () => {
    const { store, server, open, fixture } = setup();
    const before = Array.from({ length: 2100 }, (_, index) => `baseline unique line ${index}`).join("\n") + "\n";
    const after = Array.from({ length: 2100 }, (_, index) => `replacement unique line ${index}`).join("\n") + "\n";
    server.seed("design.md", before);
    await open("design.md");
    primeLiveRevision();

    server.edit("design.md", after);
    await sendRevision( { documents: 2, dirty: ["documents"] });
    fixture.detectChanges();
    readerOf(fixture)["syncStops"]();
    expect(store.readMarks()?.incomplete).toBe(true);
    expect((fixture.nativeElement.querySelector(".markdown") as HTMLElement).classList.contains("changed-since-read")).toBe(true);
    expect(store.changeCount()).toBe(1);
    expect(readerOf(fixture).changeStatus(store.readMarks()!)).toContain("Use Next change");
    readerOf(fixture).navigateChange(1);
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector(".markdown"));

    readerOf(fixture).setSourceView(true);
    fixture.detectChanges();
    readerOf(fixture)["syncStops"]();
    const source = fixture.nativeElement.querySelector(".source-text");
    expect(source.classList.contains("changed-since-read")).toBe(true);
    expect(source.getAttribute("tabindex")).toBe("-1");
    readerOf(fixture).navigateChange(1);
    expect(document.activeElement).toBe(source);

    server.edit("design.md", "");
    await sendRevision( { documents: 3, dirty: ["documents"] });
    readerOf(fixture).setSourceView(false);
    fixture.detectChanges();
    readerOf(fixture)["syncStops"]();
    const empty = fixture.nativeElement.querySelector(".markdown");
    expect(store.readMarks()).toMatchObject({ changed: [], removed: [], incomplete: true });
    expect(empty.classList.contains("changed-since-read")).toBe(true);
    expect(empty.textContent).toBe("");
    expect(store.changeCount()).toBe(1);
    readerOf(fixture).navigateChange(1);
    expect(document.activeElement).toBe(empty);
    fixture.destroy();
  });
});
