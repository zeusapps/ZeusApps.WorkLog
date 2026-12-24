import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { archiveCatalog } from "../fixtures.testing";
import type { Change } from "../models";
import { mount } from "../mount.testing";
import { seed } from "../state/app-store.testing";
import { ArchiveView } from "./archive-view";

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe("Archive view and Open in editor", () => {
  const setup = () => mount(ArchiveView, { url: "/archive", state: { catalog: archiveCatalog() } });

  it("lists archived changes of the selected repositories newest first and applies the name filter", () => {
    const { fixture: view } = setup();
    const archive = view.componentInstance;
    seed({ selectedRepos: ["r"] });
    expect(archive.archiveList().map((e) => e.change.name)).toEqual(["newer", "old", "undated"]);
    archive.archiveFilter.set("OL");
    expect(archive.archiveList().map((e) => e.change.name)).toEqual(["old"]);
    seed({ selectedRepos: null });
    archive.archiveFilter.set("");
    expect(archive.archiveList().map((e) => e.change.name)).toEqual(["elsewhere", "newer", "old", "undated"]);
    view.destroy();
  });

  it("renders the entries with their test IDs and emits the chosen change or document", () => {
    const { fixture: view } = setup();
    seed({ selectedRepos: ["r"] });
    seed({ inbox: { items: [
      { sourceId: "s", change: "newer", variant: "v-newer", path: "design.md", archived: true, repositories: ["r"], line: 1, id: null, quote: "", comment: "One", truncated: false },
      { sourceId: "s", change: "newer", variant: "v-newer", path: "design.md", archived: true, repositories: ["r"], line: 2, id: null, quote: "", comment: "Two", truncated: false },
    ], unavailable: [] } });
    view.detectChanges();
    const root = view.nativeElement as HTMLElement;
    const opened: { change: Change; path?: string }[] = [];
    view.componentInstance.open.subscribe((e) => opened.push(e));
    expect(root.querySelector("[data-testid=archive-count]")!.textContent!.trim()).toBe("3 changes");
    expect(Array.from(root.querySelectorAll("[data-testid=archive-name]")).map((e) => e.textContent!.trim())).toEqual(["newer", "old", "undated"]);
    expect(Array.from(root.querySelectorAll("[data-testid=archive-date]")).map((e) => e.textContent!.trim())).toEqual(["Archived 2026-10-09", "Archived 2026-10-01", "Archive date unknown"]);
    expect(Array.from(root.querySelectorAll("[data-testid=archive-comments]")).map((e) => e.textContent!.trim())).toEqual(["2 comments"]);
    root.querySelector<HTMLButtonElement>("[data-testid=archive-name]")!.click();
    root.querySelector<HTMLElement>(".card-documents button")!.click();
    expect(opened.map((e) => [e.change.name, e.path])).toEqual([["newer", undefined], ["newer", "design.md"]]);
    view.destroy();
  });
});
