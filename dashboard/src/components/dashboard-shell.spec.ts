import { TestBed, ComponentFixture } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../app";
import { enterRecordingAppWindow } from "../app-window.testing";
import { DashboardCoordinator } from "../dashboard-coordinator";
import { archiveCatalog, linkCatalog, linkRow as row, linkedTicket as linked } from "../fixtures.testing";
import { mount, routerStub } from "../mount.testing";
import { AppStore } from "../state/app-store";
import { seed, setNow, updateCatalog } from "../state/app-store.testing";
import { LiveSyncService } from "../state/live-sync";
import { DashboardShell } from "./dashboard-shell";
import { DetailDrawer } from "./detail-drawer";
import { ReaderOverlay } from "./reader-overlay";
import { activity, boardChanges, boardRouter, card, cardTitles, change, entry, keyOf, repo, saves, seedBoard, row as boardRow } from "../board-fixtures.testing";
import { dailyRouter, seedDaily, saves as dailySaves, type DailyOptions } from "../daily-fixtures.testing";
import { type Change, type Row, type Timeline } from "../models";
import { design, seedReviews } from "../reviews-server.testing";
import { DailyView } from "../views/daily-view";
import { OngoingView } from "../views/ongoing-view";
import { mountJournalShell, puts, timeline as journalTimeline } from "../journal-server.testing";
import { HistoryView } from "../views/history-view";
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("DetailDrawer preparation", () => {
  function setup() {
    const mounted = mount(DashboardShell, { url: "/history", state: { detail: { id: "work-a", title: "DEP-12", repository: "local:one" } } });
    mounted.fixture.detectChanges();
    return mounted;
  }

  it("uses DashboardShell's one document keyboard dispatcher and preserves detail-first Escape handling", () => {
    const { fixture, store } = setup();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(store.detail()).toBeNull();
    fixture.destroy();
  });
});

