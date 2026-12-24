import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkCatalog, linkedTicket as linked } from "../fixtures.testing";
import type { Entry } from "../models";
import { mount } from "../mount.testing";
import { seed } from "../state/app-store.testing";
import { DetailDrawer } from "./detail-drawer";

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("DetailDrawer preparation", () => {
  function setup() {
    const mounted = mount(DetailDrawer, { url: "/history", state: { detail: { id: "work-a", title: "DEP-12", repository: "local:one" } } });
    mounted.fixture.detectChanges();
    return mounted;
  }

  it("keeps backdrop and close-button events connected to the close intent", () => {
    const { fixture, store, element } = setup();
    element.querySelector<HTMLElement>(".detail-backdrop")!.click();
    expect(store.detail()).toBeNull();

    seed({ detail: { id: "work-b", title: "other", repository: "local:two" } });
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[aria-label="Close activity detail"]')!.click();
    expect(store.detail()).toBeNull();
    fixture.destroy();
  });
});

describe("ticket and repository links", () => {
  function setup() {
    return mount(DetailDrawer, { state: { catalog: linkCatalog() }, ready: true });
  }

  it("shows repository and branch links in the drill-down, and none for a local repository", () => {
    const { store, fixture, element } = setup();
    const entry: Entry = {
      id: "e1", repository: "github.com/acme/api", change: null, status: "in_progress", summary: "Did work", occurredAt: "2026-10-27T10:00:00Z",
      agent: null, branch: "feature/DEP-12", tickets: [linked], extractedTicketId: "EXT-9",
    };
    seed({ detail: { id: "a", title: "DEP-12", repository: "github.com/acme/api", tickets: [linked], changes: ["recent"] }, observations: [{ ...entry, change: "recent" }] });
    fixture.detectChanges();
    expect(element.querySelector(".activity-detail .repository-web-link")?.getAttribute("href")).toBe("https://github.com/acme/api");
    expect(element.querySelector(".activity-detail .branch-link")?.getAttribute("href")).toBe("https://github.com/acme/api/tree/feature/DEP-12");
    expect(element.querySelector(".observation .ticket-link")?.getAttribute("href")).toBe("https://company.atlassian.net/browse/DEP-12");
    expect(element.querySelector(".observation .ticket-id")?.textContent).toBe("EXT-9");
    expect(store.associatedChanges().map((item) => item.name)).toContain("recent");
    seed({ detail: { id: "b", title: "DEP-12", repository: "local:abc" }, observations: [{ ...entry, repository: "local:abc" }] });
    fixture.detectChanges();
    expect(element.querySelector(".activity-detail .repository-web-link")).toBeNull();
    expect(element.querySelector(".activity-detail .branch-link")).toBeNull();
    expect(element.querySelector(".branch-line code")?.textContent).toBe("feature/DEP-12");
    expect(store.associatedChanges()).toEqual([]);
    fixture.destroy();
  });
});
