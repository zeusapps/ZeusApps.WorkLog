import { TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import type { Catalog } from "./models";
import { AppStore } from "./state/app-store";
import { LiveSyncService } from "./state/live-sync";

export const catalog = {
  repositories: [{ id: "r", label: "Project" }],
  sources: [],
  changes: [],
  launchRepository: "r",
  revision: "1",
  notices: [],
  journalSnapshot: 5,
} as Catalog;

/** Every load of a live refresh succeeds at once. */
export function stubLoaders() {
  const store = TestBed.inject(AppStore);
  vi.spyOn(store, "loadOngoing").mockResolvedValue(true);
  vi.spyOn(store, "loadActivity").mockResolvedValue(true);
  vi.spyOn(store, "loadHistory").mockResolvedValue(true);
  vi.spyOn(store, "loadReviews").mockResolvedValue(true);
  vi.spyOn(store, "loadReadSummary").mockResolvedValue(true);
  vi.spyOn(store, "search").mockResolvedValue(true);
  vi.spyOn(store, "refreshCatalog").mockResolvedValue(true);
}
export function fakeLive() {
  return {
    stop: async () => {},
    markReconciling: () => TestBed.inject(LiveSyncService).setLiveStatus("reconnecting"),
    markReconciled: () => TestBed.inject(LiveSyncService).setLiveStatus("live"),
    markDeferred: () => TestBed.inject(LiveSyncService).setLiveStatus("connecting"),
    markPaused: () => TestBed.inject(LiveSyncService).setLiveStatus("paused"),
  } as never;
}
export const readerDocument = {
  sourceId: "s", change: "demo", path: "design.md", location: "project", revision: "r1", text: "# Design", archived: false, canComment: true, tasks: [],
} as never;
