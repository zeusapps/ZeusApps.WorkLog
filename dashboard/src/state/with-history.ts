import { computed, inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withHooks, withMethods, withState } from "@ngrx/signals";
import { addDays, api, ApiError, boundary, localDate } from "../api";
import { defaultRange, effectiveRange, HistoryRange, normalizeRange, validDate, validTimezone } from "../range";
import { Preferences, Row, Timeline, TimelineQuery } from "../models";
import { NewestLoads } from "./newest-loads";
import { ViewName } from "./with-view-state";
import { injectStoreSelf } from "./app-store";

type HistorySession = { sessionDisposed(): boolean };

/** History's persistent-view state. Search remains application-wide and has its own owner. */
export function withHistory() {
  return signalStoreFeature(
    {
      state: type<{ selectedRepos: string[] | null; timezone: string; view: ViewName; navigationEpoch: number; tick: number }>(),
      methods: type<{ now(): Date; setTimezone(zone: string): void; day(value: string): string; repositoryLabel(id: string): string }>(),
    },
    withState({
      historyTimeline: null as Timeline | null,
      historyLoading: false,
      historyQuery: null as TimelineQuery | null,
      historyFrom: "",
      historyTo: "",
      historyFromInput: "",
      historyToInput: "",
      historyTimezoneInput: "UTC",
      historyRange: { ...defaultRange } as HistoryRange,
      historyFocusedDay: null as string | null,
      historyRangeError: "",
      historyTimezoneError: "",
      historyTicketInput: "",
      historyTicket: "",
      historyGroupBy: "ticket",
      historyScale: "day",
      historyEvaluatedDate: "",
      historyRememberedTimezone: null as string | null,
    }),
    withComputed((store) => ({
      historyRangeLabel: computed(() => {
        const range = store.historyRange();
        return range.kind === "relative" ? "last " + range.days + " days" : range.from + " to " + range.to;
      }),
      historySelectedRepoLabel: computed(() => {
        const selected = store.selectedRepos();
        if (selected === null) return "All repositories";
        return selected.length === 1 ? store.repositoryLabel(selected[0]) : selected.length + " repositories";
      }),
    })),
    withMethods((store, loads = inject(NewestLoads), current = injectStoreSelf<HistorySession>()) => {
      let epoch = 0;
      let restoreEpoch = 0;
      let morePending = false;

      function query(): TimelineQuery {
        return {
          from: boundary(store.historyFrom(), store.timezone()),
          to: boundary(addDays(store.historyTo(), 1), store.timezone()),
          timezone: store.timezone(),
          groupBy: store.historyGroupBy(),
          repositories: store.selectedRepos() ?? [],
          ...(store.historyTicket() ? { ticket: store.historyTicket() } : {}),
        };
      }

      function scope(value: TimelineQuery | null) {
        return value ? JSON.stringify([value.from, value.to, value.timezone, value.groupBy, value.repositories, value.ticket ?? ""]) : "";
      }

      function evaluate() {
        const zone = store.timezone();
        const now = store.now();
        const evaluatedDate = localDate(now, zone);
        const focus = store.historyFocusedDay();
        const effective = focus ? { from: focus, to: focus } : effectiveRange(store.historyRange(), zone, now);
        patchState(store, {
          historyEvaluatedDate: evaluatedDate,
          historyFrom: effective.from,
          historyTo: effective.to,
          historyFromInput: effective.from,
          historyToInput: effective.to,
          historyRangeError: "",
        });
      }

      async function serverAcceptsTimezone(zone: string): Promise<boolean> {
        const today = localDate(store.now(), zone);
        try {
          await api<Timeline>("timeline", {
            from: boundary(today, zone), to: boundary(addDays(today, 1), zone), timezone: zone,
            groupBy: "ticket", repositories: store.selectedRepos() ?? [],
          });
          return true;
        } catch (error) {
          if (error instanceof ApiError && error.status === 400 && error.message === "Unknown reporting timezone.") return false;
          throw error;
        }
      }

      return {
        /** The live refresh key is deliberately a method: its clock value is read at comparison time. */
        historyRangeKey() {
          return [store.historyFrom(), store.historyTo(), store.timezone(), store.historyTicket(), store.historyGroupBy(), store.historyFocusedDay()].join("|");
        },
        historyPresetSelected(days: 7 | 30 | 90) {
          const range = store.historyRange();
          return range.kind === "relative" && range.days === days && !store.historyFocusedDay();
        },
        historyCustomSelected() {
          return store.historyRange().kind === "custom" && !store.historyFocusedDay();
        },
        historyRangeDays() {
          return Math.max(1, Math.round((Date.parse(addDays(store.historyTo(), 1)) - Date.parse(store.historyFrom())) / 86400000));
        },
        historyTimelineWidth() {
          const days = this.historyRangeDays();
          return Math.max(640, days * (store.historyScale() === "day" ? 28 : store.historyScale() === "week" ? 12 : 5));
        },
        historyTicks() {
          const days = this.historyRangeDays();
          const step = store.historyScale() === "day" ? Math.max(1, Math.ceil(days / 45)) : store.historyScale() === "week" ? 7 : 30;
          const values: { date: string; left: number; label: string }[] = [];
          for (let i = 0; i < days; i += step) {
            const date = addDays(store.historyFrom(), i);
            values.push({
              date,
              left: (i / days) * 100,
              label: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")),
            });
          }
          return values;
        },
        historyPosition(date: string) {
          const days = this.historyRangeDays();
          const start = Date.parse(store.historyFrom() + "T00:00:00Z");
          return Math.max(0, Math.min(100, ((Date.parse(date.slice(0, 10) + "T12:00:00Z") - start) / (days * 86400000)) * 100));
        },
        historySpanLeft(row: Row) {
          const days = this.historyRangeDays();
          return Math.max(0, (((Date.parse(store.day(row.firstAt) + "T00:00:00Z") - Date.parse(store.historyFrom() + "T00:00:00Z")) / 86400000 + 0.5) / days) * 100);
        },
        historySpanWidth(row: Row) {
          return Math.max(0.2, this.historyPosition(store.day(row.lastAt)) - this.historySpanLeft(row));
        },
        historyPreference(): NonNullable<Preferences["history"]> {
          const value: NonNullable<Preferences["history"]> = {
            range: store.historyRange(), groupBy: store.historyGroupBy(), scale: store.historyScale(),
          };
          if (store.historyTicket()) value.ticket = store.historyTicket();
          if (store.historyRememberedTimezone()) value.timezone = store.historyRememberedTimezone()!;
          return value;
        },
        restoreHistory(preferences: Preferences["history"] | undefined, configuredTimezone: string): Promise<void> {
          const mine = ++restoreEpoch;
          return (async () => {
            const savedZone = validTimezone(preferences?.timezone) &&
              (preferences!.timezone === configuredTimezone || await serverAcceptsTimezone(preferences!.timezone!).catch(() => true))
              ? preferences!.timezone!
              : undefined;
            if (mine !== restoreEpoch || current().sessionDisposed()) return;
            store.setTimezone(savedZone ?? configuredTimezone);
            patchState(store, {
              historyRememberedTimezone: savedZone ?? null,
              historyTimezoneInput: savedZone ?? configuredTimezone,
              historyGroupBy: preferences?.groupBy ?? "ticket",
              historyTicket: preferences?.ticket?.trim() ?? "",
              historyTicketInput: preferences?.ticket?.trim() ?? "",
              historyScale: preferences?.scale ?? "day",
              // A legacy saved explicit range with no kind normalizes to the default relative range.
              historyRange: normalizeRange(preferences?.range),
            });
            evaluate();
          })();
        },
        evaluateHistory: evaluate,
        setHistoryFromInput(value: string) { patchState(store, { historyFromInput: value }); },
        setHistoryToInput(value: string) { patchState(store, { historyToInput: value }); },
        setHistoryTicketInput(value: string) { patchState(store, { historyTicketInput: value }); },
        setHistoryTimezoneInput(value: string) { patchState(store, { historyTimezoneInput: value }); },
        setHistoryGroupBy(value: string) { patchState(store, { historyGroupBy: value }); },
        setHistoryScale(value: string) { patchState(store, { historyScale: value }); },
        historyTicketChanged(): boolean {
          const value = store.historyTicketInput().trim();
          patchState(store, { historyTicketInput: value });
          if (value === store.historyTicket()) return false;
          patchState(store, { historyTicket: value });
          return true;
        },
        clearHistoryTicket() { patchState(store, { historyTicket: "", historyTicketInput: "" }); },
        selectHistoryPreset(days: 7 | 30 | 90) {
          patchState(store, { historyRange: { kind: "relative", days }, historyFocusedDay: null });
          evaluate();
        },
        acceptHistoryDates(): boolean {
          const from = store.historyFromInput(), to = store.historyToInput();
          if (!validDate(from) || !validDate(to)) {
            patchState(store, { historyRangeError: "Enter both a From and a Through date." });
            return false;
          }
          if (from > to) {
            patchState(store, { historyRangeError: "From must not be after Through." });
            return false;
          }
          patchState(store, { historyRange: { kind: "custom", from, to }, historyFocusedDay: null });
          evaluate();
          return true;
        },
        async acceptHistoryTimezone(): Promise<boolean> {
          const zone = store.historyTimezoneInput().trim();
          if (!validTimezone(zone)) {
            patchState(store, { historyTimezoneError: "This browser does not know the timezone “" + zone + "”. Use a name such as Europe/Warsaw." });
            return false;
          }
          if (zone !== store.timezone()) {
            let accepted: boolean;
            try { accepted = await serverAcceptsTimezone(zone); }
            catch (error) { loads.report(error); return false; }
            if (!accepted) {
              patchState(store, { historyTimezoneError: "The server does not accept the timezone “" + zone + "”. Use a name such as Europe/Warsaw." });
              return false;
            }
          }
          patchState(store, { historyTimezoneError: "", historyRememberedTimezone: zone, historyTimezoneInput: zone });
          store.setTimezone(zone);
          evaluate();
          return true;
        },
        focusHistoryDay(date: string) { patchState(store, { historyFocusedDay: date }); evaluate(); },
        clearHistoryDayFocus() { patchState(store, { historyFocusedDay: null }); evaluate(); },
        async loadHistory(more = false): Promise<boolean> {
          return loads.run(more ? "history-more" : "history", (newest) => loadHistoryNow(newest, more));
        },
        invalidateHistoryLoads() { epoch++; restoreEpoch++; morePending = false; patchState(store, { historyLoading: false }); },
      };

      async function loadHistoryNow(newest: (error?: unknown) => Promise<boolean>, more: boolean): Promise<boolean> {
        const mine = ++epoch;
        patchState(store, { historyLoading: true });
        loads.clearError();
        let reissue = false;
        try {
          if (more && store.historyQuery()) {
            morePending = true;
            const prior = store.historyTimeline();
            const query = { ...store.historyQuery()!, snapshot: prior?.snapshot, offset: prior?.nextOffset ?? 0 };
            const page = await api<Timeline>("timeline", query);
            if (mine !== epoch) return newest();
            page.rows = [...(store.historyTimeline()?.rows ?? []), ...page.rows];
            patchState(store, { historyQuery: { ...query, snapshot: page.snapshot, offset: 0 }, historyTimeline: page });
            morePending = false;
            return true;
          }
          const nextQuery = query();
          const previousQuery = store.historyQuery();
          const sameScope = scope(nextQuery) === scope(previousQuery);
          const wanted = sameScope ? (store.historyTimeline()?.rows.length ?? 0) : 0;
          if (!sameScope) morePending = false;
          reissue = morePending;
          let page = await api<Timeline>("timeline", nextQuery);
          if (mine !== epoch) return newest();
          const rows = [...page.rows];
          const snapshot = page.snapshot;
          while (rows.length < wanted && page.nextOffset !== null) {
            page = await api<Timeline>("timeline", { ...nextQuery, snapshot, offset: page.nextOffset });
            if (mine !== epoch) return newest();
            rows.push(...page.rows);
          }
          page.rows = rows;
          patchState(store, { historyQuery: { ...nextQuery, snapshot, offset: 0 }, historyTimeline: page });
          if (reissue) morePending = false;
          reissue = reissue && page.nextOffset !== null;
        } catch (error) {
          if (mine !== epoch) return newest(error);
          morePending = false;
          loads.report(error);
          return false;
        } finally {
          if (mine === epoch) patchState(store, { historyLoading: false });
        }
        if (reissue) void loads.run("history-more", (newest) => loadHistoryNow(newest, true));
        return true;
      }
    }),
    withHooks({ onDestroy(store) { store.invalidateHistoryLoads(); } }),
  );
}