describe("History pagination across refreshes", () => {
  it("focuses the selected day before loading that History range through the store owner", async () => {
    vi.spyOn(DashboardCoordinator.prototype, "presentationReady").mockImplementation(() => {});
    TestBed.configureTestingModule({
      imports: [DashboardShell],
      providers: [{ provide: Router, useValue: { events: new Subject(), navigate: vi.fn(), parseUrl: () => ({ queryParams: {} }), url: "/history" } }],
    });
    const fixture = TestBed.createComponent(DashboardShell);
    fixture.detectChanges();
    const store = TestBed.inject(AppStore);
    const order: string[] = [];
    const focusHistoryDay = store.focusHistoryDay.bind(store);
    const focus = vi.spyOn(store, "focusHistoryDay").mockImplementation((date) => {
      order.push("focus");
      focusHistoryDay(date);
    });
    const load = vi.spyOn(store, "loadHistory").mockImplementation(async () => {
      order.push("load");
      return true;
    });

    await fixture.componentInstance.focusHistoryDay("2026-10-20");

    expect(focus).toHaveBeenCalledExactlyOnceWith("2026-10-20");
    expect(load).toHaveBeenCalledExactlyOnceWith();
    expect(order).toEqual(["focus", "load"]);
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-10-20", "2026-10-20"]);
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
  function setup() {
    const mounted = mount(DashboardShell, { state: { catalog: linkCatalog() }, ready: true });
    setNow(() => new Date("2026-10-28T12:00:00Z"));
    return mounted;
  }
  afterEach(() => {
    leave();
    vi.unstubAllGlobals();
  });

  it("opens a ticket link through the server, once, and opens no window", () => {
    const { fixture, element } = setup();
    enter();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    seed({ ongoing: [row("a", [linked])] });
    fixture.detectChanges();
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    element.ownerDocument.body.append(element);
    element.querySelector<HTMLAnchorElement>(".ticket-link")!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(opened).toEqual([["/api/open-external", { url: "https://company.atlassian.net/browse/DEP-12" }]]);
    expect(open).not.toHaveBeenCalled();
    fixture.destroy();
    element.remove();
  });
});

describe("Archive view and Open in editor", () => {
  function setup() {
    const { fixture, component: app } = mount(DashboardShell, { url: "/archive", state: { catalog: archiveCatalog() } });
    return { app, fixture };
  }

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

  it("remembers the editor preset in the preferences and ignores unknown values", () => {
    const { app, fixture } = setup();
    app.setEditor("system");
    expect(app.store.editor()).toBe("system");
    expect(app.store.preferences().editor).toBe("system");
    app.setEditor("notepad");
    expect(app.store.editor()).toBe("vscode");
    fixture.destroy();
  });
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
});

describe("loading and saving", () => {
  function setup(changes: Change[] = boardChanges()) {
    const router = boardRouter();
    TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: router }] });
    const fixture = TestBed.createComponent(DashboardShell);
    const app = fixture.componentInstance;
    const view = TestBed.createComponent(OngoingView).componentInstance;
    view.rememberBoard.subscribe((order) => app.rememberBoardOrder(order));
    view.openChange.subscribe(({ change, path }) => void app.coordinator.openChange(change, path));
    const { calls } = seedBoard(changes);
    return { app, view, fixture, calls, router, element: fixture.nativeElement as HTMLElement };
  }

  it("performs no preference save when the board renders, refreshes, or the journal moves", async () => {
    vi.useFakeTimers();
    const { app, calls, fixture } = setup();
    fixture.detectChanges();
    await app.store.loadOngoing();
    seed({ ongoing: [boardRow("t1")], unlinked: [entry("a", 1)] });
    fixture.detectChanges();
    await app.store.loadOngoing();
    await vi.advanceTimersByTimeAsync(5000);
    expect(saves(calls)).toEqual([]);
    expect(app.store.preferences().board).toBeUndefined();
    fixture.destroy();
  });

  it("offers only the copies that contain the requested document", () => {
    const doc = (path: string) => ({ path, label: "design", fingerprint: "1:1" });
    const a = change("dup", 0, 9, { sourceId: "a", variant: "va", documents: [doc("design.md")] });
    const b = change("dup", 0, 9, { sourceId: "b", variant: "va", documents: [doc("design.md"), doc("tasks.md")] });
    const { app, view, fixture } = setup([a, b]);
    const dup = app["store"].fullBoard().proposed[0];
    view.openCard(dup, "tasks.md");
    expect(app.store.copies()).toEqual([]);
    view.openCard(dup, "design.md");
    expect(app.store.copies().map((c) => c.sourceId)).toEqual(["a", "b"]);
    const overlay = fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay;
    expect(new Set(app.store.copies().map((copy, index) => overlay.trackCopy(index, copy))).size).toBe(2);
    expect(app.store.copyPath()).toBe("design.md");
    view.openCard(dup, "tasks.md");
    expect(app.store.copies()).toEqual([]);
    expect(app.store.copyPath()).toBeUndefined();
    fixture.destroy();
  });

  it("sets a route-driven chooser target and clears it when the chooser closes", async () => {
    const doc = (path: string) => ({ path, label: path, fingerprint: "1:1" });
    const first = change("dup", 0, 9, { sourceId: "a", variant: "one", documents: [doc("specs/nested.md")] });
    const second = change("dup", 0, 9, { sourceId: "a", variant: "two", documents: [doc("specs/nested.md")] });
    const { app, fixture, router } = setup([first, second]);
    router.url = "/history?source=a&change=dup&doc=specs%2Fnested.md";

    await app.coordinator["routeChanged"]();
    seed({ historyFrom: "2026-10-21", historyTo: "2026-10-28" });

    expect(app.store.copies()).toHaveLength(2);
    expect(app.store.copyPath()).toBe("specs/nested.md");
    fixture.detectChanges();
    (fixture.nativeElement.querySelector(".copy-choice button.secondary-button") as HTMLButtonElement).click();
    expect(app.store.copies()).toEqual([]);
    expect(app.store.copyPath()).toBeUndefined();
    fixture.destroy();
  });
});

