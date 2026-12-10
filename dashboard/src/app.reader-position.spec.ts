import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DashboardShell } from "./components/dashboard-shell";
import type { Catalog, DocumentContent } from "./models";
import { seed } from "./state/app-store.testing";

const doc = (path: string): DocumentContent => ({
  sourceId: "s", change: "reader", path, variant: "v", location: path, revision: "1:1", text: `# ${path}\n\nBody.\n`,
  archived: false, canComment: false, tasks: [],
});
const keyOf = (path: string) => `s:reader:${path}:v`;

function setup() {
  TestBed.configureTestingModule({
    imports: [DashboardShell],
    providers: [{ provide: Router, useValue: { events: new Subject(), navigate: vi.fn().mockResolvedValue(true), parseUrl: () => ({ queryParams: {} }), url: "/ongoing" } }],
  });
  const fixture = TestBed.createComponent(DashboardShell);
  const app = fixture.componentInstance;
  fixture.detectChanges();
  seed({ catalog: { repositories: [], sources: [], changes: [], launchRepository: null, revision: "1", notices: [], journalSnapshot: 0 } as unknown as Catalog });
  app.store.setReady(true);
  return { app, fixture };
}
/** A scroll pane that clamps like a browser would not: it keeps exactly the value assigned. */
function installPane(fixture: ReturnType<typeof setup>["fixture"]) {
  const pane = document.createElement("div");
  pane.className = "document-scroll";
  let top = 0;
  Object.defineProperty(pane, "scrollTop", { get: () => top, set: (value: number) => (top = value), configurable: true });
  pane.scrollTo = ((options: ScrollToOptions) => { top = options.top ?? top; }) as typeof pane.scrollTo;
  fixture.nativeElement.querySelector("reader-overlay")!.append(pane);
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
  fixture.nativeElement.querySelector("reader-overlay")!.append(pane);
  return { pane, finishAnimation: () => { if (animatingTo !== null) top = animatingTo; animatingTo = null; } };
}
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.querySelectorAll(".document-scroll").forEach((pane) => pane.remove());
  TestBed.resetTestingModule();
});

describe("reader position across a live read-baseline refresh", () => {
  it("keeps the saved position of a document when a baseline refresh lands before the position is restored", async () => {
    const { app, fixture } = setup();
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
    await app.store.loadDocument(doc("design.md"));
    expect(app.store.document()?.path).toBe("design.md");
    // A live read-baseline refresh lands before that timer: the pane is still at 0.
    await app.store.refreshOpenBaseline(app.store.navigationEpoch());
    vi.runAllTimers();
    expect(pane.scrollTop).toBe(700);
    expect(app.store.preferences().positions![keyOf("design.md")]).toBe(700);
    fixture.destroy();
  });

  it("still keeps the reading position when a baseline refresh renders a document that was already restored", async () => {
    const { app, fixture } = setup();
    const pane = installPane(fixture);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path) =>
      String(path).endsWith("/api/reads/get") ? Response.json({ revision: "1:1", text: doc("design.md").text }) : Response.json(null),
    );
    seed({ document: doc("design.md") });
    pane.scrollTop = 420;
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    await app.store.refreshOpenBaseline(app.store.navigationEpoch());
    pane.scrollTop = 0;
    vi.runAllTimers();
    expect(pane.scrollTop).toBe(420);
    fixture.destroy();
  });

  it("restores the saved position at once, so a baseline refresh during the restore cannot cancel a smooth scroll", async () => {
    const { app, fixture } = setup();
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
    await app.store.loadDocument(doc("design.md"));
    vi.runAllTimers();
    // The restore has run; with a smooth scroll the pane would still read 0 while it animates, and the refresh would write that 0 back.
    await app.store.refreshOpenBaseline(app.store.navigationEpoch());
    vi.runAllTimers();
    finishAnimation();
    expect(pane.scrollTop).toBe(700);
    fixture.destroy();
  });
});
