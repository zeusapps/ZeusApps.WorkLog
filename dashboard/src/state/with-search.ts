import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withHooks, withMethods, withState } from "@ngrx/signals";
import { api } from "../api";
import { Catalog, SearchResults } from "../models";
import { NewestLoads } from "./newest-loads";
import { withLiveRefresh } from "./with-live-refresh";

/** The shared shell search and its refresh lifetime. */
export function withSearch() {
  return signalStoreFeature(
    {
      state: type<{ catalog: Catalog | null; selectedRepos: string[] | null }>(),
    },
    withState({
      searchText: "",
      searchScope: "active",
      searchResults: null as SearchResults | null,
      searchLoading: false,
    }),
    withMethods((store, loads = inject(NewestLoads)) => {
      let epoch = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;

      function scheduleSearch() {
        clearTimeout(timer);
        if (!store.searchText().trim()) {
          epoch++;
          patchState(store, { searchResults: null });
          return;
        }
        timer = setTimeout(() => {
          timer = undefined;
          void search();
        }, 300);
      }

      async function searchNow(newest: (error?: unknown) => Promise<boolean>, query: string): Promise<boolean> {
        const mine = ++epoch;
        patchState(store, { searchLoading: true });
        try {
          const value = await api<SearchResults>("search", {
            query,
            repositories: store.selectedRepos() ?? [],
            scope: store.searchScope(),
          });
          if (mine !== epoch) return newest();
          patchState(store, { searchResults: value });
          return true;
        } catch (error) {
          if (mine !== epoch) return newest(error);
          loads.report(error);
          return false;
        } finally {
          if (mine === epoch) patchState(store, { searchLoading: false });
        }
      }

      function search(): Promise<boolean> {
        const query = store.searchText().trim();
        if (!query) return Promise.resolve(true);
        // A cleared query supersedes with no newer call: that work is complete, not a failed refresh.
        return loads.run("search", (newest) => searchNow(newest, query), true);
      }

      return {
        /** Scope content matches the shell registration before ownership moved into this slice. */
        searchRefreshScope() {
          return store.searchText().trim() + ":" + store.searchScope() + ":" + JSON.stringify(store.selectedRepos());
        },
        setSearchText(value: string) {
          patchState(store, { searchText: value });
          scheduleSearch();
        },
        setSearchScope(value: string) {
          patchState(store, { searchScope: value });
          scheduleSearch();
        },
        clearSearch() {
          patchState(store, { searchText: "" });
          scheduleSearch();
        },
        clearSearchResults() {
          patchState(store, { searchResults: null });
        },
        search,
        invalidateSearch() {
          clearTimeout(timer);
          timer = undefined;
          epoch++;
          patchState(store, { searchLoading: false });
        },
      };
    }),
    withLiveRefresh({
      name: "search",
      part: "shell",
      scope: (store) => store.searchRefreshScope(),
      run: (store) => store.search(),
    }),
    withHooks({ onDestroy(store) { store.invalidateSearch(); } }),
  );
}