describe("board rendering", () => {
  function setup(changes: Change[] = boardChanges()) {
    const router = boardRouter();
    TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: router }] });
    const fixture = TestBed.createComponent(DashboardShell);
    const app = fixture.componentInstance;
    const view = TestBed.createComponent(OngoingView).componentInstance;
    view.rememberBoard.subscribe((order) => app.rememberBoardOrder(order));
    view.openChange.subscribe(({ change, path }) => void app.coordinator.openChange(change, path));
    const { calls } = seedBoard(changes);
    return { app, view, fixture, calls, router, element: fixture.nativeElement as HTMLElement };
  }

  it("lays out columns with counts, change cards in their stage, and the latest activity of each card", () => {
    const { app, fixture, element } = setup();
    fixture.detectChanges();
    expect(Array.from(element.querySelectorAll(".board-column-heading h3")).map((h) => h.textContent)).toEqual(["Proposed", "In progress", "Done"]);
    expect(cardTitles(element, "proposed")).toEqual(["Proposal"]);
    expect(cardTitles(element, "in_progress")).toEqual(["Busy", "Second"]);
    expect(cardTitles(element, "done")).toEqual(["Finished"]);
    expect(Array.from(element.querySelectorAll("[data-testid^=board-count]")).map((c) => c.textContent)).toEqual(["1", "2", "1"]);
    const busy = element.querySelector('[data-card-key="change:github.com/acme/api/busy"]')!;
    expect(busy.textContent).toContain("0 / 9");
    expect(busy.textContent).toContain("In progress");
    expect(busy.querySelector("[data-testid=card-date]")!.textContent).toContain("27 Oct 2026");
    expect(element.querySelector('[data-card-key="change:github.com/acme/api/proposal"] [data-testid=card-date]')!.textContent).toContain("No activity recorded");
    expect(element.textContent).not.toContain("Pick up where you left off");
    expect(app["store"].boardTotal()).toBe(4);
    fixture.destroy();
  });

  it("uses stable shared palette cues for sidebar and distinct repository labels across card kinds", () => {
    const shared = change("shared", 0, 9, { repositories: [repo, "github.com/acme/other", repo] });
    const { app, fixture, element } = setup([shared, change("single", 0, 9), change("unlinked", 0, 9, { repositories: [] })]);
    updateCatalog((catalog) => ({
      ...catalog!,
      repositories: [
        { id: "github.com/acme/other", label: "other" },
        { id: repo, label: "api" },
        { id: "github.com/acme/added", label: "added later" },
      ],
    }));
    seed({ activity: [activity("shared", 1), activity("single", 1)] });
    const unknownRepository = "catalog-removed/repository";
    seed({ ongoing: [
      boardRow("DEP-12"),
      boardRow("REC-5", { repository: "github.com/acme/other", tickets: [{ provider: "jira", scope: "company", id: "REC-5" }] }),
      boardRow("OPS-77", { repository: unknownRepository, tickets: [{ provider: "jira", scope: "company", id: "OPS-77" }] }),
    ], unlinked: [entry("adhoc", 1)] });
    fixture.detectChanges();

    const sidebarColors = new Map(Array.from(element.querySelectorAll<HTMLButtonElement>(".repo-link"))
      .filter((link) => !link.querySelector(".all-dot"))
      .map((link) => [link.textContent!.trim(), link.querySelector(".repo-dot")!.getAttribute("data-repository-color")]));
    expect(sidebarColors.get("api")).toBe(app.store.repositoryPresentation(repo).color);
    expect(sidebarColors.get("other")).toBe(app.store.repositoryPresentation("github.com/acme/other").color);
    expect(sidebarColors.get("added later")).toBe(app.store.repositoryPresentation("github.com/acme/added").color);
    expect(element.querySelector(".all-dot")!.getAttribute("data-repository-color")).toBeNull();

    const sharedCard = Array.from(element.querySelectorAll<HTMLElement>('[data-kind="change"]'))
      .find((card) => card.querySelector(".change-title")?.textContent?.trim() === "Shared")!;
    expect(sharedCard.hasAttribute("data-repository-color")).toBe(false);
    expect(sharedCard.querySelectorAll(".card-repository-item")).toHaveLength(2);
    expect(Array.from(sharedCard.querySelectorAll(".card-repository-item .repo-dot")).map((dot) => dot.getAttribute("data-repository-color")))
      .toEqual([app.store.repositoryPresentation(repo).color, app.store.repositoryPresentation("github.com/acme/other").color]);
    expect(Array.from(sharedCard.querySelectorAll(".repo-dot")).every((dot) => dot.getAttribute("aria-hidden") === "true")).toBe(true);

    const singleChange = Array.from(element.querySelectorAll<HTMLElement>('[data-kind="change"]'))
      .find((card) => card.querySelector(".change-title")?.textContent?.trim() === "Single")!;
    expect(singleChange.getAttribute("data-repository-color")).toBe(app.store.repositoryPresentation(repo).color);
    const unlinkedChange = Array.from(element.querySelectorAll<HTMLElement>('[data-kind="change"]'))
      .find((card) => card.querySelector(".change-title")?.textContent?.trim() === "Unlinked")!;
    expect(unlinkedChange.hasAttribute("data-repository-color")).toBe(false);
    const ticket = element.querySelector('[data-kind="ticket"]')!;
    const adhoc = element.querySelector('[data-kind="adhoc"]')!;
    expect(ticket.getAttribute("data-repository-color")).toBe(app.store.repositoryPresentation(repo).color);
    expect(adhoc.getAttribute("data-repository-color")).toBe(app.store.repositoryPresentation(repo).color);
    expect(ticket.querySelector(".card-repository-item .repo-dot")!.getAttribute("aria-hidden")).toBe("true");
    expect(adhoc.querySelector(".card-repository-item .repo-dot")!.getAttribute("aria-hidden")).toBe("true");
    expect(sharedCard.querySelector(".card-footer")!.getAttribute("data-repository-color")).toBeNull();
    const unknownTicket = Array.from(element.querySelectorAll<HTMLElement>('[data-kind="ticket"]'))
      .find((card) => card.textContent?.includes("OPS-77"))!;
    expect(unknownTicket.querySelector(".card-repository-item")!.textContent).toContain(unknownRepository);
    expect(unknownTicket.querySelector(".repo-dot")!.getAttribute("data-repository-color")).toBe(app.store.repositoryPresentation(unknownRepository).color);

    seed({ selectedRepos: [repo] });
    updateCatalog((catalog) => ({ ...catalog!, repositories: [...catalog!.repositories].reverse() }));
    fixture.detectChanges();
    expect(element.querySelector('.repo-link[title="github.com/acme/api"] .repo-dot')!.getAttribute("data-repository-color")).toBe(app.store.repositoryPresentation(repo).color);
    fixture.destroy();
  });
});

