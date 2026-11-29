import { computed, untracked } from "@angular/core";
import { signalStoreFeature, type, withComputed } from "@ngrx/signals";
import { dailyBlockers, dailyToday, digestFor, digestIndex, LinePresentation, linePresentation } from "../daily";
import { DailyItem } from "../models";
import { ViewName } from "./with-view-state";

/** Daily's shared projections from its loaded digest and the ready, unfiltered Ongoing board. */
export function withDailyPresentation() {
  return signalStoreFeature(
    {
      state: type<{
        timezone: string;
        boardOrder: string[];
        view: ViewName;
        activity: import("../models").ChangeActivity[];
        dailyData: import("./with-daily").DailyData | null;
      }>(),
      props: type<{
        activityReady: import("@angular/core").Signal<boolean>;
        ongoingReady: import("@angular/core").Signal<boolean>;
        fullBoard: import("@angular/core").Signal<import("../board").Board>;
      }>(),
    },
    withComputed((store) => {
      const todayView = computed(() => {
        const data = store.dailyData();
        return data && store.ongoingReady() && store.activityReady()
          ? dailyToday(store.fullBoard(), data.before, data.digest.today, {
              zone: untracked(() => store.timezone()),
              order: store.boardOrder(),
            })
          : null;
      });
      const digests = computed(() => digestIndex(store.dailyData()?.digest.digests));
      const presentations = computed(() => {
        const data = store.dailyData();
        const lines = [
          ...(data?.digest.items ?? []),
          ...(todayView()?.items.flatMap((entry) => (entry.line ? [entry.line] : [])) ?? []),
        ];
        const index = digests();
        return new Map<DailyItem, LinePresentation>(
          lines.map((line) => [line, linePresentation(digestFor(index, line), line.primary.summary)]),
        );
      });
      const blockerGroups = computed(() => {
        const today = todayView();
        return today ? dailyBlockers(today.items, digests()) : null;
      });
      return { todayView, digests, presentations, blockerGroups };
    }),
  );
}
