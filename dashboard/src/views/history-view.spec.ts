import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkCatalog } from "../fixtures.testing";
import { mount } from "../mount.testing";
import { AppStore } from "../state/app-store";
import { seed, setNow } from "../state/app-store.testing";
import { HistoryView } from "./history-view";

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("History ticket filter", () => {
  function setup(url: string) {
    const mounted = mount(HistoryView, { url, state: { catalog: linkCatalog() }, ready: true });
    setNow(() => new Date("2026-10-28T12:00:00Z"));
    return mounted;
  }

  it("sends the trimmed filter only when set, shows an indicator, and clears it", async () => {
    const { fixture, element } = setup("/history");
    seed({ view: "history" });
    const store = TestBed.inject(AppStore);
    store.setHistoryFromInput("2026-10-01");
    store.setHistoryToInput("2026-10-28");
    expect(store.acceptHistoryDates()).toBe(true);
    const bodies: Record<string, unknown>[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, options) => {
      bodies.push(JSON.parse(options!.body as string));
      return Response.json({ snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } });
    });
    await store.loadHistory();
    expect("ticket" in bodies[0]).toBe(false);
    store.setHistoryTicketInput("  jira:company.atlassian.net:DEP-12 ");
    expect(store.historyTicketChanged()).toBe(true);
    await store.loadHistory();
    expect(bodies[1]["ticket"]).toBe("jira:company.atlassian.net:DEP-12");
    fixture.detectChanges();
    expect(element.querySelector(".ticket-filter-active")?.textContent).toContain("jira:company.atlassian.net:DEP-12");
    expect(store.historyQuery()?.ticket).toBe("jira:company.atlassian.net:DEP-12");
    store.clearHistoryTicket();
    await store.loadHistory();
    expect("ticket" in bodies[2]).toBe(false);
    expect(store.historyTicketInput()).toBe("");
    fixture.detectChanges();
    expect(element.querySelector(".ticket-filter-active")).toBeNull();
    fixture.destroy();
  });
});