describe("reordering", () => {
  function setup(changes: Change[] = boardChanges()) {
    const router = boardRouter();
    TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: router }] });
    const fixture = TestBed.createComponent(DashboardShell);
    const app = fixture.componentInstance;
    const view = TestBed.createComponent(OngoingView).componentInstance;
    view.rememberBoard.subscribe((order) => app.rememberBoardOrder(order));
    view.openChange.subscribe(({ change, path }) => void app.coordinator.openChange(change, path));
    const { calls } = seedBoard(changes);
    return { app, view, fixture, calls, router, element: fixture.nativeElement as HTMLElement };
  }

  it("saves the whole column's order when a card moves with the keyboard actions", async () => {
    vi.useFakeTimers();
    const { app, view, calls, fixture, element } = setup();
    fixture.detectChanges();
    expect(cardTitles(element, "in_progress")).toEqual(["Busy", "Second"]);
    element.querySelector<HTMLButtonElement>(`[data-card-key="${keyOf("second")}"] [data-move="up"]`)!.click();
    fixture.detectChanges();
    expect(cardTitles(element, "in_progress")).toEqual(["Second", "Busy"]);
    expect(saves(calls)).toEqual([]);
    await vi.advanceTimersByTimeAsync(500);
    expect(saves(calls)).toHaveLength(1);
    expect(saves(calls)[0].body.board.order).toEqual([keyOf("second"), keyOf("busy")]);
    view.moveCard(card(app.store, keyOf("second")), "down");
    await vi.advanceTimersByTimeAsync(500);
    expect(saves(calls).at(-1)!.body.board.order).toEqual([keyOf("busy"), keyOf("second")]);
    view.moveCard(card(app.store, keyOf("second")), "top");
    expect(app["store"].boardOrder()).toEqual([keyOf("second"), keyOf("busy")]);
    fixture.destroy();
  });

  it("keeps the order across a reload of the saved preferences", async () => {
    const first = setup();
    first.view.moveCard(card(first.app.store, keyOf("second")), "up");
    const saved = first.app.store.preferences().board!.order!;
    first.fixture.destroy();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    const second = setup();
    seed({ boardOrder: saved });
    second.fixture.detectChanges();
    expect(cardTitles(second.element, "in_progress")).toEqual(["Second", "Busy"]);
    second.fixture.destroy();
  });

  it("retains board and review scope controls when the routed view is recreated", () => {
    const { app, fixture, element } = setup();
    fixture.detectChanges();
    const previous = fixture.debugElement.query(By.directive(OngoingView)).componentInstance as OngoingView;
    app["store"].setBoardFilter("priority");
    app["store"].setInboxScope("archived");
    app["store"].navigated("archive");
    fixture.detectChanges();
    app["store"].navigated("ongoing");
    fixture.detectChanges();
    const recreated = fixture.debugElement.query(By.directive(OngoingView)).componentInstance as OngoingView;
    expect(app["store"].boardFilter()).toBe("priority");
    expect(recreated).not.toBe(previous);
    expect(recreated.boardFilter()).toBe("priority");
    expect(recreated.inboxScope()).toBe("archived");
    expect(element.querySelector(".scope-switch button.selected")?.textContent?.trim()).toBe("Archived");
    fixture.destroy();
  });

  it("keeps the rank of an active change that the repository selection hides, also in the saved preferences", async () => {
    const hidden = change("hidden", 0, 9, { repositories: ["github.com/acme/web"] });
    const { app, view, calls, fixture } = setup([change("busy", 0, 9), change("second", 0, 9), hidden]);
    seed({ selectedRepos: [repo] });
    seed({ activityScope: "[]" });
    seed({ activity: [activity("busy", 1), activity("second", 4)] });
    const hiddenKey = "change:github.com/acme/web/hidden";
    seed({ boardOrder: [hiddenKey] });
    view.moveCard(card(app.store, keyOf("second")), "up");
    expect(app["store"].boardOrder()).toContain(hiddenKey);
    await app.store.persistPreferences();
    expect(saves(calls).at(-1)!.body.board.order).toContain(hiddenKey);
    fixture.destroy();
  });
});

