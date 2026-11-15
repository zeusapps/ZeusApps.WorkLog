import { computed, inject, Signal } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withMethods, withState } from "@ngrx/signals";
import { api } from "../api";
import { activityFor } from "../archive";
import { Change, ChangeActivity } from "../models";
import { LiveSyncService } from "./live-sync";
import { NewestLoads } from "./newest-loads";
import { ViewName } from "./with-view-state";
import { withLiveRefresh } from "./with-live-refresh";

/** First and latest recorded observation of every change name in the selected repositories. */
export function withActivity() {
  return signalStoreFeature(
    {
      state: type<{ selectedRepos: string[] | null; view: ViewName }>(),
      props: type<{ historyOpen: Signal<boolean> }>(),
      methods: type<{ arm(): void }>(),
    },
    withState({
      activity: [] as ChangeActivity[],
      /** The repository selection (as JSON) the loaded activity covers; null until the first load. */
      activityScope: null as string | null,
      /** The journal snapshot and selection the loaded activity was loaded for. */
      activityKey: "",
    }),
    withComputed((store) => ({
      /** Whether the recorded activity covers the current repository selection. */
      activityReady: computed(() => {
        const scope = store.activityScope();
        return scope !== null && (scope === "[]" || scope === JSON.stringify(store.selectedRepos() ?? []));
      }),
    })),
    withMethods((store, liveSync = inject(LiveSyncService), loads = inject(NewestLoads)) => {
      let epoch = 0;

      async function loadNow(newest: (error?: unknown) => Promise<boolean>, repositories: readonly string[], key: string) {
        const mine = ++epoch;
        try {
          const list = await api<ChangeActivity[]>("activity/changes", { repositories });
          if (mine !== epoch) return newest();
          patchState(store, { activity: list, activityScope: JSON.stringify(repositories), activityKey: key });
          store.arm();
          return true;
        } catch (error) {
          if (mine !== epoch) return newest(error);
          loads.report(error);
          return false;
        }
      }

      return {
        activityFor(change: Change) {
          return activityFor(change, store.activity());
        },
        /**
         * Loads the recorded activity of the selected repositories for the Archive view and the quiet indicators of Ongoing work.
         * Skipped while History is open, and when neither the journal nor the selection moved since the last load.
         */
        async loadActivity() {
          if (store.historyOpen()) return true;
          const repositories = store.selectedRepos() ?? [];
          const key = liveSync.journalSnapshot + "|" + JSON.stringify(repositories);
          if (key === store.activityKey()) return true;
          return loads.run("activity", (newest) => loadNow(newest, repositories, key));
        },
      };
    }),
    withLiveRefresh({
      name: "journal-view",
      part: "activity",
      run: (store) => (store.historyOpen() ? Promise.resolve(true) : store.loadActivity()),
    }),
  );
}
