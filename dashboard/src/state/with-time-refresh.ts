import { effect } from "@angular/core";
import { patchState, signalStoreFeature, type, withHooks, withMethods, withState } from "@ngrx/signals";
import { addDays, boundary, localDate } from "../api";
import { Entry, Row } from "../models";
import { boardWindowDays } from "../board";
import { quietDays } from "../quiet";
import { injectStoreSelf } from "./app-store";
import { ViewName } from "./with-view-state";

type TimeRefreshStore = {
  evaluateHistory(): void;
  loadHistory(more?: boolean): Promise<boolean>;
  refreshDaily(retryFailed?: boolean): Promise<boolean>;
};

/** The one application-lifetime timer for expiry, quiet-state and local-day boundaries. */
export function withTimeRefresh() {
  return signalStoreFeature(
    {
      state: type<{
        timezone: string;
        view: ViewName;
        tick: number;
        ongoing: Row[];
        unlinked: Entry[];
        activity: import("../models").ChangeActivity[];
        historyEvaluatedDate: string;
        historyRange: { kind: string };
        historyFocusedDay: string | null;
      }>(),
      props: type<{
        activityReady: import("@angular/core").Signal<boolean>;
        ongoingReady: import("@angular/core").Signal<boolean>;
      }>(),
      methods: type<{
        now(): Date;
        historyRangeKey(): string;
        evaluateHistory(): void;
        refreshDaily(retryFailed?: boolean): Promise<boolean>;
        loadHistory(more?: boolean): Promise<boolean>;
      }>(),
    },
    withState({ timeRefreshRunning: false }),
    withMethods((store, currentStore = injectStoreSelf<TimeRefreshStore>()) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let disposed = false;

      function clear() {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
      }

      function boundaries(): number[] {
        const result: number[] = [];
        const now = store.now();
        const expiry = (value: string) => {
          const instant = Date.parse(value);
          if (Number.isFinite(instant)) result.push(instant + boardWindowDays * 86400000);
        };
        for (const row of store.ongoing()) expiry(row.lastAt);
        for (const entry of store.unlinked()) expiry(entry.occurredAt);
        for (const item of store.activity()) {
          const instant = Date.parse(item.lastAt);
          if (!Number.isFinite(instant)) continue;
          const date = localDate(new Date(instant), store.timezone());
          result.push(Date.parse(boundary(addDays(date, quietDays + 1), store.timezone())));
        }
        const today = localDate(now, store.timezone());
        result.push(Date.parse(boundary(addDays(today, 1), store.timezone())));
        return result.filter((instant) => Number.isFinite(instant) && instant > now.getTime());
      }

      function arm() {
        clear();
        if (disposed || !store.timeRefreshRunning() || document.hidden) return;
        const next = Math.min(...boundaries(), Infinity);
        const untilBoundary = Number.isFinite(next) ? Math.max(1, next - store.now().getTime()) : 60_000;
        timer = setTimeout(timeChanged, Math.min(60_000, untilBoundary));
      }

      function timeChanged() {
        if (disposed) return;
        if (document.hidden) {
          clear();
          return;
        }
        const today = localDate(store.now(), store.timezone());
        if (today !== store.historyEvaluatedDate()) {
          const current = currentStore();
          const relative = store.historyRange().kind === "relative" && !store.historyFocusedDay();
          current.evaluateHistory();
          if (store.view() === "history" && relative) void current.loadHistory();
          if (store.view() === "daily") void current.refreshDaily();
        }
        patchState(store, { tick: store.tick() + 1 });
        arm();
      }

      return {
        startTimeRefresh() {
          if (disposed) return;
          patchState(store, { timeRefreshRunning: true });
          arm();
        },
        stopTimeRefresh() {
          clear();
          patchState(store, { timeRefreshRunning: false });
        },
        destroyTimeRefresh() {
          if (disposed) return;
          disposed = true;
          clear();
          patchState(store, { timeRefreshRunning: false });
        },
        rearmTimeRefresh: arm,
        nextTimeBoundary() {
          return Math.min(...boundaries(), Infinity);
        },
        pauseTimeRefresh() {
          clear();
        },
        resumeTimeRefresh() {
          timeChanged();
        },
        reevaluateTime() {
          timeChanged();
        },
      };
    }),
    withHooks((store) => {
      effect(() => {
        // Successful data, repository readiness and accepted timezone changes can move the next boundary.
        store.timezone();
        store.ongoing();
        store.unlinked();
        store.activity();
        store.activityReady();
        store.ongoingReady();
        if (store.timeRefreshRunning()) store.rearmTimeRefresh();
      });
      return {
        onDestroy() {
          store.destroyTimeRefresh();
        },
      };
    }),
  );
}
