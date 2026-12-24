import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { primeLiveRevision, sendRevision } from "../app-live-test-helpers";
import { catalog } from "../live-fixtures.testing";
import { routerStub } from "../mount.testing";
import { AppStore } from "../state/app-store";
import { seed, setNow } from "../state/app-store.testing";
import { LiveSyncService, reconnectingGraceMs } from "../state/live-sync";
import { DashboardShell } from "./dashboard-shell";
import { holdFirst, mountJournalShell, stubLive } from "../journal-server.testing";
import { By } from "@angular/platform-browser";
import { ReaderOverlay } from "./reader-overlay";

function setup() {
  vi.spyOn(DashboardShell.prototype, "ngAfterViewInit").mockImplementation(() => {});
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  TestBed.configureTestingModule({ imports: [DashboardShell], providers: [{ provide: Router, useValue: routerStub("/ongoing") }] });
  const fixture = TestBed.createComponent(DashboardShell);
  seed({ catalog: catalog });
  TestBed.inject(AppStore).setReady(true);
  return { app: fixture.componentInstance, fixture };
}
const el = (fixture: { nativeElement: HTMLElement }, selector: string) =>
  fixture.nativeElement.querySelector(selector) as HTMLElement | null;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("connecting and hidden-tab states (DEV-044, DEV-045)", () => {
  it("starts in a neutral connecting state with no bar, even after the grace period", async () => {
    vi.useFakeTimers();
    const { fixture } = setup();
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("connecting");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs * 3);
    fixture.detectChanges();
    expect(el(fixture, ".live-status")).toBeNull();
    const indicator = el(fixture, ".live-indicator")!;
    expect(indicator.dataset["state"]).toBe("connecting");
    expect(indicator.getAttribute("title")).toContain("Connecting");
    expect(el(fixture, "[data-testid=live-announcer]")!.textContent!.trim()).toBe("");
    fixture.destroy();
  });
});

describe("presented status details", () => {
  it("shows Reconnecting on the header only after the grace period", async () => {
    vi.useFakeTimers();
    const { fixture } = setup();
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    TestBed.inject(LiveSyncService).setLiveStatus("reconnecting");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs + 50);
    fixture.detectChanges();
    expect(el(fixture, ".live-indicator")!.dataset["state"]).toBe("reconnecting");
    expect(el(fixture, ".live-indicator")!.getAttribute("title")).toMatch(/^Reconnecting/);
    fixture.destroy();
  });
});

