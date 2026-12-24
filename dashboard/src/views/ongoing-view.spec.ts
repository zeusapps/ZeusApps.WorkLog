import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkCatalog, linkRow as row, linkedTicket as linked, unlinkedTicket as unlinked } from "../fixtures.testing";
import { mount, attachCoordinator } from "../mount.testing";
import { seed, setNow } from "../state/app-store.testing";
import type { Change } from "../models";
import { OngoingView } from "./ongoing-view";
import { activity, boardChanges, card, cardTitles, change, column, daysAgo, dragEvent, entry, keyOf, repo, seedBoard, row as boardRow } from "../board-fixtures.testing";
import { AppStore } from "../state/app-store";
import { baselineKey } from "../reviews";
import { archived, change as reviewChange, item, other, seedReviews } from "../reviews-server.testing";
import { primeLiveRevision, sendRevision } from "../app-live-test-helpers";

function setup() {
  const mounted = mount(OngoingView, { state: { catalog: linkCatalog() }, ready: true });
  setNow(() => new Date("2026-10-28T12:00:00Z"));
  return mounted;
}
afterEach(() => {
  Reflect.deleteProperty(navigator, "clipboard");
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("ticket and repository links", () => {
  it("renders a link for a linkable ticket and no anchor for an unlinkable one, with a copy action for both", () => {
    const { fixture, element } = setup();
    seed({ ongoing: [row("a", [linked, unlinked])] });
    fixture.detectChanges();
    const refs = Array.from(element.querySelectorAll(".board .ticket-ref"));
    expect(refs).toHaveLength(2);
    expect(refs[0].querySelector("a")?.getAttribute("href")).toBe("https://company.atlassian.net/browse/DEP-12");
    expect(refs[1].querySelector("a")).toBeNull();
    expect(refs[1].querySelector(".ticket-id")?.textContent).toBe("UNK-7");
    expect(element.querySelectorAll(".board .ticket-copy")).toHaveLength(2);
    fixture.destroy();
  });

  it("opens a ticket link only through the explicit external navigation handler", () => {
    const { fixture, element } = setup();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    seed({ ongoing: [row("a", [linked])] });
    fixture.detectChanges();
    expect(open).not.toHaveBeenCalled();
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    element.querySelector<HTMLAnchorElement>(".ticket-link")!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(open).toHaveBeenCalledExactlyOnceWith("https://company.atlassian.net/browse/DEP-12", "_blank", "noopener,noreferrer");
    fixture.destroy();
  });

  it("copies a ticket ID and falls back to a manual copy field when the clipboard is unavailable", async () => {
    const { store, fixture, element } = setup();
    seed({ ongoing: [row("a", [linked, unlinked])] });
    fixture.detectChanges();
    const copy = element.querySelectorAll<HTMLButtonElement>(".board .ticket-copy");
    const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true });
    copy[0].click();
    await fixture.whenStable();
    expect(write).toHaveBeenCalledWith("DEP-12");
    expect(store.copyToast()).toBe("Ticket ID copied.");
    expect(store.manualCopy()).toBeNull();
    copy[1].click();
    await fixture.whenStable();
    expect(store.manualCopy()).toEqual({ title: "Copy this ticket ID", text: "UNK-7", multiline: false });
    fixture.destroy();
  });
});

describe("quiet active changes", () => {
  const chips = (element: HTMLElement) =>
    Object.fromEntries(Array.from(element.querySelectorAll(".change-card")).map((card) => [card.querySelector(".change-title")!.textContent!.trim(), Array.from(card.querySelectorAll(".quiet-chip")).map((c) => c.textContent!.trim())]));

  it("claims nothing until the activity of the current selection is loaded", () => {
    const { fixture, element } = setup();
    fixture.detectChanges();
    expect(Object.values(chips(element)).flat()).toEqual([]);
    seed({ activityScope: JSON.stringify(["other"]) });
    seed({ selectedRepos: ["github.com/acme/api"] });
    fixture.detectChanges();
    expect(Object.values(chips(element)).flat()).toEqual([]);
    fixture.destroy();
  });
});

