import { computed } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withHooks, withMethods, withState } from "@ngrx/signals";
import { api, ApiError } from "../api";
import type { Entry, Insight, ObservationPage, Row, TimelineQuery } from "../models";
import { markdownObservationLimit, workItemMarkdown } from "../workitem-markdown";
import { injectStoreSelf } from "./app-store";
import { withLiveRefresh } from "./with-live-refresh";
import type { ViewName } from "./with-view-state";

type DetailValue = Partial<Row> & { id: string; title: string; repository: string };
type DetailStore = {
  detail(): DetailValue | null;
  detailDay(): string | null;
  detailQuery(): TimelineQuery | null;
  observations(): Entry[];
  observationNext(): number | null;
  observationTotal(): number;
  detailLoading(): boolean;
  markdownBusy(): boolean;
  timezone(): string;
  view(): ViewName;
  historyQuery(): TimelineQuery | null;
  ongoingQuery(): TimelineQuery | null;
  repositoryLabel(repository: string): string;
  formatDate(value: string): string;
  formatTime(value: string): string;
  statusLabel(value: string): string;
  reportError(error: unknown): void;
  copy(text: string, title: string, confirmation: string, multiline?: boolean, isCurrent?: () => boolean): Promise<void>;
  sessionDisposed(): boolean;
  sessionIsDisposed(): boolean;
};