describe("live status presentation", () => {
  it("shows no page-level bar while Live and exposes the state on the header indicator", () => {
    const { fixture } = setup();
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    TestBed.inject(LiveSyncService).lastSuccessfulRefresh.set("2026-10-27T10:00:00.000Z");
    fixture.detectChanges();
    expect(el(fixture, ".live-status")).toBeNull();
    const indicator = el(fixture, ".live-indicator")!;
    expect(indicator.dataset["state"]).toBe("live");
    expect(indicator.getAttribute("title")).toContain("Live");
    expect(indicator.getAttribute("title")).toContain("Last successful refresh");
    expect(indicator.getAttribute("aria-label")).toContain("Live");
    expect(indicator.getAttribute("aria-label")).toContain("Last successful refresh");
    expect(indicator.tabIndex).toBe(0);
    fixture.destroy();
  });

  it("does not show a Reconnecting bar for a reconciliation shorter than the grace period", async () => {
    vi.useFakeTimers();
    const { fixture } = setup();
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    TestBed.inject(LiveSyncService).setLiveStatus("reconnecting");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs - 100);
    fixture.detectChanges();
    expect(el(fixture, ".live-status")).toBeNull();
    // The header holds Live too: Reconnecting shows only after the grace period (ANALYSIS-801).
    expect(el(fixture, ".live-indicator")!.dataset["state"]).toBe("live");
    expect(el(fixture, ".live-indicator")!.getAttribute("title")).toMatch(/^Live/);
    expect(el(fixture, ".live-indicator")!.getAttribute("aria-label")).toContain("Live");
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs * 2);
    fixture.detectChanges();
    expect(el(fixture, ".live-status")).toBeNull();
    expect(el(fixture, ".live-indicator")!.dataset["state"]).toBe("live");
    expect(el(fixture, "[data-testid=live-announcer]")!.textContent!.trim()).toBe("");
    fixture.destroy();
  });

  it("shows the Reconnecting bar once the grace period has passed and removes it when Live returns", async () => {
    vi.useFakeTimers();
    const { fixture } = setup();
    TestBed.inject(LiveSyncService).setLiveStatus("reconnecting");
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(reconnectingGraceMs + 50);
    fixture.detectChanges();
    const bar = el(fixture, ".live-status")!;
    expect(bar.dataset["state"]).toBe("reconnecting");
    expect(bar.textContent).toContain("Reconnecting");
    expect(bar.querySelector("button")).toBeNull();
    expect(el(fixture, "[data-testid=live-announcer]")!.textContent).toContain("Reconnecting");
    TestBed.inject(LiveSyncService).setLiveStatus("live");
    fixture.detectChanges();
    expect(el(fixture, ".live-status")).toBeNull();
    expect(el(fixture, "[data-testid=live-announcer]")!.textContent).toContain("Live");
    fixture.destroy();
  });

  it("shows the paused bar with Retry immediately and announces it politely", () => {
    const { fixture } = setup();
    TestBed.inject(LiveSyncService).setLiveStatus("paused");
    TestBed.inject(LiveSyncService).lastSuccessfulRefresh.set("2026-10-27T10:00:00.000Z");
    fixture.detectChanges();
    const bar = el(fixture, ".live-status")!;
    expect(bar.dataset["state"]).toBe("paused");
    expect(bar.textContent).toContain("Updates paused");
    expect(bar.textContent).toContain("Last successful refresh");
    expect(bar.querySelector("button")?.textContent).toContain("Retry updates");
    const announcer = el(fixture, "[data-testid=live-announcer]")!;
    expect(announcer.getAttribute("role")).toBe("status");
    expect(announcer.getAttribute("aria-live")).toBe("polite");
    expect(announcer.textContent).toContain("Updates paused");
    expect(el(fixture, ".live-indicator")!.dataset["state"]).toBe("paused");
    fixture.destroy();
  });
});

describe("keyboard focus during Retry updates (ANALYSIS-705)", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });
  function paused() {
    const { app, fixture } = setup();
    document.body.appendChild(fixture.nativeElement);
    TestBed.inject(LiveSyncService).liveConnection = { retry: () => new Promise<boolean>(() => {}), stop: async () => {}, markPaused: () => {} } as never;
    TestBed.inject(LiveSyncService).setLiveStatus("paused");
    fixture.detectChanges();
    return { app, fixture };
  }
  const retryButton = (fixture: { nativeElement: HTMLElement }, scope: string) =>
    fixture.nativeElement.querySelector(`${scope} button`) as HTMLButtonElement;

  it("moves focus to a focusable page element when the page Retry is activated while focused", () => {
    const { app, fixture } = paused();
    const button = retryButton(fixture, ".live-status");
    button.focus();
    expect(document.activeElement).toBe(button);
    button.click();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector("[data-testid=live-indicator]"));
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector("[data-testid=live-indicator]"));
    expect(app.liveRetrying()).toBe(true);
    fixture.destroy();
  });

  it("leaves focus in a draft when Retry is triggered by pointer (page)", () => {
    const { fixture } = paused();
    const draft = document.createElement("textarea");
    fixture.nativeElement.appendChild(draft);
    draft.focus();
    retryButton(fixture, ".live-status").click();
    expect(document.activeElement).toBe(draft);
    fixture.detectChanges();
    expect(document.activeElement).toBe(draft);
    fixture.destroy();
  });
});

