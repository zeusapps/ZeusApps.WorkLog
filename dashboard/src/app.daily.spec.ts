import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DashboardShell } from "./components/dashboard-shell";
import { By } from "@angular/platform-browser";
import { seed, seedLiveSnapshot, setNow, seedCoordinatorDataLoaded } from "./state/app-store.testing";
import { AppStore } from "./state/app-store";
import { DailyView } from "./views/daily-view";
import { LiveSyncService } from "./state/live-sync";
import type { Catalog, Change, ChangeActivity, DailyDigest, DailyItem, Entry, Row, Ticket } from "./models";
import { primeLiveRevision, sendRevision } from "./app-live-test-helpers";

const repo = "github.com/acme/api";
const now = new Date("2026-10-28T12:00:00Z");
const todayStart = "2026-10-28T00:00:00.000Z";
const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3600000).toISOString();
const dep1232: Ticket = { provider: "jira", scope: "acme.atlassian.net", id: "DEP-1232" };
const dep1240: Ticket = { provider: "jira", scope: "acme.atlassian.net", id: "DEP-1240" };

const change = (name: string, completed: number | null, total: number | null): Change => ({
  sourceId: "s", name, directoryName: name, variant: "v-" + name, archived: false, archivedOn: null, repositories: [repo],
  documents: [{ path: "design.md", label: "design", fingerprint: "1:1" }], completedTasks: completed, totalTasks: total, error: null,
});
const activity = (name: string, lastAt: string): ChangeActivity => ({ repository: repo, change: name, firstAt: daysAgo(30), lastAt, lastStatus: "in_progress" });
const row = (id: string, title: string, tickets: Ticket[], lastAt: string): Row => ({
  id, repository: repo, title, status: "in_progress", firstAt: daysAgo(3), startedAt: null, lastAt, elapsedSeconds: 0,
  activityDates: [], completionDates: [], resumedDates: [], changes: [], tickets, observationCount: 1, visibleCount: 1, clippedStart: false,
});
const entry = (id: string, occurredAt: string, summary: string | null, extra: Partial<Entry> = {}): Entry => ({
  id, repository: repo, change: null, status: "in_progress", summary, occurredAt, agent: "claude", branch: null, tickets: [], extractedTicketId: null, ...extra,
});
const item = (id: string, title: string, tickets: Ticket[], status: string, primary: Entry, extra: Partial<DailyItem> = {}): DailyItem => ({
  id, title, repository: repo, tickets, changes: [], status, primary, others: [], ...extra,
});

const yesterdayItems = [
  item("r", "DEP-1232", [dep1232], "done", entry("r1", "2026-10-22T15:00:00Z", "Retry policy for export jobs merged", { status: "done" }), {
    changes: ["retry-policy"],
    others: [entry("r0", "2026-10-22T10:00:00Z", "Started the retry work", { status: "started" })],
  }),
  item("w", "add-work-dashboard", [], "in_progress", entry("w1", "2026-10-22T12:00:00Z", "Review comments edit/delete"), { changes: ["add-work-dashboard"] }),
  item("adhoc:a", "Tried a spike", [], "in_progress", entry("a", "2026-10-22T09:00:00Z", "Tried a spike")),
];
const digest = (extra: Partial<DailyDigest> = {}): DailyDigest => ({
  day: "2026-10-22",
  previousDay: "2026-10-21",
  nextDay: null,
  items: yesterdayItems,
  today: [
    item("exp-identity", "DEP-1240", [dep1240], "in_progress", entry("x1", hoursAgo(2), "Export retries wired to the job scheduler; load test remains"), {
      others: [entry("x0", hoursAgo(5), "Wrote the scheduler hook")],
    }),
  ],
  ...extra,
});

