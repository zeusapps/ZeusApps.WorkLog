import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardCoordinator } from "../dashboard-coordinator";
import { mountJournalShell, openJournal, puts } from "../journal-server.testing";
import { LiveSyncService } from "../state/live-sync";
import { DashboardShell } from "./dashboard-shell";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("shell startup", () => {
  it("starts through the DashboardShell view lifecycle adapter exactly once", async () => {
    const { app, fixture } = mountJournalShell();
    const coordinator = TestBed.inject(DashboardCoordinator);
    const start = vi.spyOn(coordinator, "start").mockResolvedValue();
    vi.spyOn(DashboardShell.prototype, "ngAfterViewInit").mockRestore();
    fixture.detectChanges();
    expect(start).toHaveBeenCalledTimes(1);
    expect(app.store.ready()).toBe(false);
    fixture.destroy();
  });

  it("shows the server's version label in the footer", async () => {
    const { server, fixture } = mountJournalShell();
    server.info = { timezone: "UTC", version: "0.3.9001 dev 50df7b8 (2026-10-28 09:12 UTC)" } as typeof server.info;
    await TestBed.inject(DashboardCoordinator).start();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(".page-footer .version-label")?.textContent).toBe(
      "0.3.9001 dev 50df7b8 (2026-10-28 09:12 UTC)",
    );
    fixture.destroy();
  });

  it("shows no version label when the server sends none", async () => {
    const { app, fixture } = mountJournalShell();
    await TestBed.inject(DashboardCoordinator).start();
    fixture.detectChanges();
    expect(app.store.versionLabel()).toBe("");
    expect(fixture.nativeElement.querySelector(".version-label")).toBeNull();
    fixture.destroy();
  });

  it("accepts an existing protected session after a spent launch token", async () => {
    const { app, server, fixture } = mountJournalShell();
    window.history.replaceState(null, "", "/ongoing#connect=already-used");
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) =>
      String(input) === "/api/bootstrap"
        ? Response.json({ error: "Launch token expired." }, { status: 401 })
        : serve(input, options));

    await TestBed.inject(DashboardCoordinator).start();

    expect(server.calls.filter((call) => call.path === "/api/info")).toHaveLength(1);
    expect(app.store.ready()).toBe(true);
    expect(app.unauthorized()).toBe(false);
    expect(window.location.hash).toBe("");
    fixture.destroy();
  });

  it("shows a retry after startup failure and keeps startup retries single-flight", async () => {
    const { app, fixture } = mountJournalShell();
    const serve = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let catalogCalls = 0;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, options) => {
      if (String(input) === "/api/catalog" && catalogCalls++ === 0)
        return Response.json({ error: "Temporary catalog failure." }, { status: 503 });
      return serve(input, options);
    });

    await Promise.all([TestBed.inject(DashboardCoordinator).start(), TestBed.inject(DashboardCoordinator).start()]);

    expect(catalogCalls).toBe(1);
    expect(app.store.ready()).toBe(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Could not open your workspace");
    expect(fixture.nativeElement.textContent).toContain("Retry");
    await TestBed.inject(DashboardCoordinator).retryStartup();
    expect(app.store.ready()).toBe(true);
    fixture.destroy();
  });

  it("does no REST work for identical vectors and has no periodic catalog poll", async () => {
    const { app, server, fixture } = mountJournalShell();
    const clock = { now: new Date("2026-10-27T10:00:00Z") };
    await openJournal(app.store, server, clock);
    const rendered = app.store.html();
    const current = app.store.document();
    const same = TestBed.inject(LiveSyncService).revisionTracker.desired()!;
    await TestBed.inject(LiveSyncService).receiveRevision(same);
    await TestBed.inject(LiveSyncService).receiveRevision({ ...same, dirty: ["documents", "journal"] });
    expect(server.calls).toEqual([]);
    expect(puts(server)).toHaveLength(0);
    expect(app.store.html()).toBe(rendered);
    expect(app.store.document()).toBe(current);
    expect("timer" in DashboardShell).toBe(false);
    fixture.destroy();
  });
});
