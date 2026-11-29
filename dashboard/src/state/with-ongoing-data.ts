import { computed, inject, Signal } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withHooks, withMethods, withState } from "@ngrx/signals";
import { api, humanize } from "../api";
import { Board, BoardCard, buildBoard, boardWindowDays, dropWithin, filterBoard, isQuiet, MoveAction, moveWithin, orderLimit, pruneOrder, rankColumn, Stage, stages } from "../board";
import { Catalog, ChangeActivity, Entry, Row, Timeline, TimelineQuery, UnlinkedPage } from "../models";
import { ReviewScope } from "../reviews";
import { RepositoryPaletteKey } from "../repository-colors";
import { RepositoryPresentation } from "./with-catalog";
import { NewestLoads } from "./newest-loads";
import { withLiveRefresh } from "./with-live-refresh";
import { ViewName } from "./with-view-state";

const stageLabels: Record<Stage, string> = {
  proposed: "Proposed",
  in_progress: "In progress",
  done: "Done",
};

export interface BoardCardPresentation {
  repositories: RepositoryPresentation[];
  footerColor: RepositoryPaletteKey | null;
}

const emptyCardPresentation: BoardCardPresentation = { repositories: [], footerColor: null };

/** Ongoing rows, board projections and user controls that survive view recreation. */
export function withOngoingData() {
  return signalStoreFeature(
    {
      state: type<{ catalog: Catalog | null; selectedRepos: string[] | null; timezone: string; view: ViewName; tick: number; activity: ChangeActivity[] }>(),
      props: type<{ activityReady: Signal<boolean> }>(),
      methods: type<{
        now(): Date;
        inScope(repositories: string[]): boolean;
        historyRangeKey(): string;
        loadHistory(more?: boolean): Promise<boolean>;
        repositoryPresentation(id: string): RepositoryPresentation;
      }>(),
    },
    withState({
      ongoing: [] as Row[],
      unlinked: [] as Entry[],
      unlinkedTruncated: false,
      ongoingLoading: false,
      ongoingQuery: null as TimelineQuery | null,
      /** Repository selection covered by the latest successful Ongoing load. */
      ongoingScope: null as string | null,
      boardFilter: "",
      boardOrder: [] as string[],
      boardAnnouncement: "",
      dragged: null as { key: string; stage: Stage } | null,
      dropMark: null as { key: string; after: boolean } | null,
      expandedCards: new Set<string>() as ReadonlySet<string>,
      inboxScope: "active" as ReviewScope,
    }),
    withComputed((store) => {
      const filteredChanges = computed(() => store.catalog()?.changes.filter((change) => store.inScope(change.repositories)) ?? []);
      const fullBoard = computed<Board>(() => (
        store.tick(),
        buildBoard({
          changes: filteredChanges(),
          activity: store.activityReady() ? store.activity() : null,
          rows: store.ongoing(),
          unlinked: store.unlinked(),
          order: store.boardOrder(),
        }, store.now())
      ));
      const board = computed(() => filterBoard(fullBoard(), store.boardFilter()));
      const boardCardPresentations = computed(() => {
        const result = new Map<string, BoardCardPresentation>();
        for (const stage of stages) for (const card of fullBoard()[stage]) {
          const repositories = [...new Set(card.repositories.filter((id) => store.repositoryPresentation(id).color !== null))]
            .map((id) => store.repositoryPresentation(id));
          result.set(card.key, { repositories, footerColor: repositories.length === 1 ? repositories[0].color : null });
        }
        return result;
      });
      return {
      filteredChanges,
      activeChanges: computed(() => filteredChanges().filter((change) => !change.archived)),
      ongoingReady: computed(() => {
        const scope = store.ongoingScope();
        return scope !== null && scope === JSON.stringify(store.selectedRepos() ?? []);
      }),
      fullBoard,
      board,
      boardCardPresentations,
      boardTotal: computed(() => stages.reduce((total, stage) => total + fullBoard()[stage].length, 0)),
      boardShown: computed(() => stages.reduce((total, stage) => total + board()[stage].length, 0)),
      };
    }),
    withMethods((store, loads = inject(NewestLoads)) => {
      let epoch = 0;
      let disposed = false;

      async function loadNow(newest: (error?: unknown) => Promise<boolean>) {
        if (disposed) return false;
        const mine = ++epoch;
        patchState(store, { ongoingLoading: true });
        try {
          const now = store.now();
          const query: TimelineQuery = {
            from: new Date(now.getTime() - boardWindowDays * 86400000).toISOString(),
            to: now.toISOString(),
            timezone: store.timezone(),
            groupBy: "ticket",
            repositories: store.selectedRepos() ?? [],
          };
          let page = await api<Timeline>("timeline", query);
          if (disposed || mine !== epoch) return newest();
          const rows = [...page.rows];
          query.snapshot = page.snapshot;
          while (page.nextOffset !== null) {
            if (disposed || mine !== epoch) return newest();
            page = await api<Timeline>("timeline", { ...query, offset: page.nextOffset });
            if (disposed || mine !== epoch) return newest();
            rows.push(...page.rows);
          }
          if (disposed || mine !== epoch) return newest();
          // The same snapshot keeps both reads consistent while agents keep logging.
          const unlinked = await api<UnlinkedPage>("ongoing/unlinked", {
            repositories: query.repositories,
            from: query.from,
            to: query.to,
            snapshot: query.snapshot,
          });
          if (disposed || mine !== epoch) return newest();
          patchState(store, {
            ongoing: rows,
            unlinked: unlinked.entries,
            unlinkedTruncated: unlinked.truncated,
            ongoingQuery: query,
            ongoingScope: JSON.stringify(query.repositories),
            ongoingLoading: false,
          });
          return true;
        } catch (error) {
          if (disposed || mine !== epoch) return newest(error);
          patchState(store, { ongoingLoading: false });
          loads.report(error);
          return false;
        }
      }

      function applyColumn(card: BoardCard, column: string[]): string[] {
        // Ranks of active changes outside the current repository selection stay; any other card that is not on the board loses its rank.
        const live = new Set<string>();
        for (const stage of stages) for (const item of store.fullBoard()[stage]) live.add(item.key);
        for (const change of store.catalog()?.changes ?? []) if (!change.archived) live.add("change:" + [...change.repositories].sort().join(",") + "/" + change.name);
        const order = pruneOrder(rankColumn(store.boardOrder(), column), live);
        patchState(store, { boardOrder: order });
        const shown = store.board()[card.stage];
        patchState(store, {
          boardAnnouncement: humanize(card.title) + " moved to position " + (shown.findIndex((item) => item.key === card.key) + 1) + " of " + shown.length + " in " + stageLabels[card.stage] + ".",
        });
        return order;
      }

      return {
        async loadOngoing(): Promise<boolean> {
          if (disposed) return false;
          return loads.run("ongoing", (newest) => loadNow(newest));
        },
        disposeOngoing() {
          if (disposed) return;
          disposed = true;
          epoch++;
          patchState(store, { ongoingLoading: false });
        },
        restoreBoardOrder(order: string[]) {
          patchState(store, { boardOrder: order.filter((key) => typeof key === "string").slice(0, orderLimit) });
        },
        fitBoardOrder(order: string[]) {
          patchState(store, { boardOrder: [...order] });
        },
        setBoardFilter(value: string) {
          patchState(store, { boardFilter: value });
        },
        setInboxScope(value: ReviewScope) {
          patchState(store, { inboxScope: value });
        },
        toggleExpanded(key: string) {
          const expanded = new Set(store.expandedCards());
          if (!expanded.delete(key)) expanded.add(key);
          patchState(store, { expandedCards: expanded });
        },
        isExpanded(key: string) {
          return store.expandedCards().has(key);
        },
        startBoardDrag(key: string, stage: Stage) {
          patchState(store, { dragged: { key, stage } });
        },
        setDropMark(value: { key: string; after: boolean } | null) {
          patchState(store, { dropMark: value });
        },
        endBoardDrag() {
          patchState(store, { dragged: null, dropMark: null });
        },
        moveBoardCard(key: string, action: MoveAction): string[] | null {
          const card = stages.flatMap((stage) => store.fullBoard()[stage]).find((item) => item.key === key);
          if (!card) return null;
          const column = store.fullBoard()[card.stage].map((item) => item.key);
          const visible = new Set(store.board()[card.stage].map((item) => item.key));
          const next = moveWithin(column, visible, card.key, action);
          if (!next) {
            patchState(store, { boardAnnouncement: humanize(card.title) + " is already " + (action === "down" ? "last" : "first") + " in " + stageLabels[card.stage] + "." });
            return null;
          }
          return applyColumn(card, next);
        },
        dropBoardCard(key: string): string[] | null {
          const dragged = store.dragged();
          const mark = store.dropMark();
          patchState(store, { dragged: null, dropMark: null });
          if (!dragged) return null;
          const column = store.fullBoard()[dragged.stage];
          const moved = column.find((item) => item.key === dragged.key);
          const target = column.find((item) => item.key === key);
          if (!moved || !target || target.stage !== dragged.stage) return null;
          const next = dropWithin(column.map((item) => item.key), dragged.key, key, mark?.key === key && mark.after);
          return next ? applyColumn(moved, next) : null;
        },
        quiet(card: BoardCard) {
          store.tick();
          return isQuiet(card, store.now(), store.timezone());
        },
        boardCardPresentation(key: string): BoardCardPresentation {
          return store.boardCardPresentations().get(key) ?? emptyCardPresentation;
        },
      };
    }),
    withHooks({ onDestroy(store) { store.disposeOngoing(); } }),
    withLiveRefresh({
      name: "journal-view",
      part: "view",
      scope: (store) => store.view() + ":" + JSON.stringify(store.selectedRepos()) + ":" + store.historyRangeKey(),
      run: (store) => store.view() === "history" ? store.loadHistory() : store.view() === "archive" ? Promise.resolve(true) : store.loadOngoing(),
    }),
  );
}