interface Call {
  path: string;
  method: string;
  body: any;
}
function setup(options: { daily?: DailyDigest; query?: Record<string, string>; fail?: number } = {}) {
  const calls: Call[] = [];
  const events = new Subject<unknown>();
  const router = {
    events,
    url: "/daily",
    navigate: vi.fn().mockResolvedValue(true),
    parseUrl: () => ({ root: { children: { primary: { segments: [{ path: "daily" }] } } }, queryParams: options.query ?? {} }),
  };
  TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: router }] });
  const fixture = TestBed.createComponent(DashboardShell);
  const app = fixture.componentInstance;
  setNow(() => now);
  const catalog = {
    repositories: [{ id: repo, label: "api" }], sources: [{ id: "s", repositories: [repo], location: "project", error: null }],
    changes: [change("add-work-dashboard", 2, 9), change("quiet-one", 0, 9), change("idea", 0, 9), change("export-retries", 0, 9)],
    launchRepository: null, revision: "1", notices: [], journalSnapshot: 3,
  } as Catalog;
  const served = { catalog };
  seed({ catalog: catalog });
  app.store.setReady(true);
  seed({ activityScope: "[]" });
  seed({ activity: [activity("add-work-dashboard", daysAgo(1)), activity("quiet-one", daysAgo(20))] });
  seed({ ongoing: [row("exp-identity", "DEP-1240", [dep1240], hoursAgo(2))], ongoingScope: "[]" });
  seedCoordinatorDataLoaded();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const path = String(input);
    calls.push({ path, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body as string) : undefined });
    if (path === "/api/state") return new Response(null, { status: 204 });
    if (path === "/api/catalog") return Response.json(served.catalog);
    if (path === "/api/daily") {
      if (options.fail) return Response.json({ error: "day must be earlier than the current local date." }, { status: options.fail });
      return Response.json(options.daily ?? digest());
    }
    if (path === "/api/timeline") return Response.json({ snapshot: 7, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } });
    if (path === "/api/ongoing/unlinked") return Response.json({ snapshot: 7, entries: [], truncated: false });
    throw new Error("Unexpected request: " + path);
  });
  return { app, fixture, calls, router, events, served, element: fixture.nativeElement as HTMLElement };
}
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

const saves = (calls: Call[]) => calls.filter((c) => c.method === "PUT" && c.path === "/api/state");
const lines = (element: HTMLElement, section: string) =>
  Array.from(element.querySelectorAll(`[data-testid="${section}"] .daily-line`)).map((l) => l.querySelector(".daily-title")!.textContent!.trim());
/** The Daily view of a rendered shell; its derived lines and copy actions live here. */
const dailyView = (fixture: ComponentFixture<DashboardShell>) => fixture.debugElement.query(By.directive(DailyView)).componentInstance as DailyView;
const flush = () => new Promise((resolve) => setTimeout(resolve));

