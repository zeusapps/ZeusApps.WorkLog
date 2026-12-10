import { TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DashboardShell } from "./components/dashboard-shell";
import { App } from "./app";
import { DetailDrawer } from "./components/detail-drawer";
import { Catalog, Change } from "./models";
import { DocumentContent } from "./models";
import { renderMarkdown } from "./markdown";
import { primeLiveRevision, sendRevision } from "./app-live-test-helpers";
import { seed, bumpNavigationEpoch } from "./state/app-store.testing";
import { AppStore } from "./state/app-store";
import { DashboardCoordinator } from "./dashboard-coordinator";
import { LiveSyncService } from "./state/live-sync";
import { ReaderOverlay } from "./components/reader-overlay";
const change: Change = {
  sourceId: "s",
  name: "demo",
  directoryName: "demo",
  variant: "v",
  archived: false,
  archivedOn: null,
  repositories: ["r"],
  documents: [
    { path: "design.md", label: "design", fingerprint: "1:1" },
    { path: "tasks.md", label: "tasks", fingerprint: "1:2" },
  ],
  completedTasks: 2,
  totalTasks: 7,
  error: null,
};
function setup() {
  const navigate = vi.fn().mockResolvedValue(true);
  const events = new Subject();
  TestBed.configureTestingModule({
    imports: [DashboardShell],
    providers: [
      {
        provide: Router,
        useValue: {
          events,
          navigate,
          parseUrl: () => ({ queryParams: {} }),
          url: "/ongoing",
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(DashboardShell);
  const app = fixture.componentInstance;
  seed({ catalog: {
    repositories: [{ id: "r", label: "Project" }],
    sources: [],
    changes: [change],
    launchRepository: "r",
    revision: "1",
    notices: [],
    journalSnapshot: 0,
  } as Catalog });
  const reader = () => {
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay;
  };
  return { app, navigate, fixture, reader };
}
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});
describe("Angular workspace behavior", () => {
  it("keeps reader and detail instances under the real root shell across presentation states", () => {
    const events = new Subject();
    const router = {
      events,
      navigate: vi.fn().mockResolvedValue(true),
      parseUrl: () => ({ queryParams: {} }),
      url: "/ongoing",
    };
    const attach = vi.spyOn(DashboardCoordinator.prototype, "attach");
    const presentationReady = vi.spyOn(DashboardCoordinator.prototype, "presentationReady").mockImplementation(() => {});
    const registrations = vi.spyOn(LiveSyncService.prototype, "register");
    const subscribe = vi.spyOn(events, "subscribe");
    TestBed.configureTestingModule({ imports: [App], providers: [{ provide: Router, useValue: router }] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const reader = fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance;
    const detail = fixture.debugElement.query(By.directive(DetailDrawer)).componentInstance;
    const registrationCount = registrations.mock.calls.length;
    const subscriptionCount = subscribe.mock.calls.length;
    expect(subscriptionCount).toBe(1);
    expect(registrationCount).toBeGreaterThan(0);

    const store = TestBed.inject(AppStore);
    store.setReady(true);
    store.setSearchText("spec");
    seed({ detail: { id: "work-a", title: "DEP-12", repository: "local:one" } });
    fixture.detectChanges();
    store.setSearchText("");
    store.navigated("archive");
    seed({ detail: null });
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance).toBe(reader);
    expect(fixture.debugElement.query(By.directive(DetailDrawer)).componentInstance).toBe(detail);
    expect(store.view()).toBe("archive");
    expect(attach).toHaveBeenCalledTimes(1);
    expect(presentationReady).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledTimes(subscriptionCount);
    expect(registrations).toHaveBeenCalledTimes(registrationCount);
    fixture.destroy();
  });

  it("retains an existing-note edit across document navigation and a conflict reload", async () => {
    const { app, fixture, reader } = setup();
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
    await app.store.loadDocument(tasks);
    await app.store.loadDocument(design);
    expect(app.store.comment()).toBe("Keep this unsaved edit");
    expect(app.store.editingReview()?.marker).toBe(review.marker);
    await reader().saveComment();
    expect(app.store.comment()).toBe("Keep this unsaved edit");
    expect(app.store.commentStatus()).toContain("changed");
    expect(app.store.editingReview()?.marker).toBe(review.marker);
    reader().cancelReviewEdit();
    expect(app.store.comment()).toBe("");
    expect(app.store.editingReview()).toBeNull();
    fixture.destroy();
  });
  it("keeps a document switch when an earlier catalog notification finishes during loading", async () => {
    const { app, fixture } = setup();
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
    const navigation = app.store.loadDocument(proposal);
    finishCatalog(Response.json(app.store.catalog()!));
    await refresh;
    finishProposal(Response.json(proposal));
    await navigation;
    expect(app.store.document()?.path).toBe("proposal.md");
    expect(app.store.documentLoading()).toBe(false);
    fixture.destroy();
  });
  it("defaults to design and honors the remembered task document", async () => {
    const { app, navigate, fixture } = setup();
    await app.coordinator.openChange(change);
    expect(navigate.mock.calls[0][1].queryParams.doc).toBe("design.md");
    seed({ preferences: { schemaVersion: 1, documents: { "s:demo": "tasks.md" } } });
    await app.coordinator.openChange(change);
    expect(navigate.mock.calls[1][1].queryParams.doc).toBe("tasks.md");
    fixture.destroy();
  });
  it("shows full relative paths, explicit current state, local filtering and source-reference context", () => {
    const { app, fixture } = setup();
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
    const { app, fixture } = setup();
    seed({ document: {
      sourceId: "s", change: "demo", path: "design.md", location: "project", revision: "r1",
      text: "# Design", archived: false, canComment: true, tasks: [],
    } });
    TestBed.inject(AppStore).selectReaderChange(change);
    seed({ mobileDocumentNavigationOpen: true });
    fixture.detectChanges();
    const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    app.keyboard(event);
    fixture.detectChanges();
    expect(app.store.mobileDocumentNavigationOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector(".reader")).not.toBeNull();
    fixture.destroy();
  });
  it("scopes active changes without manufacturing journal activity", () => {
    const { app, fixture } = setup();
    expect(app["store"].activeChanges()).toHaveLength(1);
    seed({ selectedRepos: ["other"] });
    expect(app["store"].activeChanges()).toHaveLength(0);
    fixture.destroy();
  });
});
