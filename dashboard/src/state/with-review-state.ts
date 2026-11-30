import { computed, inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withHooks, withMethods, withState } from "@ngrx/signals";
import { ApiError, api } from "../api";
import { Change, ReadSummary, ReviewList } from "../models";
import { countByChange, countByDocument, documentKey } from "../reviews";
import { NewestLoads } from "./newest-loads";
import { withLiveRefresh } from "./with-live-refresh";

/** Shared review comments and read fingerprints used by the reader and overview views. */
export function withReviewState() {
  return signalStoreFeature(
    {
      state: type<{ selectedRepos: string[] | null; sessionIsDisposed: boolean }>(),
      methods: type<{ reportError(error: unknown): void }>(),
    },
    withState({
      inbox: null as ReviewList | null,
      readSummary: {} as ReadSummary["entries"],
    }),
    withComputed((store) => ({
      changeComments: computed(() => countByChange(store.inbox()?.items ?? [])),
      documentComments: computed(() => countByDocument(store.inbox()?.items ?? [])),
    })),
    withMethods((store, newestLoads = inject(NewestLoads)) => {
      let reviewEpoch = 0;
      let summaryEpoch = 0;
      let disposed = false;

      async function loadReviewsNow(newest: (error?: unknown) => Promise<boolean>) {
        const epoch = ++reviewEpoch;
        try {
          // Always fetch every scope: Ongoing filters this shared dataset for presentation.
          const list = await api<ReviewList>("reviews", {
            repositories: store.selectedRepos() ?? [],
            scope: "all",
          });
          if (disposed || store.sessionIsDisposed()) return false;
          if (epoch !== reviewEpoch) return newest();
          patchState(store, { inbox: list });
          return true;
        } catch (error) {
          if (disposed || store.sessionIsDisposed()) return false;
          if (epoch !== reviewEpoch) return newest(error);
          store.reportError(error);
          return false;
        }
      }

      async function loadReadSummaryNow(newest: (error?: unknown) => Promise<boolean>) {
        const epoch = ++summaryEpoch;
        try {
          const summary = await api<ReadSummary>("reads/summary");
          if (disposed || store.sessionIsDisposed()) return false;
          if (epoch !== summaryEpoch) return newest();
          patchState(store, { readSummary: summary.entries });
          return true;
        } catch (error) {
          if (disposed || store.sessionIsDisposed()) return false;
          if (epoch !== summaryEpoch) {
            if (error instanceof ApiError && error.status === 401) store.reportError(error);
            return newest();
          }
          // Unavailable baselines clear decorations without raising a recurring ordinary error.
          if (epoch === summaryEpoch) patchState(store, { readSummary: {} });
          if (error instanceof ApiError && error.status === 401) store.reportError(error);
          return false;
        }
      }

      return {
        loadReviews() {
          if (disposed || store.sessionIsDisposed()) return Promise.resolve(false);
          return newestLoads.run("reviews", loadReviewsNow);
        },
        loadReadSummary() {
          if (disposed || store.sessionIsDisposed()) return Promise.resolve(false);
          return newestLoads.run("summary", loadReadSummaryNow);
        },
        noteReadFingerprint(key: string, fingerprint: string) {
          if (disposed || store.sessionIsDisposed()) return;
          patchState(store, { readSummary: { ...store.readSummary(), [key]: fingerprint } });
        },
        disposeReviewState() {
          if (disposed) return;
          disposed = true;
          reviewEpoch++;
          summaryEpoch++;
        },
        documentCommentCount(change: Pick<Change, "sourceId" | "variant">, path: string) {
          return store.documentComments().get(documentKey(change.sourceId, change.variant, path)) ?? 0;
        },
      };
    }),
    withLiveRefresh({
      name: "reviews",
      part: "shell",
      scope: (store) => JSON.stringify(store.selectedRepos()),
      run: (store) => store.loadReviews(),
    }),
    withLiveRefresh({
      name: "read-summary",
      part: "shell",
      scope: (store) => JSON.stringify(store.selectedRepos()),
      run: (store) => store.loadReadSummary(),
    }),
    withHooks((store) => ({
      onDestroy() {
        store.disposeReviewState();
      },
    })),
  );
}