describe("connection status inside the open reader", () => {
  async function openReader() {
    const ctx = mountJournalShell();
    ctx.app.store.setReady(true);
    await ctx.app.store.loadDocument({ sourceId: "s", change: "demo", path: "design.md" });
    ctx.fixture.detectChanges();
    return ctx;
  }
  const readerStrip = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement.querySelector(".reader-live") as HTMLElement;

  for (const [state, label] of [["live", "Live"], ["reconnecting", "Reconnecting"], ["paused", "Updates paused"]] as const) {
      it(`shows ${state} truthfully, with one live region and a state-bound dot`, async () => {
        const { fixture } = await openReader();
        TestBed.inject(LiveSyncService).setLiveStatus(state);
        TestBed.inject(LiveSyncService).lastSuccessfulRefresh.set("2026-10-27T10:00:00.000Z");
        fixture.detectChanges();
        // Reconnecting is presented only after the grace period; paused and Live are immediate.
        if (state === "reconnecting") {
          TestBed.inject(LiveSyncService)["reconnectingLong"].set(true);
          fixture.detectChanges();
        }
        const el = readerStrip(fixture);
        expect(el.dataset["state"]).toBe(state);
        expect(el.textContent).toContain(label);
        expect(el.textContent).toContain("Last successful refresh");
        expect(!!el.querySelector("button")).toBe(state === "paused");
        const dot = fixture.nativeElement.querySelector(".reader-meta .live-dot") as HTMLElement;
        expect(dot.dataset["state"]).toBe(state);
        const announcer = fixture.nativeElement.querySelector("[data-testid=live-announcer]") as HTMLElement;
        expect(announcer.getAttribute("role")).toBeNull();
        expect(fixture.nativeElement.querySelector(".live-indicator").dataset["state"]).toBe(state);
        expect(fixture.nativeElement.querySelectorAll("[role=status][data-state]").length).toBe(1);
        fixture.destroy();
      });
    }

  it("restores the header status live region when the reader closes", async () => {
      const { fixture } = await openReader();
      (fixture.debugElement.query(By.directive(ReaderOverlay)).componentInstance as ReaderOverlay).closeDocument();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector(".reader-live")).toBeNull();
      expect((fixture.nativeElement.querySelector("[data-testid=live-announcer]") as HTMLElement).getAttribute("role")).toBe("status");
      fixture.destroy();
    });
});

describe("a scope change during live updates", () => {
  it("ends Live with no new revision when a scope change reloads the reviews during a live reconcile", async () => {
    const { app } = mountJournalShell();
    app.store.setReady(true);
    primeLiveRevision();
    stubLive();
    const held = holdFirst("/api/reviews");

    const refresh = sendRevision( { documents: 2, dirty: ["documents"] });
    await vi.waitFor(() => expect(held.requests()).toBe(1));
    app.selectAll();
    await vi.waitFor(() => expect(held.requests()).toBe(2));
    held.release(Response.json({ items: [], unavailable: [] }));
    await refresh;

    expect(TestBed.inject(LiveSyncService).revisionTracker.pending()).toEqual([]);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(held.requests()).toBe(2);
    });

  it("still fails the reconcile when the newer call genuinely fails", async () => {
    const { app } = mountJournalShell();
    app.store.setReady(true);
    primeLiveRevision();
    stubLive();
    const held = holdFirst("/api/reviews", () => Response.json({ error: "Reviews are unavailable." }, { status: 500 }));

    const refresh = sendRevision( { documents: 2, dirty: ["documents"] });
    await vi.waitFor(() => expect(held.requests()).toBe(1));
    app.selectAll();
    await vi.waitFor(() => expect(held.requests()).toBe(2));
    held.release(Response.json({ items: [], unavailable: [] }));
    await refresh;

    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("paused");
    expect(TestBed.inject(LiveSyncService).revisionTracker.pending().length).toBeGreaterThan(0);
    });
});

