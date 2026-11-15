import { InjectionToken } from "@angular/core";
import type { LiveDomain } from "../live-updates";

/** One declared refresh job: the domains that trigger it and its ordered parts. */
export interface RefreshJobDeclaration {
  readonly name: string;
  readonly depends: readonly LiveDomain[];
  /** The ordered part ids. Each is attached once by its owner (`LiveSyncService.register`). */
  readonly parts: readonly string[];
}

/**
 * The refresh jobs of a live revision, defined once. The order here is the queue order, and the order of `parts` is the part
 * start order, whatever the order in which owners register. Parts start together (`Promise.all`): start order is not a sequence.
 * The order is the one the baseline registration sequence produced.
 */
export const refreshJobs = [
  { name: "catalog-and-reader", depends: ["catalog", "documents"], parts: ["shell"] },
  { name: "reviews", depends: ["documents"], parts: ["shell"] },
  { name: "read-summary", depends: ["documents", "reads"], parts: ["shell"] },
  { name: "open-read-baseline", depends: ["reads"], parts: ["shell"] },
  { name: "search", depends: ["catalog", "documents"], parts: ["shell"] },
  { name: "journal-view", depends: ["journal"], parts: ["view", "activity", "detail"] },
  { name: "daily-digest", depends: ["journal", "digests"], parts: ["shell"] },
] as const satisfies readonly RefreshJobDeclaration[];

export type RefreshJobName = (typeof refreshJobs)[number]["name"];

/** The table `LiveSyncService` serves. Specs of the service provide a smaller one. */
export const REFRESH_JOBS = new InjectionToken<readonly RefreshJobDeclaration[]>("REFRESH_JOBS", {
  providedIn: "root",
  factory: () => refreshJobs,
});
