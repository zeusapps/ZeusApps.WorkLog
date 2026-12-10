import { TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DashboardShell } from "./components/dashboard-shell";
import { DashboardCoordinator } from "./dashboard-coordinator";
import { AppStore } from "./state/app-store";
import { ArchiveView } from "./views/archive-view";
import type { Catalog, Change, DocumentContent } from "./models";
import { seed } from "./state/app-store.testing";
import { ReaderOverlay } from "./components/reader-overlay";

function archived(name: string, archivedOn: string | null): Change {
  return {
    sourceId: "s",
    name,
    directoryName: archivedOn ? archivedOn + "-" + name : name,
    variant: "v-" + name,
    archived: true,
    archivedOn,
    repositories: ["r"],
    documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }],
    completedTasks: null,
    totalTasks: null,
    error: null,
  };
}
const document_: DocumentContent = {
  sourceId: "s", change: "old", path: "design.md", variant: "v-old", location: "project",
  revision: "r1", text: "# Design\n\nBody", archived: true, canComment: false, tasks: [],
};

function setup() {
  const navigate = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    imports: [DashboardShell],
    providers: [{ provide: Router, useValue: { events: new Subject(), navigate, parseUrl: () => ({ queryParams: {} }), url: "/archive" } }],
  });
  const fixture = TestBed.createComponent(DashboardShell);
  const app = fixture.componentInstance;
  seed({ catalog: {
    repositories: [{ id: "r", label: "Project" }, { id: "x", label: "Other" }],
    sources: [],
    changes: [archived("old", "2026-10-01"), archived("newer", "2026-10-09"), archived("undated", null),
      { ...archived("elsewhere", "2026-10-20"), repositories: ["x"] }],
    launchRepository: "r",
    revision: "1",
    notices: [],
    journalSnapshot: 0,
  } as Catalog });
  const reader = () => {
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay;
  };
  return { app, fixture, navigate, reader };
}
afterEach(() => {
  vi.restoreAllMocks();
  document.body.querySelectorAll(".reader").forEach((e) => e.remove());
  TestBed.resetTestingModule();
});

describe("Archive view and Open in editor", () => {
  it("lists archived changes of the selected repositories newest first and applies the name filter", () => {
    const { app, fixture } = setup();
    const view = TestBed.createComponent(ArchiveView);
    const archive = view.componentInstance;
    seed({ selectedRepos: ["r"] });
    expect(archive.archiveList().map((e) => e.change.name)).toEqual(["newer", "old", "undated"]);
    archive.archiveFilter.set("OL");
    expect(archive.archiveList().map((e) => e.change.name)).toEqual(["old"]);
    seed({ selectedRepos: null });
    archive.archiveFilter.set("");
    expect(archive.archiveList().map((e) => e.change.name)).toEqual(["elsewhere", "newer", "old", "undated"]);
    view.destroy();
    fixture.destroy();
  });

  it("keeps the name filter and the filtered list when the view switches away and back", async () => {
    const { app, fixture } = setup();
    seed({ selectedRepos: ["r"] });
    app.store.setReady(true);
    seed({ view: "archive" });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const input = () => root.querySelector<HTMLInputElement>("input.archive-filter")!;
    const names = () => Array.from(root.querySelectorAll("[data-testid=archive-name]")).map((e) => e.textContent!.trim());
    input().value = "OL";
    input().dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(names()).toEqual(["old"]);
    seed({ view: "ongoing" });
    fixture.detectChanges();
    expect(root.querySelector("archive-view")).toBeNull();
    seed({ view: "archive" });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(input().value).toBe("OL");
    expect(names()).toEqual(["old"]);
    fixture.destroy();
  });

  it("renders the entries with their test IDs and emits the chosen change or document", () => {
    const { app, fixture } = setup();
    seed({ selectedRepos: ["r"] });
    seed({ inbox: { items: [
      { sourceId: "s", change: "newer", variant: "v-newer", path: "design.md", archived: true, repositories: ["r"], line: 1, id: null, quote: "", comment: "One", truncated: false },
      { sourceId: "s", change: "newer", variant: "v-newer", path: "design.md", archived: true, repositories: ["r"], line: 2, id: null, quote: "", comment: "Two", truncated: false },
    ], unavailable: [] } });
    const view = TestBed.createComponent(ArchiveView);
    view.detectChanges();
    const root = view.nativeElement as HTMLElement;
    const opened: { change: Change; path?: string }[] = [];
    view.componentInstance.open.subscribe((e) => opened.push(e));
    expect(root.querySelector("[data-testid=archive-count]")!.textContent!.trim()).toBe("3 changes");
    expect(Array.from(root.querySelectorAll("[data-testid=archive-name]")).map((e) => e.textContent!.trim())).toEqual(["newer", "old", "undated"]);
    expect(Array.from(root.querySelectorAll("[data-testid=archive-date]")).map((e) => e.textContent!.trim())).toEqual(["Archived 2026-10-09", "Archived 2026-10-01", "Archive date unknown"]);
    expect(Array.from(root.querySelectorAll("[data-testid=archive-comments]")).map((e) => e.textContent!.trim())).toEqual(["2 comments"]);
    root.querySelector<HTMLButtonElement>("[data-testid=archive-name]")!.click();
    root.querySelector<HTMLElement>(".card-documents button")!.click();
    expect(opened.map((e) => [e.change.name, e.path])).toEqual([["newer", undefined], ["newer", "design.md"]]);
    view.destroy();
    fixture.destroy();
  });

  it("posts only the document identity, line and preset, and reports a launch failure", async () => {
    const { app, fixture } = setup();
    const calls: { path: string; body: unknown }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path, options) => {
      calls.push({ path: String(path), body: JSON.parse(options!.body as string) });
      return calls.length === 1 ? new Response(null, { status: 204 }) : Response.json({ error: "Could not open Cursor. Choose another editor." }, { status: 503 });
    });
    const coordinator = TestBed.inject(DashboardCoordinator);
    await coordinator.openInEditor({ sourceId: "s", change: "old", path: "design.md", variant: "v-old" }, 11);
    expect(calls[0]).toEqual({
      path: "/api/open",
      body: { document: { sourceId: "s", change: "old", path: "design.md", variant: "v-old" }, line: 11, editor: "vscode" },
    });
    expect(app.store.notice()).toBe("");
    TestBed.inject(AppStore).setEditorPreference("cursor");
    await coordinator.openInEditor({ sourceId: "s", change: "old", path: "design.md" }, 0);
    expect((calls[1].body as { editor: string }).editor).toBe("cursor");
    expect(app.store.notice()).toBe("Could not open Cursor. Choose another editor.");
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(Response.json({ error: "Authorization expired." }, { status: 401 }));
    await coordinator.openInEditor({ sourceId: "s", change: "old", path: "design.md" }, 4);
    expect(app.store.error()).toBe("Authorization expired.");
    expect(app.unauthorized()).toBe(true);
    fixture.destroy();
  });

  it("remembers the editor preset in the preferences and ignores unknown values", () => {
    const { app, fixture } = setup();
    app.setEditor("system");
    expect(app.store.editor()).toBe("system");
    expect(app.store.preferences().editor).toBe("system");
    app.setEditor("notepad");
    expect(app.store.editor()).toBe("vscode");
    fixture.destroy();
  });

  it("opens the reader's document at the first block at or below the top edge, in read and source views", async () => {
    const { app, fixture, reader: getReader } = setup();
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