describe("Daily view rendering and loading", () => {
  it("requests the digest with the start of today, the zone, the selection, and no day by default", async () => {
    const { app, calls, fixture } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    expect(calls.find((c) => c.path === "/api/daily")!.body).toEqual({ before: todayStart, timezone: "UTC", repositories: [] });
    fixture.destroy();
  });

  it("shows a loading state and does not copy until the Ongoing rows for the selection have loaded", async () => {
    const { app, fixture, element } = setup();
    seed({ ongoingScope: null });
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(dailyView(fixture).todayView()).toBeNull();
    expect(element.querySelector('[data-testid="daily-today"]')!.textContent).toContain("Reading today's work");
    const blockers = element.querySelector('[data-testid="daily-blockers"]')!;
    expect(blockers.textContent).toContain("Reading today's work");
    expect(blockers.textContent).not.toContain("No blockers recorded");
    expect(element.querySelector<HTMLButtonElement>('[data-testid="copy-daily"]')!.disabled).toBe(true);
    await app.store.loadOngoing();
    fixture.detectChanges();
    expect(dailyView(fixture).todayView()).not.toBeNull();
    expect(element.querySelector<HTMLButtonElement>('[data-testid="copy-daily"]')!.disabled).toBe(false);
    // A different selection is not covered by what has loaded.
    seed({ selectedRepos: [repo] });
    fixture.detectChanges();
    expect(dailyView(fixture).todayView()).toBeNull();
    fixture.destroy();
  });

  it("sends the selected day and the repository selection", async () => {
    const { app, calls, fixture } = setup();
    seed({ view: "daily" });
    seed({ dailyDay: "2026-10-20" });
    seed({ selectedRepos: [repo] });
    await TestBed.inject(AppStore).loadDaily();
    expect(calls.find((c) => c.path === "/api/daily")!.body).toEqual({ before: todayStart, timezone: "UTC", repositories: [repo], day: "2026-10-20" });
    fixture.destroy();
  });

  it("renders Today from the board first, then Yesterday in the server order, then Blockers", async () => {
    const { app, fixture, element } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(lines(element, "daily-yesterday")).toEqual(["DEP-1232", "Add work dashboard", "Tried a spike"]);
    // The In-progress change with ticked tasks and the ticket card both belong to Today; the quiet change and the proposal do not.
    expect(lines(element, "daily-today").sort()).toEqual(["Add work dashboard", "DEP-1240"]);
    expect(element.querySelector('[data-testid="daily-blockers"]')!.textContent).toContain("No blockers recorded");
    const order = Array.from(element.querySelectorAll("[data-testid='daily-yesterday'], [data-testid='daily-today'], [data-testid='daily-blockers']")).map((s) => s.getAttribute("data-testid"));
    expect(order).toEqual(["daily-today", "daily-yesterday", "daily-blockers"]);
    expect(element.querySelector('[data-testid="daily-day"]')!.textContent).toContain("Thu 22 Oct");
    expect(element.querySelector('[data-testid="daily-day-kind"]')!.textContent).toContain("Last recorded day");
    expect(element.querySelector('[data-testid="daily-proposed"]')!.textContent).toContain("2 proposed changes");
    fixture.destroy();
  });

  it("shows today's status and summary on a Today line, the others collapsed, and only the title for a card with nothing today", async () => {
    const { app, fixture, element } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    const today = Array.from(element.querySelectorAll('[data-testid="daily-today-line"]'));
    const exportLine = today.find((l) => l.getAttribute("data-card-key")!.startsWith("ticket:"))!;
    expect(exportLine.querySelector('[data-testid="daily-today-summary"]')!.textContent).toContain("load test remains");
    expect(exportLine.textContent).toContain("In progress");
    expect(exportLine.querySelector("details summary")!.textContent).toContain("1 other observation today");
    const dashboardLine = today.find((l) => l.getAttribute("data-card-key")!.startsWith("change:"))!;
    expect(dashboardLine.querySelector('[data-testid="daily-today-summary"]')).toBeNull();
    expect(dashboardLine.querySelector(".daily-status")).toBeNull();
    fixture.destroy();
  });

  it("collapses other observations of a Yesterday line and shows an unlinked line by its summary only", async () => {
    const { app, fixture, element } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    const first = element.querySelector('[data-testid="daily-yesterday"] .daily-line')!;
    expect(first.querySelector('[data-testid="daily-summary"]')!.textContent).toContain("Retry policy");
    expect(first.querySelector("details summary")!.textContent).toContain("1 other observation");
    expect(first.querySelector("a.ticket-link")?.getAttribute("href")).toBe("https://acme.atlassian.net/browse/DEP-1232");
    const adhoc = element.querySelector('[data-item-id="adhoc:a"]')!;
    expect(adhoc.querySelector('[data-testid="daily-summary"]')).toBeNull();
    expect(adhoc.querySelector("details")).toBeNull();
    fixture.destroy();
  });

  it("states that no earlier work exists and still shows Today", async () => {
    const { app, fixture, element } = setup({ daily: digest({ day: null, previousDay: null, nextDay: null, items: [] }) });
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(element.querySelector('[data-testid="daily-empty"]')!.textContent).toContain("No earlier recorded work exists");
    expect(lines(element, "daily-today")).not.toEqual([]);
    expect((element.querySelector('[data-testid="daily-previous"]') as HTMLButtonElement).disabled).toBe(true);
    fixture.destroy();
  });

  it("lists Today in the saved priority order", async () => {
    const { app, fixture, element } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    seed({ boardOrder: ["change:" + repo + "/add-work-dashboard", "ticket:exp-identity"] });
    fixture.detectChanges();
    expect(lines(element, "daily-today")).toEqual(["Add work dashboard", "DEP-1240"]);
    seed({ boardOrder: ["ticket:exp-identity", "change:" + repo + "/add-work-dashboard"] });
    fixture.detectChanges();
    expect(lines(element, "daily-today")).toEqual(["DEP-1240", "Add work dashboard"]);
    fixture.destroy();
  });

  it("identifies the repository of each line", async () => {
    const { app, fixture, element } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(element.querySelector('[data-testid="daily-yesterday"] .daily-line')!.textContent).toContain("api");
    fixture.destroy();
  });
});