describe("Daily view preferences", () => {
  function setup(options: DailyOptions = {}) {
    const router = dailyRouter(options);
    TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: router }] });
    const fixture = TestBed.createComponent(DashboardShell);
    const { calls } = seedDaily(options);
    return { app: fixture.componentInstance, fixture, calls, router };
  }
  /** The Daily view of a rendered shell. */
  const dailyView = (fixture: ComponentFixture<DashboardShell>) => fixture.debugElement.query(By.directive(DailyView)).componentInstance as DailyView;

  it("performs no preference save when it renders, refreshes, or steps through days, and never saves the board order", async () => {
    vi.useFakeTimers();
    const { app, calls, fixture } = setup();
    seed({ view: "daily" });
    fixture.detectChanges();
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    await app.coordinator.refreshData();
    await dailyView(fixture).stepDaily("2026-10-21");
    await vi.advanceTimersByTimeAsync(5000);
    expect(dailySaves(calls)).toEqual([]);
    expect(app.store.preferences().board).toBeUndefined();
    expect(app.store.preferences().daily).toBeUndefined();
    fixture.destroy();
  });

  it("remembers the copy format and the links choice, and never remembers the day", async () => {
    vi.useFakeTimers();
    const { calls, fixture, router } = setup();
    router.url = "/daily?day=2026-10-21";
    seed({ view: "daily" });
    fixture.detectChanges();
    dailyView(fixture).setFormat("markdown");
    dailyView(fixture).setLinks(true);
    await vi.advanceTimersByTimeAsync(1000);
    const body = dailySaves(calls).at(-1)!.body;
    expect(body.daily).toEqual({ format: "markdown", links: true });
    expect(body.lastRoute).toBe("/daily");
    expect(body).not.toHaveProperty("board");
    fixture.destroy();
  });
});

