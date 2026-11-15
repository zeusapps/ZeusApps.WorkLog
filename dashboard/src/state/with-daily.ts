import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { patchState, signalStoreFeature, type, withMethods, withState } from "@ngrx/signals";
import { api, ApiError, boundary, localDate } from "../api";
import { DailyFormat } from "../daily";
import { DailyDigest, Preferences } from "../models";
import { injectStoreSelf } from "./app-store";
import { LiveSyncService } from "./live-sync";
import { NewestLoads } from "./newest-loads";
import { ViewName } from "./with-view-state";
import { withLiveRefresh } from "./with-live-refresh";

/** The loaded Daily digest and the start of today it was requested for. */
export interface DailyData {
  digest: DailyDigest;
  before: string;
}

/**
 * The Daily view's data: the digest as last loaded, its loading flag, the selected day, and the remembered copy format and links
 * choice. The derived lines (Today, bullets, blockers) stay with the view until the board moves into the store.
 */
export function withDaily() {
  return signalStoreFeature(
    {
      state: type<{ selectedRepos: string[] | null; timezone: string; view: ViewName; navigationEpoch: number }>(),
      methods: type<{ now(): Date; notify(text: string): void }>(),
    },
    withState({
      dailyData: null as DailyData | null,
      dailyLoading: false,
      /** The selected day of the Daily view, from the URL; never remembered. */
      dailyDay: null as string | null,
      /** The Daily view's copy format and link choice, as remembered. */
      dailyFormat: "text" as DailyFormat,
      dailyLinks: false,
    }),
    withMethods((store, router = inject(Router), loads = inject(NewestLoads), liveSync = inject(LiveSyncService), self = injectStoreSelf<{ loadDaily(): Promise<boolean> }>()) => {
      let epoch = 0;
      // `self()` is the injected instance, so a method replaced on it (a spec's spy) is the one that runs.

      /** What the loaded digest depends on; not reactive, as the plain method it replaced: it reads the time source and the epoch as they are. */
      function dailyScope() {
        return (store.dailyDay() ?? "latest") + ":" + JSON.stringify(store.selectedRepos()) + ":" + store.timezone() + ":" + localDate(store.now(), store.timezone()) + ":" + store.navigationEpoch();
      }

      /** The Daily load that applies only while Daily is the view. */
      const guardedDaily = () => (store.view() === "daily" ? self().loadDaily() : Promise.resolve(true));

      return {
        dailyScope,
        guardedDaily,
        /** The route shows Daily for this day (null: the last recorded day). Returns whether the view or the day changed. */
        dailyRouted(day: string | null, previous: ViewName): boolean {
          const changed = previous !== "daily" || day !== store.dailyDay();
          patchState(store, { dailyDay: day });
          return changed;
        },
        setDailyFormat(value: unknown) {
          patchState(store, { dailyFormat: value === "markdown" ? "markdown" : "text" });
        },
        setDailyLinks(value: boolean) {
          patchState(store, { dailyLinks: value === true });
        },
        /** Applies the remembered choice; anything unrecognised is the default. */
        restoreDaily(daily: Preferences["daily"] | undefined) {
          patchState(store, { dailyFormat: daily?.format === "markdown" ? "markdown" : "text", dailyLinks: daily?.links === true });
        },
        refreshDaily(retryFailed = false): Promise<boolean> {
          if (store.view() !== "daily") return Promise.resolve(true);
          return liveSync.refresh("daily-digest", { retryFailed, run: guardedDaily });
        },
        /** Loads the last recorded day (or the selected one) and today's lines in one request. */
        async loadDaily(): Promise<boolean> {
          const mine = ++epoch;
          const selectedAtStart = store.navigationEpoch();
          const scopeAtStart = dailyScope();
          const scopeIsCurrent = () => selectedAtStart === store.navigationEpoch() && scopeAtStart === dailyScope();
          patchState(store, { dailyLoading: true });
          try {
            const before = boundary(localDate(store.now(), store.timezone()), store.timezone());
            const digest = await api<DailyDigest>("daily", {
              before,
              timezone: store.timezone(),
              repositories: store.selectedRepos() ?? [],
              ...(store.dailyDay() ? { day: store.dailyDay() } : {}),
            });
            if (mine !== epoch) return false;
            if (!scopeIsCurrent()) return true;
            patchState(store, { dailyData: { digest, before } });
            return true;
          } catch (error) {
            if (mine !== epoch) return false;
            if (error instanceof ApiError && error.status === 401) {
              loads.report(error);
              return false;
            }
            if (!scopeIsCurrent()) return true;
            if (error instanceof ApiError && error.status === 400 && store.dailyDay()) {
              // A day the server no longer accepts (for example after the date moved on): fall back to the last recorded day.
              patchState(store, { dailyDay: null });
              store.notify("That day is not available. Showing the last recorded day.");
              await router.navigate(["/daily"], { replaceUrl: true });
              return self().loadDaily();
            }
            loads.report(error);
            return false;
          } finally {
            if (mine === epoch && (scopeIsCurrent() || !liveSync.dirty("daily-digest"))) patchState(store, { dailyLoading: false });
          }
        },
      };
    }),
    withLiveRefresh({
      name: "daily-digest",
      part: "shell",
      scope: (store) => (store.view() === "daily" ? store.dailyScope() : null),
      run: (store) => store.loadDaily(),
    }),
  );
}