describe("Daily view navigation", () => {
  it("steps to the previous and next recorded days through the URL", async () => {
    const { app, fixture, element, router } = setup({ daily: digest({ nextDay: "2026-10-23" }) });
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(element.querySelector('[data-testid="daily-day-kind"]')!.textContent).toContain("Recorded day");
    (element.querySelector('[data-testid="daily-previous"]') as HTMLButtonElement).click();
    expect(router.navigate).toHaveBeenLastCalledWith(["/daily"], { queryParams: { day: "2026-10-21" } });
    (element.querySelector('[data-testid="daily-next"]') as HTMLButtonElement).click();
    expect(router.navigate).toHaveBeenLastCalledWith(["/daily"], { queryParams: { day: "2026-10-23" } });
    fixture.destroy();
  });

  it("disables stepping where no neighbouring recorded day exists", async () => {
    const { app, fixture, element } = setup({ daily: digest({ previousDay: null }) });
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect((element.querySelector('[data-testid="daily-previous"]') as HTMLButtonElement).disabled).toBe(true);
    expect((element.querySelector('[data-testid="daily-next"]') as HTMLButtonElement).disabled).toBe(true);
    fixture.destroy();
  });

  it("reads the day from the URL when the route changes and loads when it changes", async () => {
    const { app, calls, fixture } = setup({ query: { day: "2026-10-20" } });
    await app.coordinator["routeChanged"]();
    await flush();
    expect(app.view()).toBe("daily");
    expect(TestBed.inject(AppStore).dailyDay()).toBe("2026-10-20");
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    expect(calls.find((c) => c.path === "/api/daily")!.body.day).toBe("2026-10-20");
    await app.coordinator["routeChanged"]();
    await flush();
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    fixture.destroy();
  });

  it("ignores an invalid day in the URL", async () => {
    const { app, calls, fixture } = setup({ query: { day: "yesterday" } });
    await app.coordinator["routeChanged"]();
    await flush();
    expect(TestBed.inject(AppStore).dailyDay()).toBeNull();
    expect(calls.find((c) => c.path === "/api/daily")!.body.day).toBeUndefined();
    fixture.destroy();
  });

  it("falls back to the last recorded day when the server rejects the selected day", async () => {
    const { app, router, fixture } = setup({ fail: 400 });
    seed({ view: "daily" });
    seed({ dailyDay: "2026-10-28" });
    const load = TestBed.inject(AppStore).loadDaily();
    await load;
    expect(TestBed.inject(AppStore).dailyDay()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(["/daily"], { replaceUrl: true });
    expect(app.store.notice()).toContain("Showing the last recorded day");
    fixture.destroy();
  });

  it("refreshes with the data refresh while the Daily view is open, and not otherwise", async () => {
    const { app, calls, fixture } = setup();
    seed({ view: "ongoing" });
    await app.coordinator.refreshData();
    expect(calls.some((c) => c.path === "/api/daily")).toBe(false);
    seed({ view: "daily" });
    await app.coordinator.refreshData();
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    fixture.destroy();
  });

  it("reloads Daily when only the digest revision moved, and not for an unchanged vector", async () => {
    const { app, calls, fixture, served } = setup();
    seed({ view: "daily" });
    app.store.evaluateHistory();
    seedLiveSnapshot(3, 10);
    served.catalog = { ...served.catalog, digestRevision: 10 };
    primeLiveRevision( { journal: 3, digests: 10 });
    await TestBed.inject(LiveSyncService).receiveRevision(TestBed.inject(LiveSyncService).revisionTracker.desired()!);
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(0);
    served.catalog = { ...served.catalog, digestRevision: 11 };
    await sendRevision( { digests: 11, dirty: ["digests"] });
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    expect(calls.some((c) => c.path === "/api/timeline")).toBe(false);
    await TestBed.inject(LiveSyncService).receiveRevision(TestBed.inject(LiveSyncService).revisionTracker.desired()!);
    expect(calls.filter((c) => c.path === "/api/daily")).toHaveLength(1);
    fixture.destroy();
  });

  it("asks for the new day's digest after the date rolls over", async () => {
    const { app, calls, fixture } = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    setNow(() => new Date("2026-10-29T08:00:00Z"));
    await TestBed.inject(AppStore).loadDaily();
    const bodies = calls.filter((c) => c.path === "/api/daily").map((c) => c.body.before);
    expect(bodies).toEqual([todayStart, "2026-10-29T00:00:00.000Z"]);
    fixture.destroy();
  });
});

describe("Daily view preferences", () => {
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
    expect(saves(calls)).toEqual([]);
    expect(app.store.preferences().board).toBeUndefined();
    expect(app.store.preferences().daily).toBeUndefined();
    fixture.destroy();
  });

  it("remembers the copy format and the links choice, and never remembers the day", async () => {
    vi.useFakeTimers();
    const { app, calls, fixture, router } = setup();
    router.url = "/daily?day=2026-10-21";
    seed({ view: "daily" });
    fixture.detectChanges();
    dailyView(fixture).setFormat("markdown");
    dailyView(fixture).setLinks(true);
    await vi.advanceTimersByTimeAsync(1000);
    const body = saves(calls).at(-1)!.body;
    expect(body.daily).toEqual({ format: "markdown", links: true });
    expect(body.lastRoute).toBe("/daily");
    expect(body).not.toHaveProperty("board");
    fixture.destroy();
  });

  it("ignores an unknown format and defaults to text without links", () => {
    const { fixture } = setup();
    const store = TestBed.inject(AppStore);
    expect(store.dailyFormat()).toBe("text");
    expect(store.dailyLinks()).toBe(false);
    store.setDailyFormat("html");
    expect(store.dailyFormat()).toBe("text");
    fixture.destroy();
  });
});