describe("board rendering", () => {
  function setup(changes: Change[] = boardChanges()) {
    const mounted = mount(OngoingView);
    const { calls } = seedBoard(changes);
    return { ...mounted, view: mounted.component, calls };
  }

  it("shows both facts when task progress and recorded status disagree", () => {
    const { fixture, element } = setup([change("mixed", 3, 9)]);
    seed({ activity: [activity("mixed", 1, "done")] });
    fixture.detectChanges();
    const card = element.querySelector('[data-card-key="change:github.com/acme/api/mixed"]')!;
    expect(card.closest(".board-column")!.getAttribute("data-stage")).toBe("done");
    expect(card.textContent).toContain("3 / 9");
    expect(card.textContent).toContain("Recorded done");
    fixture.destroy();
  });

  it("shows ticket, follow-up, and ad-hoc cards with their labels and dates", () => {
    const { fixture, element } = setup([change("shipped", 3, 3, { archived: true, archivedOn: "2026-10-01" })]);
    seed({ ongoing: [boardRow("DEP-12", { lastAt: daysAgo(2) }), boardRow("follow", { changes: ["shipped"], lastAt: daysAgo(1), title: "DEP-30" })], unlinked: [entry("a", 6, { status: "done", summary: "Cleaned up flaky tests", extractedTicketId: "DEP-99" })] });
    fixture.detectChanges();
    const tickets = Array.from(element.querySelectorAll('[data-kind="ticket"]')) as HTMLElement[];
    expect(tickets.map((t) => t.querySelector(".badge")!.textContent!.trim())).toEqual(["Follow-up to Shipped", "Ticket · no OpenSpec change"]);
    expect(tickets[0].querySelector("[data-testid=card-date]")!.textContent).toContain("27 Oct 2026");
    expect(tickets[0].querySelector(".ticket-ref")).not.toBeNull();
    const adhoc = element.querySelector('[data-kind="adhoc"]')!;
    expect(column(element, "done").contains(adhoc)).toBe(true);
    expect(adhoc.querySelector(".change-title")!.textContent).toContain("Cleaned up flaky tests");
    expect(adhoc.textContent).toContain("DEP-99");
    expect(adhoc.querySelector(".adhoc-details")).toBeNull();
    fixture.destroy();
  });

  it("expands an ad-hoc card in place and opens the drill-down for a ticket card", () => {
    const { store, fixture, element } = setup([]);
    seed({ ongoing: [boardRow("DEP-12")], unlinked: [entry("a", 1, { summary: "A longer summary of the work", agent: "codex", branch: "feature/x" })] });
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[data-kind="adhoc"] .change-title')!.click();
    fixture.detectChanges();
    const details = element.querySelector('[data-kind="adhoc"] .adhoc-details')!;
    expect(details.textContent).toContain("A longer summary of the work");
    expect(details.textContent).toContain("codex");
    expect(details.textContent).toContain("feature/x");
    const open = vi.spyOn(store, "openDetail").mockResolvedValue(undefined);
    element.querySelector<HTMLButtonElement>('[data-kind="ticket"] .change-title')!.click();
    expect(open).toHaveBeenCalledWith(store.ongoing()[0], undefined, true);
    fixture.destroy();
  });

  it("shows the quiet indication only on In-progress change cards, and the no-activity note on Proposed ones", () => {
    const { fixture, element } = setup([change("quiet", 0, 9), change("recent", 0, 9), change("finished", 9, 9), change("idea", 0, 9)]);
    seed({ activity: [activity("quiet", 15), activity("recent", 13), activity("finished", 20)] });
    fixture.detectChanges();
    const chips = (name: string) => Array.from(element.querySelector(`[data-card-key="change:github.com/acme/api/${name}"]`)!.querySelectorAll(".quiet-chip")).map((c) => c.textContent!.trim());
    expect(chips("quiet")).toHaveLength(1);
    expect(chips("quiet")[0]).toContain("No activity recorded in the last 14 days");
    expect(chips("quiet")[0]).toContain("13 Oct 2026");
    expect(chips("recent")).toEqual([]);
    expect(chips("finished")).toEqual([]);
    expect(chips("idea")).toEqual(["No recorded activity"]);
    fixture.destroy();
  });

  it("notes truncated unlinked work and hides the note otherwise", () => {
    const { fixture, element } = setup();
    fixture.detectChanges();
    expect(element.querySelector("[data-testid=board-truncated]")).toBeNull();
    seed({ unlinkedTruncated: true });
    fixture.detectChanges();
    expect(element.querySelector("[data-testid=board-truncated]")!.textContent).toContain("History");
    fixture.destroy();
  });

  it("shows the board's empty state without cards and a short line in an empty column", () => {
    const empty = setup([]);
    empty.fixture.detectChanges();
    expect(empty.element.querySelector(".board")).toBeNull();
    expect(empty.element.querySelector(".empty-state h2")!.textContent).toContain("A little space for your next idea");
    empty.fixture.destroy();
    TestBed.resetTestingModule();
    const { fixture, element } = setup([change("proposal", 0, 9)]);
    fixture.detectChanges();
    expect(column(element, "done").querySelector(".board-column-empty")!.textContent).toContain("Nothing done yet");
    fixture.destroy();
  });

  it("filters every column, shows that the filter is active, and clears it", () => {
    const { fixture, element, view } = setup();
    const remembered: string[][] = [];
    view.rememberBoard.subscribe((order) => remembered.push(order));
    seed({ ongoing: [boardRow("DEP-12"), boardRow("REC-5", { tickets: [{ provider: "jira", scope: "company", id: "REC-5" }] })] });
    fixture.detectChanges();
    expect(element.querySelector(".board-filter-active")).toBeNull();
    const input = element.querySelector<HTMLInputElement>(".board-filter-input")!;
    input.value = "dep-12";
    input.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(cardTitles(element, "in_progress")).toEqual(["DEP-12"]);
    expect(cardTitles(element, "proposed")).toEqual([]);
    expect(column(element, "proposed").textContent).toContain("No matching cards");
    expect(element.querySelector(".board-filter-active")!.textContent).toContain("1 of 6 cards");
    element.querySelector<HTMLButtonElement>(".board-filter-active button")!.click();
    fixture.detectChanges();
    expect(element.querySelector(".board-filter-active")).toBeNull();
    expect(remembered).toEqual([]);
    fixture.destroy();
  });

  it("shows no change cards until the activity of the selection is loaded", () => {
    const { fixture, element } = setup();
    seed({ activityScope: JSON.stringify(["other"]) });
    seed({ selectedRepos: [repo] });
    seed({ ongoing: [boardRow("DEP-12")] });
    fixture.detectChanges();
    expect(element.querySelectorAll(".change-card")).toHaveLength(0);
    expect(element.querySelectorAll('[data-kind="ticket"]')).toHaveLength(1);
    fixture.destroy();
  });
});