/** Application-lifetime activity detail, paging, and Markdown preparation. */
export function withDetail() {
  return signalStoreFeature(
    {
      state: type<{
        view: ViewName;
        historyQuery: TimelineQuery | null;
        ongoingQuery: TimelineQuery | null;
        timezone: string;
        sessionIsDisposed: boolean;
      }>(),
      methods: type<{
        repositoryLabel(repository: string): string;
        formatDate(value: string): string;
        formatTime(value: string): string;
        statusLabel(value: string): string;
        reportError(error: unknown): void;
        sessionDisposed(): boolean;
        day(value: string): string;
      }>(),
      props: type<{ filteredChanges: import("@angular/core").Signal<import("../models").Change[]> }>(),
    },
    withState({
      detail: null as DetailValue | null,
      observations: [] as Entry[],
      observationNext: null as number | null,
      observationTotal: 0,
      detailDay: null as string | null,
      detailQuery: null as TimelineQuery | null,
      detailSnapshot: null as number | null,
      detailLoading: false,
      markdownBusy: false,
    }),
    withComputed((store) => ({
      visibleObservations: computed(() => {
        const day = store.detailDay();
        return day ? store.observations().filter((entry) => store.day(entry.occurredAt) === day) : store.observations();
      }),
      associatedChanges: computed(() => {
        const detail = store.detail();
        const names = new Set([
          ...(detail?.changes ?? []),
          ...store.observations().map((entry) => entry.change).filter((name): name is string => name !== null),
        ]);
        return store.filteredChanges().filter((change) =>
          names.has(change.name) && change.repositories.includes(detail?.repository ?? ""));
      }),
    })),
    withMethods((store, self = injectStoreSelf<DetailStore>()) => {
      let epoch = 0;
      let disposed = false;
      const alive = () => !disposed && !store.sessionDisposed() && !store.sessionIsDisposed();
      const current = (mine: number, id: string) => alive() && mine === epoch && store.detail()?.id === id;
      function reportFailure(error: unknown, mine: number, id: string) {
        if (!alive()) return;
        // Authorization is session-wide, so a superseded request must still invalidate the session.
        if (error instanceof ApiError && error.status === 401) {
          store.reportError(error);
          return;
        }
        if (current(mine, id)) store.reportError(error);
      }

      async function load(query: TimelineQuery, detail: DetailValue, day: string | null, mine: number) {
        try {
          const page = await api<ObservationPage>("observations", { query, id: detail.id, day });
          if (!current(mine, detail.id)) return false;
          patchState(store, {
            observations: page.entries,
            observationNext: page.nextOffset,
            observationTotal: page.total,
            detailQuery: query,
            detailSnapshot: query.snapshot ?? null,
          });
          return true;
        } catch (error) {
          reportFailure(error, mine, detail.id);
          return false;
        } finally {
          if (current(mine, detail.id)) patchState(store, { detailLoading: false });
        }
      }

      async function selectDetail(detail: DetailValue, query: TimelineQuery | null, day: string | null) {
        const mine = ++epoch;
        patchState(store, {
          detail,
          detailDay: day,
          detailQuery: query,
          detailSnapshot: query?.snapshot ?? null,
          observations: [],
          observationNext: null,
          observationTotal: 0,
          detailLoading: !!query,
          markdownBusy: false,
        });
        if (query) await load(query, detail, day, mine);
      }

      return {
        async openDetail(item: Row | Insight, day: string | undefined, ongoing: boolean) {
          if (store.sessionDisposed() || store.sessionIsDisposed()) return;
          const source = ongoing ? store.ongoingQuery() : store.historyQuery();
          const query = source ? { ...source, offset: 0 } : null;
          const detail: DetailValue = "id" in item ? item : {
            id: item.itemId,
            title: item.title,
            repository: item.repository,
            tickets: item.tickets ?? [],
          };
          await selectDetail(detail, query, day ?? null);
        },
        closeDetail() {
          ++epoch;
          patchState(store, {
            detail: null,
            detailDay: null,
            detailQuery: null,
            detailSnapshot: null,
            observations: [],
            observationNext: null,
            observationTotal: 0,
            detailLoading: false,
            markdownBusy: false,
          });
        },
        async moreObservations() {
          const detail = store.detail();
          const query = store.detailQuery();
          const offset = store.observationNext();
          if (!detail || !query || offset === null || store.detailLoading()) return;
          const mine = epoch;
          const day = store.detailDay();
          patchState(store, { detailLoading: true });
          try {
            const page = await api<ObservationPage>("observations", { query, id: detail.id, offset, day });
            if (!current(mine, detail.id)) return;
            patchState(store, {
              observations: [...store.observations(), ...page.entries],
              observationNext: page.nextOffset,
              observationTotal: page.total,
            });
          } catch (error) {
            reportFailure(error, mine, detail.id);
          } finally {
            if (current(mine, detail.id)) patchState(store, { detailLoading: false });
          }
        },
        async showAllObservations() {
          const detail = store.detail();
          const query = store.detailQuery();
          if (!detail || !query) return;
          // Keep the opening query and snapshot; Show all only clears the day filter.
          await selectDetail(detail, query, null);
        },
        async copyMarkdown() {
          const target = self();
          const detail = store.detail();
          const query = store.detailQuery();
          if (!detail || !query || store.markdownBusy()) return;
          const mine = epoch;
          const day = store.detailDay();
          const total = store.observationTotal();
          patchState(store, { markdownBusy: true });
          try {
            let entries = store.observations().slice(0, markdownObservationLimit);
            let next = store.observationNext();
            while (next !== null && entries.length < markdownObservationLimit) {
              const page = await api<ObservationPage>("observations", { query, id: detail.id, offset: next, day });
              if (!current(mine, detail.id)) return;
              entries = entries.concat(page.entries).slice(0, markdownObservationLimit);
              if (page.nextOffset !== null && page.nextOffset <= next) break;
              next = page.nextOffset;
            }
            if (!current(mine, detail.id)) return;
            const text = workItemMarkdown({
              title: detail.title,
              repository: detail.repository,
              repositoryLabel: target.repositoryLabel(detail.repository),
              tickets: detail.tickets ?? [],
              changes: detail.changes ?? [],
              firstAt: detail.firstAt,
              lastAt: detail.lastAt,
              status: detail.status,
              day,
              entries,
              total,
              timezone: target.timezone(),
              formatDate: (value) => target.formatDate(value),
              formatDateTime: (value) => target.formatDate(value) + " " + target.formatTime(value),
              statusLabel: (value) => target.statusLabel(value),
            });
            await target.copy(text, "Copy this Markdown", "Markdown copied.", true, () => current(mine, detail.id));
          } catch (error) {
            reportFailure(error, mine, detail.id);
          } finally {
            if (mine === epoch && !disposed) patchState(store, { markdownBusy: false });
          }
        },
        async refreshDetail() {
          const detail = store.detail();
          if (!detail || !store.detailQuery()) return true;
          const source = store.view() === "ongoing" || store.view() === "daily" ? store.ongoingQuery() : store.historyQuery();
          if (!source) return true;
          const query = { ...source, offset: 0 };
          const mine = ++epoch;
          const day = store.detailDay();
          // Keep the accepted query until this refresh completes; a failed refresh must not
          // make later paging/copy use a query whose page never loaded.
          // A refresh supersedes any copy using the old detail epoch. Release its busy
          // indicator now; its eventual finally block cannot clear a newer copy's state.
          patchState(store, { detailLoading: true, markdownBusy: false });
          return load(query, detail, day, mine);
        },
        disposeDetail() {
          disposed = true;
          ++epoch;
          patchState(store, {
            detail: null,
            detailDay: null,
            detailQuery: null,
            detailSnapshot: null,
            observations: [],
            observationNext: null,
            observationTotal: 0,
            detailLoading: false,
            markdownBusy: false,
          });
        },
      };
    }),
    withHooks({ onDestroy(store) { store.disposeDetail(); } }),
    withLiveRefresh({
      name: "journal-view",
      part: "detail",
      run: (store) => store.detail() ? store.refreshDetail() : Promise.resolve(true),
    }),
  );
}