describe("Copy for daily", () => {
  const plain = [
    "Yesterday (Thu 22 Oct):",
    "- DEP-1232 — done — Retry policy for export jobs merged",
    "- add-work-dashboard — in progress — Review comments edit/delete",
    "- Tried a spike — in progress",
    "Today:",
    "- DEP-1240 — in progress — Export retries wired to the job scheduler; load test remains",
    "- add-work-dashboard",
    "Blockers:",
    "- No blockers recorded",
  ].join("\n");

  async function copied(configure: (store: AppStore) => void = () => {}) {
    const harness = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    // Both Today cards carry the same priority here, so pin the order the fixture is written in.
    seed({ boardOrder: ["ticket:exp-identity", "change:" + repo + "/add-work-dashboard"] });
    configure(TestBed.inject(AppStore));
    harness.fixture.detectChanges();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await dailyView(harness.fixture).copyDaily();
    return { ...harness, writeText };
  }

  it("copies the plain-text block without links by default", async () => {
    const { writeText, app, fixture } = await copied();
    expect(writeText).toHaveBeenCalledWith(plain);
    expect(app.store.copyToast()).toBe("Daily copied.");
    fixture.destroy();
  });

  it("copies Markdown with ticket links when chosen", async () => {
    const { writeText, fixture } = await copied((store) => {
      store.setDailyFormat("markdown");
      store.setDailyLinks(true);
    });
    expect(writeText).toHaveBeenCalledWith(
      [
        "**Yesterday (Thu 22 Oct)**",
        "",
        "- [DEP-1232](https://acme.atlassian.net/browse/DEP-1232) — done — Retry policy for export jobs merged",
        "- add-work-dashboard — in progress — Review comments edit/delete",
        "- Tried a spike — in progress",
        "",
        "**Today**",
        "",
        "- [DEP-1240](https://acme.atlassian.net/browse/DEP-1240) — in progress — Export retries wired to the job scheduler; load test remains",
        "- add-work-dashboard",
        "",
        "**Blockers**",
        "",
        "- No blockers recorded",
      ].join("\n"),
    );
    fixture.destroy();
  });

  it("copies Markdown without links as plain IDs", async () => {
    const { writeText, fixture } = await copied((store) => store.setDailyFormat("markdown"));
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain("- DEP-1232 — done");
    expect(text).not.toContain("](");
    fixture.destroy();
  });

  it("offers the text for manual copying when the clipboard is unavailable", async () => {
    const harness = setup();
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    seed({ boardOrder: ["ticket:exp-identity", "change:" + repo + "/add-work-dashboard"] });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) }, configurable: true });
    harness.fixture.detectChanges();
    await dailyView(harness.fixture).copyDaily();
    expect(harness.app.store.manualCopy()).toEqual({ title: "Copy this daily", text: plain, multiline: true });
    harness.fixture.destroy();
  });

  it("copies nothing before the digest and the board are loaded", async () => {
    const harness = setup();
    seed({ view: "daily" });
    harness.fixture.detectChanges();
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await dailyView(harness.fixture).copyDaily();
    expect(writeText).not.toHaveBeenCalled();
    harness.fixture.destroy();
  });
});