describe("reordering", () => {
  function setup(changes: Change[] = boardChanges()) {
    const mounted = mount(OngoingView);
    const { calls } = seedBoard(changes);
    return { ...mounted, view: mounted.component, calls };
  }

  it("keeps focus on the moved card's action and announces the new position", async () => {
    vi.useFakeTimers();
    const { store, fixture, element } = setup();
    fixture.detectChanges();
    const button = () => element.querySelector<HTMLButtonElement>(`[data-card-key="${keyOf("second")}"] [data-move="up"]`)!;
    button().focus();
    button().click();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(10);
    expect((document.activeElement as HTMLElement).closest("[data-card-key]")?.getAttribute("data-card-key")).toBe(keyOf("second"));
    expect((document.activeElement as HTMLElement).getAttribute("data-move")).toBe("up");
    expect(store.boardAnnouncement()).toBe("Second moved to position 1 of 2 in In progress.");
    fixture.detectChanges();
    expect(element.querySelector("[data-testid=board-announcement]")!.textContent).toContain("Second moved to position 1 of 2");
    button().click();
    expect(store.boardAnnouncement()).toBe("Second is already first in In progress.");
    fixture.destroy();
  });

  it("moves past cards hidden by the filter and ranks every card of the column", () => {
    const { store, view, fixture } = setup([change("one-a", 0, 9), change("two-b", 0, 9), change("three-a", 0, 9)]);
    seed({ activity: [activity("one-a", 1), activity("two-b", 2), activity("three-a", 3)] });
    TestBed.inject(AppStore).setBoardFilter("-a");
    view.moveCard(card(store, keyOf("three-a")), "up");
    expect(store.boardOrder()).toEqual([keyOf("three-a"), keyOf("one-a"), keyOf("two-b")]);
    fixture.destroy();
  });

  it("does not steal focus when navigation happens before the keyboard focus restore", async () => {
    vi.useFakeTimers();
    const { store, fixture, element } = setup();
    fixture.detectChanges();
    const button = element.querySelector<HTMLButtonElement>(`[data-card-key="${keyOf("second")}"] [data-move="up"]`)!;
    button.focus();
    button.click();
    const outside = document.createElement("button");
    document.body.append(outside);
    store.navigated("archive");
    fixture.detectChanges();
    outside.focus();
    await vi.advanceTimersByTimeAsync(10);
    expect(document.activeElement).toBe(outside);
    outside.remove();
    fixture.destroy();
  });

  it("drops queued focus restoration when the Ongoing view is destroyed", async () => {
    vi.useFakeTimers();
    const { store, fixture } = setup();
    const doomed = TestBed.createComponent(OngoingView);
    const card = store.fullBoard().in_progress.find((item) => item.kind === "change")!;
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    doomed.componentInstance.moveCard(card, "up");
    doomed.destroy();
    await vi.advanceTimersByTimeAsync(10);
    expect(document.activeElement).toBe(outside);
    outside.remove();
    fixture.destroy();
  });

  it("rejects a drop from another column and accepts one inside the column", () => {
    const { store, view, fixture } = setup();
    const done = card(store, keyOf("finished"));
    const second = card(store, keyOf("second"));
    const busy = card(store, keyOf("busy"));
    view.dragStart(done, dragEvent());
    const over = dragEvent();
    view.dragOver(busy, over);
    expect(over.preventDefault).not.toHaveBeenCalled();
    expect(store.dropMark()).toBeNull();
    const rejected = dragEvent();
    expect(view.dropOn(busy, rejected)).toBe(false);
    expect(rejected.preventDefault).not.toHaveBeenCalled();
    expect(store.boardOrder()).toEqual([]);
    expect(store.dragged()).toBeNull();

    view.dragStart(second, dragEvent());
    const inside = dragEvent(10);
    view.dragOver(busy, inside);
    expect(inside.preventDefault).toHaveBeenCalled();
    expect(store.dropMark()).toEqual({ key: keyOf("busy"), after: false });
    expect(view.dropOn(busy, dragEvent())).toBe(true);
    expect(store.boardOrder()).toEqual([keyOf("second"), keyOf("busy")]);
    expect(store.dropMark()).toBeNull();
    fixture.destroy();
  });

  it("drops after a card when the pointer is in its lower half and ignores a drop onto itself", () => {
    const { store, view, fixture } = setup();
    const second = card(store, keyOf("second"));
    const busy = card(store, keyOf("busy"));
    view.dragStart(busy, dragEvent());
    view.dragOver(second, dragEvent(90));
    expect(view.dropOn(second, dragEvent())).toBe(true);
    expect(store.boardOrder()).toEqual([keyOf("second"), keyOf("busy")]);
    view.dragStart(busy, dragEvent());
    view.dragOver(busy, dragEvent());
    expect(view.dropOn(busy, dragEvent())).toBe(false);
    fixture.destroy();
  });

  it("drops ranks of archived changes and expired cards on the next save", () => {
    const { store, view, fixture } = setup();
    seed({ boardOrder: [keyOf("gone"), "adhoc:old", keyOf("busy")] });
    view.moveCard(card(store, keyOf("second")), "down");
    expect(store.boardOrder()).toEqual([keyOf("busy"), keyOf("second")]);
    fixture.destroy();
  });
});