describe("resume through the shell's browser adapter", () => {
  it("reevaluates a long-hidden Ongoing view before one authoritative resume while preserving its route and draft", async () => {
    const { app, server, fixture, hidden } = mountJournalShell();
    const store = app.store;
    store.setReady(true);
    seed({ view: "ongoing" });
    await store.loadDocument({ sourceId: "s", change: "demo", path: "design.md", variant: "v" });
    seed({ comment: "Keep this draft" });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T23:00:00.000Z"));
    setNow(() => new Date());
    store.setTimezone("Europe/Warsaw");
    seed({ activity: [{
      repository: "r",
      change: "demo",
      firstAt: "2026-03-15T10:00:00.000Z",
      lastAt: "2026-03-15T10:00:00.000Z",
      lastStatus: "in_progress",
    }] });
    seed({ unlinked: [{
      id: "stale-entry",
      repository: "r",
      change: null,
      status: "in_progress",
      summary: "Old task",
      occurredAt: "2026-03-22T00:00:00.000Z",
      agent: null,
      branch: null,
      tickets: [],
    }], ongoingScope: "[]" });
    seed({ activityScope: "[]" });
    seed({ activityKey: "1|[]" });
    store.evaluateHistory();
    const changeCard = store.fullBoard().in_progress.find((card) => card.kind === "change")!;
    expect(store.quiet(changeCard)).toBe(false);
    expect(store.fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(true);
    primeLiveRevision();

    const realFetch = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, options) => {
      if (String(input) !== "/api/ongoing/unlinked") return realFetch(input, options);
      server.calls.push({ path: "/api/ongoing/unlinked", method: options?.method ?? "GET", body: options?.body ? JSON.parse(options.body as string) : undefined });
      return Promise.resolve(Response.json({ entries: store.unlinked(), truncated: false }));
    });
    const liveStatesWereReconciled = [] as boolean[];
    const live = {
      resume: vi.fn(async () => TestBed.inject(LiveSyncService).applyRevisionSnapshot({
        instance: "fixture-instance",
        catalog: 1,
        documents: 2,
        journal: 1,
        digests: 1,
        reads: 1,
        dirty: ["documents"],
      }, true)),
      markReconciled: vi.fn(() => {
        liveStatesWereReconciled.push(
          TestBed.inject(LiveSyncService).lastSuccessfulRefresh() !== null
          && TestBed.inject(AppStore).historyEvaluatedDate() === "2026-04-06"
          && store.quiet(store.fullBoard().in_progress.find((card) => card.kind === "change")!)
          && !store.fullBoard().in_progress.some((card) => card.kind === "adhoc"),
        );
        TestBed.inject(LiveSyncService).setLiveStatus("live");
      }),
      markPaused: vi.fn(() => TestBed.inject(LiveSyncService).setLiveStatus("paused")),
      markReconciling: vi.fn(() => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting")),
      stop: async () => {},
    };
    TestBed.inject(LiveSyncService).liveConnection = live as any;
    server.calls.length = 0;
    TestBed.inject(AppStore).startTimeRefresh();
    hidden.mockReturnValue(true);
    await app.coordinator.visibilityChanged();
    expect(live.resume).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    vi.setSystemTime(new Date("2026-04-06T12:00:00.000Z"));
    hidden.mockReturnValue(false);
    await app.coordinator.visibilityChanged();

    expect(live.resume).toHaveBeenCalledTimes(1);
    expect(liveStatesWereReconciled.length).toBeGreaterThan(0);
    expect(liveStatesWereReconciled.every(Boolean)).toBe(true);
    expect(TestBed.inject(LiveSyncService).liveStatus()).toBe("live");
    expect(TestBed.inject(LiveSyncService).lastSuccessfulRefresh()).toBe(new Date().toISOString());
    expect(app.view()).toBe("ongoing");
    expect(store.document()?.path).toBe("design.md");
    expect(store.comment()).toBe("Keep this draft");
    expect(store.quiet(store.fullBoard().in_progress.find((card) => card.kind === "change")!)).toBe(true);
    expect(store.fullBoard().in_progress.some((card) => card.kind === "adhoc")).toBe(false);
    expect(server.count("/api/catalog")).toBe(1);
    expect(server.count("/api/state", "PUT")).toBe(0);
    expect(server.calls.some((call) => call.path.includes("observations"))).toBe(false);
    expect(store.observations()).toEqual([]);
    fixture.destroy();
    expect(TestBed.inject(AppStore).timeRefreshRunning()).toBe(false);
  });
});
