import { TestBed } from "@angular/core/testing";
import type { App } from "./app";
import { LiveDomain, RevisionSnapshot } from "./live-updates";
import { LiveSyncService } from "./state/live-sync";
import { seedLiveSnapshot } from "./state/app-store.testing";

const allDomains: LiveDomain[] = ["catalog", "documents", "journal", "digests", "reads"];

export function primeLiveRevision(app: App, patch: Partial<RevisionSnapshot> = {}) {
  const sync = TestBed.inject(LiveSyncService);
  const tracker = sync.revisionTracker;
  const value: RevisionSnapshot = {
    instance: "fixture-instance",
    catalog: 1,
    documents: 1,
    journal: 1,
    digests: 1,
    reads: 1,
    dirty: [],
    ...patch,
  };
  tracker.accept(value);
  tracker.markApplied(value.instance, value, allDomains);
  seedLiveSnapshot(value.journal, value.digests);
  return value;
}

export function revisionFrom(app: App, patch: Partial<RevisionSnapshot> = {}): RevisionSnapshot {
  const current = TestBed.inject(LiveSyncService).revisionTracker.desired();
  return {
    instance: current?.instance ?? "fixture-instance",
    catalog: current?.catalog ?? 1,
    documents: current?.documents ?? 1,
    journal: current?.journal ?? 1,
    digests: current?.digests ?? 1,
    reads: current?.reads ?? 1,
    dirty: [],
    ...patch,
  };
}

export function sendRevision(app: App, patch: Partial<RevisionSnapshot> = {}) {
  return TestBed.inject(LiveSyncService).receiveRevision(revisionFrom(app, patch));
}