describe("Daily agent digests", () => {
  type Stored = { covers: string[]; text: string; done?: string[]; next?: string[]; blockers?: string[] };
  const withDigests = (digests: Stored[], base: DailyDigest = digest()) => ({ ...base, digests });
  const shown = async (daily: DailyDigest) => {
    const harness = setup({ daily });
    seed({ view: "daily" });
    await TestBed.inject(AppStore).loadDaily();
    seed({ boardOrder: ["ticket:exp-identity", "change:" + repo + "/add-work-dashboard"] });
    harness.fixture.detectChanges();
    return harness;
  };
  const part = (scope: Element, name: string) => scope.querySelector(`[data-testid="daily-part-${name}"]`);
  const bullets = (scope: Element, name: string) => Array.from(part(scope, name)?.querySelectorAll("li") ?? []).map((li) => li.textContent!.trim());
  const labels = (scope: Element) => Array.from(scope.querySelectorAll(".daily-part-label")).map((l) => l.textContent!.trim());
  const todayLine = (element: HTMLElement) => element.querySelector('[data-testid="daily-today-line"][data-card-key^="ticket:"]')!;
  const retry = { covers: ["r0", "r1"], text: "Done: Merged. Next: Roll out.", done: ["Merged the retry policy", "Tuned the backoff"], next: ["Roll out to staging"], blockers: [] as string[] };

  it("shows a matching structured digest as Done and Next lists with the mark, status and collapsed observations unchanged", async () => {
    const { fixture, element } = await shown(withDigests([retry]));
    const first = element.querySelector('[data-testid="daily-yesterday"] .daily-line')!;
    const summary = first.querySelector('[data-testid="daily-summary"]')!;
    expect(bullets(first, "done")).toEqual(["Merged the retry policy", "Tuned the backoff"]);
    expect(bullets(first, "next")).toEqual(["Roll out to staging"]);
    expect(part(first, "blockers")).toBeNull();
    expect(labels(first)).toEqual(["Done", "Next"]);
    expect(summary.textContent).not.toContain("Retry policy for export jobs merged");
    expect(summary.querySelector('[data-testid="daily-digest-mark"]')!.textContent).toBe("agent digest");
    expect(first.querySelector(".daily-status")!.textContent).toBe("Recorded done");
    expect(first.querySelector("details summary")!.textContent).toContain("1 other observation");
    expect(first.querySelector("details li")!.textContent).toContain("Started the retry work");
    expect(element.querySelectorAll('[data-testid="daily-digest-mark"]')).toHaveLength(1);
    fixture.destroy();
  });

  it.each([
    ["without lists", { covers: ["r0", "r1"], text: "Merged the retry policy." }],
    ["with the server's single Done bullet", { covers: ["r0", "r1"], text: "Merged the retry policy.", done: ["Merged the retry policy."], next: [], blockers: [] }],
  ])("shows an earlier single-text digest %s under Done with the mark", async (_name, stored) => {
    const { fixture, element } = await shown(withDigests([stored]));
    const first = element.querySelector('[data-testid="daily-yesterday"] .daily-line')!;
    expect(bullets(first, "done")).toEqual(["Merged the retry policy."]);
    expect(labels(first)).toEqual(["Done"]);
    expect(first.querySelector('[data-testid="daily-digest-mark"]')).not.toBeNull();
    fixture.destroy();
  });

  it("shows the latest summary as one Done bullet when no digest matches, with no mark", async () => {
    const { fixture, element } = await shown(digest());
    const first = element.querySelector('[data-testid="daily-yesterday"] .daily-line')!;
    expect(bullets(first, "done")).toEqual(["Retry policy for export jobs merged"]);
    expect(labels(first)).toEqual(["Done"]);
    expect(first.querySelector('[data-testid="daily-digest-mark"]')).toBeNull();
    fixture.destroy();
  });

  it("keeps one digest issue across repeated failure and clears it after an absent or null successful response", async () => {
    let payload: DailyDigest = {
      ...digest(),
      digestIssue: { category: "unavailable", message: "Saved digests are temporarily unavailable." },
    };
    const harness = await shown(payload);
    const { app, fixture, element } = harness;
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) =>
      String(input) === "/api/daily" ? Response.json(payload) : serve(input, init));

    expect(element.querySelectorAll("[data-testid='daily-digest-issue']")).toHaveLength(1);
    expect(element.querySelector("[data-testid='daily-digest-issue']")!.textContent).toContain("temporarily unavailable");
    expect(element.querySelector("[data-testid='daily-summary']")!.textContent).toContain("Retry policy for export jobs merged");
    expect(element.querySelector("[data-testid='daily-today-summary']")!.textContent).toContain("Export retries wired to the job scheduler");
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(element.querySelectorAll("[data-testid='daily-digest-issue']")).toHaveLength(1);
    expect(element.querySelector("[data-testid='daily-summary']")!.textContent).toContain("Retry policy for export jobs merged");

    payload = { ...digest(), digestIssue: null };
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(element.querySelector("[data-testid='daily-digest-issue']")).toBeNull();
    expect(element.querySelector("[data-testid='daily-summary']")!.textContent).toContain("Retry policy for export jobs merged");
    expect(element.querySelector("[data-testid='daily-today-summary']")!.textContent).toContain("Export retries wired to the job scheduler");

    payload = digest();
    await TestBed.inject(AppStore).loadDaily();
    fixture.detectChanges();
    expect(element.querySelector("[data-testid='daily-digest-issue']")).toBeNull();
    expect(element.querySelector("[data-testid='daily-summary']")!.textContent).toContain("Retry policy for export jobs merged");
    fixture.destroy();
  });

  it("shows a matching digest on a Today line", async () => {
    const { fixture, element } = await shown(withDigests([{ covers: ["x0", "x1"], text: "Scheduler hook is in." }]));
    const line = todayLine(element);
    expect(bullets(line, "done")).toEqual(["Scheduler hook is in."]);
    expect(line.querySelector('[data-testid="daily-digest-mark"]')).not.toBeNull();
    expect(line.querySelector("details summary")!.textContent).toContain("1 other observation today");
    fixture.destroy();
  });

  it("falls back to the latest summary when a later observation made the digest stale", async () => {
    const { fixture, element } = await shown(withDigests([{ covers: ["x0", "x1"], text: "Scheduler hook is in." }], {
      ...digest(),
      today: [item("exp-identity", "DEP-1240", [dep1240], "in_progress", entry("x2", hoursAgo(1), "Load test passed"), {
        others: [entry("x1", hoursAgo(2), "Export retries wired to the job scheduler; load test remains"), entry("x0", hoursAgo(5), "Wrote the scheduler hook")],
      })],
    }));
    const line = todayLine(element);
    expect(bullets(line, "done")).toEqual(["Load test passed"]);
    expect(labels(line)).toEqual(["Done"]);
    expect(line.querySelector('[data-testid="daily-digest-mark"]')).toBeNull();
    fixture.destroy();
  });

  it("shows the latest summary when the digest covers observations of another day split", async () => {
    const { fixture, element } = await shown(withDigests([{ covers: ["r1"], text: "Only one of the two.", done: ["Only one of the two."] }]));
    const first = element.querySelector('[data-testid="daily-yesterday"] .daily-line')!;
    expect(bullets(first, "done")).toEqual(["Retry policy for export jobs merged"]);
    fixture.destroy();
  });

  it("uses the no-summary label when a line has neither digest nor summary", async () => {
    const { fixture, element } = await shown({
      ...digest(),
      today: [item("exp-identity", "DEP-1240", [dep1240], "in_progress", entry("x1", hoursAgo(2), null))],
    });
    expect(bullets(todayLine(element), "done")).toEqual(["No summary recorded"]);
    fixture.destroy();
  });

  describe("blockers", () => {
    const blocked = { covers: ["x0", "x1"], text: "t", done: ["Hook added"], next: ["Load test"], blockers: ["API access from the platform team"] };
    const section = (element: HTMLElement) => element.querySelector('[data-testid="daily-blockers"]')!;

    it("lists the blockers of a Today digest with the line's ticket", async () => {
      const { fixture, element } = await shown(withDigests([blocked]));
      const text = section(element).textContent!;
      expect(text).toContain("DEP-1240");
      expect(text).toContain("API access from the platform team");
      expect(text).not.toContain("No blockers recorded");
      expect(bullets(todayLine(element), "blockers")).toEqual(["API access from the platform team"]);
      fixture.destroy();
    });

    it("says that no blockers are recorded when no Today line has blocker bullets", async () => {
      const { fixture, element } = await shown(withDigests([{ ...blocked, blockers: [] }]));
      expect(section(element).textContent).toContain("No blockers recorded");
      expect(section(element).querySelectorAll("li")).toHaveLength(0);
      fixture.destroy();
    });

    it("does not list a Yesterday digest's blockers", async () => {
      const { fixture, element } = await shown(withDigests([
        { covers: ["r0", "r1"], text: "t", done: ["Merged"], blockers: ["Old blocker from Friday"] },
        { ...blocked, blockers: [] },
      ]));
      expect(section(element).textContent).toContain("No blockers recorded");
      expect(section(element).textContent).not.toContain("Old blocker from Friday");
      // The Yesterday line itself still shows its own blockers.
      const first = element.querySelector('[data-testid="daily-yesterday"] .daily-line')!;
      expect(bullets(first, "blockers")).toEqual(["Old blocker from Friday"]);
      fixture.destroy();
    });
  });

  describe("copy", () => {
    const copyAll = async (harness: Awaited<ReturnType<typeof shown>>) => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      await dailyView(harness.fixture).copyDaily();
      return writeText;
    };
    const stored = [
      { covers: ["r0", "r1"], text: "t", done: ["Merged the retry policy"], next: ["Roll out to staging"], blockers: [] as string[] },
      { covers: ["x0", "x1"], text: "t", done: ["Scheduler hook is in"], next: [], blockers: ["API access from the platform team"] },
    ];

    it("copies labelled bullets in plain text, with the derived Blockers and no mark", async () => {
      const harness = await shown(withDigests(stored));
      const writeText = await copyAll(harness);
      expect(writeText).toHaveBeenLastCalledWith([
        "Yesterday (Thu 22 Oct):",
        "- DEP-1232 — done",
        "  Done:",
        "  - Merged the retry policy",
        "  Next:",
        "  - Roll out to staging",
        "- add-work-dashboard — in progress — Review comments edit/delete",
        "- Tried a spike — in progress",
        "Today:",
        "- DEP-1240 — in progress",
        "  Done:",
        "  - Scheduler hook is in",
        "  Blockers:",
        "  - API access from the platform team",
        "- add-work-dashboard",
        "Blockers:",
        "- DEP-1240 — API access from the platform team",
      ].join("\n"));
      harness.fixture.destroy();
    });

    it("copies Markdown with links as - lists", async () => {
      const harness = await shown(withDigests(stored));
      TestBed.inject(AppStore).setDailyFormat("markdown");
      TestBed.inject(AppStore).setDailyLinks(true);
      harness.fixture.detectChanges();
      const writeText = await copyAll(harness);
      const markdown = writeText.mock.lastCall![0] as string;
      expect(markdown).toContain("- [DEP-1232](https://acme.atlassian.net/browse/DEP-1232) — done\n  - Done:\n    - Merged the retry policy\n  - Next:\n    - Roll out to staging");
      expect(markdown).toContain("**Blockers**\n\n- [DEP-1240](https://acme.atlassian.net/browse/DEP-1240) — API access from the platform team");
      expect(markdown).not.toContain("agent digest");
      harness.fixture.destroy();
    });
  });
});