describe("navigating between changes", () => {
  function setup() {
    vi.spyOn(DashboardShell.prototype, "ngAfterViewInit").mockImplementation(() => {});
    TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
    const fixture = TestBed.createComponent(DashboardShell);
    return { ...seedReviews(), fixture };
  }
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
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

  it("answers [ and ] unless the user is typing", async () => {
    const { store, fixture } = await changed();
    const press = (key: string, target: Element = document.body, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
      target.dispatchEvent(event);
      return event;
    };
    expect(press("]").defaultPrevented).toBe(true);
    expect(store.changePosition()).toBe(1);
    expect(press("]").defaultPrevented).toBe(true);
    expect(store.changePosition()).toBe(2);
    expect(press("[").defaultPrevented).toBe(true);
    expect(store.changePosition()).toBe(1);
    const field = document.createElement("textarea");
    document.body.append(field);
    expect(press("]", field).defaultPrevented).toBe(false);
    expect(store.changePosition()).toBe(1);
    expect(press("]", document.body, { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(store.changePosition()).toBe(1);
    field.remove();
    fixture.destroy();
  });
});

async function acceptHistoryTimezone(app: DashboardShell, zone: string) {
  const store = TestBed.inject(AppStore);
  store.setHistoryTimezoneInput(zone);
  if (await store.acceptHistoryTimezone()) await app.acceptedHistoryTimezone();
}

describe("History in the shell", () => {
  it("recreates History from store state and routes selected work into the shell detail and reader", async () => {
    const { app, fixture } = mountJournalShell();
    app.store.setReady(true);
    const store = TestBed.inject(AppStore);
    const row: Row = {
      id: "work-1", repository: "r", title: "History work", status: "in_progress", firstAt: "2026-10-27T10:00:00Z", startedAt: null,
      lastAt: "2026-10-27T10:00:00Z", elapsedSeconds: 0, activityDates: ["2026-10-27"], completionDates: [], resumedDates: [], changes: ["demo"], tickets: [],
      observationCount: 1, visibleCount: 1, clippedStart: false,
    };
    seed({ view: "history", historyTimeline: { ...journalTimeline, rows: [row], total: 1 } as Timeline });
    expect(app.view()).toBe("history");
    store.evaluateHistory();
    store.setHistoryFromInput("2026-10-10");
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector("history-view")).not.toBeNull();
    const first = fixture.debugElement.query(By.directive(HistoryView)).componentInstance as HistoryView;
    expect(store.historyFromInput()).toBe("2026-10-10");
    seed({ view: "ongoing" });
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.directive(HistoryView))).toBeNull();
    seed({ view: "history" });
    fixture.detectChanges();
    const recreated = fixture.debugElement.query(By.directive(HistoryView)).componentInstance as HistoryView;
    expect(recreated).not.toBe(first);
    expect(store.historyFromInput()).toBe("2026-10-10");
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>(".row-label")!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(store.detail()?.id).toBe("work-1");
    expect(element.querySelector(".activity-detail h2")?.textContent).toContain("History work");
    element.querySelector<HTMLButtonElement>(".associated-docs button")!.click();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(["/history"], expect.objectContaining({
      queryParams: expect.objectContaining({ source: "s", change: "demo", doc: "design.md" }),
    }));
    fixture.destroy();
  });

  it("does not write dates when History loads and saves the timezone only after the user chose it", async () => {
    const { app, server, fixture } = mountJournalShell();
    app.store.setReady(true);
    app.store.evaluateHistory();
    await app.store.loadHistory();
    await app.store.loadHistory();
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(puts(server)).toHaveLength(0);
    await app.store.persistPreferences();
    expect(puts(server)).toHaveLength(1);
    const saved = puts(server)[0].body;
    expect(saved.history.range).toEqual({ kind: "relative", days: 30 });
    expect(saved.history).not.toHaveProperty("from");
    expect(saved.history).not.toHaveProperty("to");
    expect(saved.history).not.toHaveProperty("timezone");
    const refreshData = vi.spyOn(TestBed.inject(DashboardCoordinator), "refreshData");
    await acceptHistoryTimezone(app, "Europe/Warsaw");
    expect(refreshData).toHaveBeenCalledTimes(1);
    await app.store.persistPreferences();
    expect(puts(server).at(-1)!.body.history.timezone).toBe("Europe/Warsaw");
    fixture.destroy();
  });
});