/** The Ongoing view over the reviews server; `ongoing()` renders what was loaded since and returns the view. */
function reviewsView() {
  const mounted = mount(OngoingView);
  const seeded = seedReviews();
  const ongoing = () => {
    mounted.fixture.detectChanges();
    return mounted.component;
  };
  return { ...seeded, fixture: mounted.fixture, ongoing };
}

describe("updated since read", () => {
  it("shows the chips on change cards", async () => {
    const { store, server, fixture } = reviewsView();
    server.reviews = { items: [item(reviewChange, "design.md", 4, "One"), item(reviewChange, "tasks.md", 2, "Two"), item(archived, "design.md", 3, "Old")], unavailable: [] };
    server.summary = { [baselineKey("s", "demo", "design.md")]: "100:4999" };
    store.setReady(true);
    seed({ activityScope: "[]" });
    await attachCoordinator().refreshOverview();
    fixture.detectChanges();
    const cards = Array.from(fixture.nativeElement.querySelectorAll(".change-card")) as HTMLElement[];
    const demo = cards.find((c) => c.textContent!.includes("Demo"))!;
    expect(demo.querySelector(".comments-chip")!.textContent!.trim()).toBe("2 comments");
    expect(demo.querySelector(".updated-chip")!.textContent!.trim()).toBe("Updated since read");
    const second = cards.find((c) => c.textContent!.includes("Other"))!;
    expect(second.querySelector(".comments-chip")).toBeNull();
    expect(second.querySelector(".updated-chip")).toBeNull();
    fixture.destroy();
  });
});

