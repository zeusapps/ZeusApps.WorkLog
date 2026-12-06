import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Row, Timeline } from "../models";
import { setNow, seed } from "./app-store.testing";
import { AppStore } from "./app-store";

const page: Timeline = { snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } } as unknown as Timeline;

function setup() {
  TestBed.configureTestingModule({});
  setNow(() => new Date("2026-10-28T12:00:00Z"));
  const store = TestBed.inject(AppStore);
  const report = vi.spyOn(store, "reportError");
  const clearError = vi.spyOn(store, "clearError");
  store.evaluateHistory();
  return { store, report, clearError };
}

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("withHistory", () => {
  it("starts with the default range, evaluates it in the configured zone, and normalizes typed tickets", () => {
    const { store } = setup();
    seed({ timezone: "Europe/Warsaw" });
    expect(store.historyRange()).toEqual({ kind: "relative", days: 30 });
    store.evaluateHistory();
    expect([store.historyFrom(), store.historyTo(), store.historyEvaluatedDate()]).toEqual(["2026-09-29", "2026-10-28", "2026-10-28"]);
    store.setHistoryTicketInput("  DEP-12  ");
    expect(store.historyTicketChanged()).toBe(true);
    expect([store.historyTicketInput(), store.historyTicket()]).toEqual(["DEP-12", "DEP-12"]);
    expect(store.historyTicketChanged()).toBe(false);
  });

  it("retains the accepted range and effective bounds when date drafts are invalid", () => {
    const { store } = setup();
    store.restoreHistory({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-10" } }, "UTC");
    const before = [store.historyRange(), store.historyFrom(), store.historyTo()];
    store.setHistoryFromInput("2026-10-20");
    store.setHistoryToInput("2026-10-10");
    expect(store.acceptHistoryDates()).toBe(false);
    expect(store.historyRangeError()).toContain("From must not be after Through");
    expect([store.historyRange(), store.historyFrom(), store.historyTo()]).toEqual(before);
  });

  it("keeps focused-day state transient while preserving the remembered custom range", () => {
    const { store } = setup();
    store.restoreHistory({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-10" } }, "UTC");
    store.focusHistoryDay("2026-10-05");
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-10-05", "2026-10-05"]);
    expect(store.historyPreference()).toEqual({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-10" }, groupBy: "ticket", scale: "day" });
    store.clearHistoryDayFocus();
    expect([store.historyFrom(), store.historyTo()]).toEqual(["2026-10-01", "2026-10-10"]);
  });

  it("projects timeline width, ticks, activity positions and clipped row spans from History state", async () => {
    const { store } = setup();
    await store.restoreHistory({ range: { kind: "custom", from: "2026-10-01", to: "2026-10-30" } }, "UTC");
    expect(store.historyRangeDays()).toBe(30);
    expect(store.historyTimelineWidth()).toBe(840);
    expect(store.historyTicks()).toHaveLength(30);
    expect(store.historyTicks()[0]).toEqual({ date: "2026-10-01", left: 0, label: "1 Oct" });
    expect(store.historyPosition("2026-09-20")).toBe(0);
    expect(store.historyPosition("2026-11-01")).toBe(100);
    const row = { firstAt: "2026-09-28T10:00:00Z", lastAt: "2026-10-02T10:00:00Z" } as Row;
    expect(store.historySpanLeft(row)).toBe(0);
    expect(store.historySpanWidth(row)).toBeCloseTo(5, 3);
    store.setHistoryScale("week");
    expect(store.historyTimelineWidth()).toBe(640);
    expect(store.historyTicks().map((tick) => tick.date)).toEqual(["2026-10-01", "2026-10-08", "2026-10-15", "2026-10-22", "2026-10-29"]);
  });

  it("restores explicit timezone preferences after the server probe and omits an unchosen zone", async () => {
    const { store } = setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(page));
    await store.restoreHistory({ range: { kind: "relative", days: 7 } }, "UTC");
    expect(store.historyPreference()).not.toHaveProperty("timezone");
    await store.restoreHistory({ timezone: "Europe/Warsaw", ticket: " DEP-12 ", scale: "week" }, "UTC");
    expect(store.timezone()).toBe("Europe/Warsaw");
    expect(store.historyPreference()).toMatchObject({ timezone: "Europe/Warsaw", ticket: "DEP-12", scale: "week" });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("does not publish saved History state when timezone validation completes after session disposal", async () => {
    const { store } = setup();
    store.setTimezone("UTC");
    store.evaluateHistory();
    const before = [store.timezone(), store.historyRememberedTimezone(), store.historyTimezoneInput(), store.historyTicket(), store.historyGroupBy(), store.historyScale(), store.historyRange(), store.historyFrom(), store.historyTo(), store.historyEvaluatedDate()];
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    const fetch = vi.spyOn(globalThis, "fetch").mockReturnValue(pending);
    const restore = store.restoreHistory({ timezone: "Europe/Warsaw", ticket: "DEP-12", groupBy: "repository", scale: "week", range: { kind: "relative", days: 7 } }, "UTC");
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    store.disposeSession();
    finish(Response.json(page));
    await restore;
    expect([store.timezone(), store.historyRememberedTimezone(), store.historyTimezoneInput(), store.historyTicket(), store.historyGroupBy(), store.historyScale(), store.historyRange(), store.historyFrom(), store.historyTo(), store.historyEvaluatedDate()]).toEqual(before);
  });

  it("preserves configured-timezone fallback when the server rejects a saved timezone", async () => {
    const { store } = setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: "Unknown reporting timezone." }, { status: 400 }));
    await store.restoreHistory({ timezone: "Mars/Olympus", ticket: " DEP-12 ", scale: "week" }, "UTC");
    expect(store.timezone()).toBe("UTC");
    expect(store.historyRememberedTimezone()).toBeNull();
    expect(store.historyTimezoneInput()).toBe("UTC");
    expect(store.historyTicket()).toBe("DEP-12");
    expect(store.historyScale()).toBe("week");
  });

  it("clears the single host error on each History load and keeps the old result when a retry fails", async () => {
    const { store, report, clearError } = setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json(page)).mockResolvedValueOnce(Response.json({ error: "Journal unavailable." }, { status: 503 }));
    expect(await store.loadHistory()).toBe(true);
    const previous = store.historyTimeline();
    expect(await store.loadHistory()).toBe(false);
    expect(clearError).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledTimes(1);
    expect(store.historyTimeline()).toBe(previous);
  });
});
