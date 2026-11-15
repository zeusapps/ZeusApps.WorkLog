import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it } from "vitest";
import type { Catalog } from "../models";
import { AppStore } from "./app-store";
import { seed } from "./app-store.testing";

const catalog = {
  repositories: [{ id: "r", label: "Project" }, { id: "x", label: "Other" }],
  sources: [{ id: "s", location: "C:\\work\\specs" }, { id: "t", location: "/srv/specs/main" }, { id: "u", location: "bare" }],
  changes: [],
  launchRepository: null,
  revision: "1",
  notices: [],
  journalSnapshot: 0,
} as unknown as Catalog;

afterEach(() => TestBed.resetTestingModule());

describe("withCatalog", () => {
  it("scopes repositories: null selects everything, otherwise any shared repository", () => {
    const store = TestBed.inject(AppStore);
    expect(store.inScope(["r"])).toBe(true);
    expect(store.inScope([])).toBe(true);
    store.selectRepositories(["r"]);
    expect(store.inScope(["r", "x"])).toBe(true);
    expect(store.inScope(["x"])).toBe(false);
    expect(store.inScope([])).toBe(false);
    store.selectRepositories(null);
    expect(store.inScope(["x"])).toBe(true);
  });

  it("labels repositories and falls back to the id before the catalog loads or for unknown ids", () => {
    const store = TestBed.inject(AppStore);
    expect(store.repositoryLabel("r")).toBe("r");
    store.catalogLoaded(catalog);
    expect(store.repositoryLabel("r")).toBe("Project");
    expect(store.repositoryLabel("missing")).toBe("missing");
  });

  it("labels sources by location and shortens them to the last path segment of either separator style", () => {
    const store = TestBed.inject(AppStore);
    expect(store.sourceLabel("s")).toBe("Unavailable source");
    store.catalogLoaded(catalog);
    expect(store.sourceLabel("s")).toBe("C:\\work\\specs");
    expect(store.sourceShort("s")).toBe("specs");
    expect(store.sourceShort("t")).toBe("main");
    expect(store.sourceShort("u")).toBe("bare");
    expect(store.sourceLabel("missing")).toBe("Unavailable source");
    expect(store.sourceShort("missing")).toBe("Unavailable source");
  });

  it("offers the catalog and the selection only through their intents", () => {
    const store = TestBed.inject(AppStore);
    store.catalogLoaded(catalog);
    store.selectRepositories(["x"]);
    expect(store.catalog()).toBe(catalog);
    expect(store.selectedRepos()).toEqual(["x"]);
    seed({ selectedRepos: null });
    expect(store.selectedRepos()).toBeNull();
  });
});