describe("open review comments panel", () => {
  it("requests every scope for the selected repositories and groups the active ones by change", async () => {
    const { store, server, fixture, ongoing } = reviewsView();
    server.reviews = {
      items: [item(reviewChange, "design.md", 4, "First"), item(reviewChange, "design.md", 9, "Second"), item(other, "design.md", 2, "Third"), item(archived, "design.md", 3, "Left behind")],
      unavailable: ["demo/large.md: Document exceeds the 2 MiB read limit."],
    };
    seed({ selectedRepos: ["r"] });
    store.setReady(true);
    await store.loadReviews();
    expect(server.calls.find((c) => c.path === "/api/reviews")!.body).toEqual({ repositories: ["r"], scope: "all" });
    expect(ongoing().reviewTotal()).toBe(3);
    expect(ongoing().reviewGroups().map((g) => [g.change, g.count])).toEqual([["demo", 2], ["other", 1]]);
    expect(ongoing().commentCount(reviewChange)).toBe(2);
    expect(store.documentCommentCount(reviewChange, "design.md")).toBe(2);
    expect(store.documentCommentCount(reviewChange, "tasks.md")).toBe(0);
    fixture.detectChanges();
    const panel = fixture.nativeElement.querySelector(".review-inbox") as HTMLElement;
    expect(panel.querySelector(".review-total")!.textContent).toContain("3 open");
    expect(panel.querySelectorAll(".review-group")).toHaveLength(2);
    expect(panel.querySelectorAll(".review-entry")).toHaveLength(3);
    expect(panel.querySelector(".source-notices")!.textContent).toContain("could not be read");
    // The switch is local: archived comments were already loaded and are listed read-only.
    store.setInboxScope("archived");
    fixture.detectChanges();
    expect(panel.querySelectorAll(".review-group")).toHaveLength(1);
    expect(panel.querySelector(".review-group .badge")!.textContent).toContain("Archived");
    expect(panel.querySelector(".review-group")!.textContent).toContain("Left behind");
    expect(server.count("/api/reviews")).toBe(1);
    store.setInboxScope("all");
    fixture.detectChanges();
    expect(panel.querySelectorAll(".review-group")).toHaveLength(3);
    fixture.destroy();
  });

  it("drops the comment from the overview after the agent removes its marker", async () => {
    const { store, server, ongoing, fixture } = reviewsView();
    server.reviews = { items: [item(reviewChange, "design.md", 4, "One"), item(reviewChange, "design.md", 9, "Two")], unavailable: [] };
    store.setReady(true);
    await store.loadReviews();
    primeLiveRevision();
    expect(ongoing().commentCount(reviewChange)).toBe(2);
    server.reviews = { items: [item(reviewChange, "design.md", 9, "Two")], unavailable: [] };
    server.catalog = { ...server.catalog, revision: "2" };
    await sendRevision( { documents: 2, dirty: ["documents"] });
    expect(ongoing().reviewTotal()).toBe(1);
    fixture.destroy();
  });
});
