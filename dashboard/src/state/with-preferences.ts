import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withHooks, withMethods, withState } from "@ngrx/signals";
import { ApiError, api } from "../api";
import { fitOrder } from "../board";
import { EditorPreset, Preferences } from "../models";
import { touchRecent } from "../range";
import { validEditor } from "../archive";

export const positionLimit = 100;
export const documentLimit = 200;
/** 60 KiB: the server counts some characters as six-byte JSON escapes. */
export const preferencesByteLimit = 61440;

export interface PreferencesShellAdapter {
  ready(): boolean;
  routeToSave(): string;
}

/** The single owner for remembered dashboard preferences and their explicit persistence policy. */
export function withPreferences() {
  return signalStoreFeature(
    {
      state: type<{
        selectedRepos: string[] | null;
        boardOrder: string[];
        dailyFormat: "text" | "markdown";
        dailyLinks: boolean;
      }>(),
      methods: type<{
        historyPreference(): Preferences["history"];
        fitBoardOrder(order: string[]): void;
        reportError(error: unknown): void;
      }>(),
    },
    withState({
      preferences: { schemaVersion: 1 } as Preferences,
      theme: "dark" as "dark" | "light",
      editor: "vscode" as EditorPreset,
      preferencesNotice: "",
    }),
    withMethods((store) => {
      let shellAdapter: PreferencesShellAdapter | undefined;
      let noticeShown = false;
      let lastSaved = "";
      let saveTimer: ReturnType<typeof setTimeout> | undefined;

      async function persistPreferences() {
        if (!shellAdapter?.ready()) return;
        const selected = store.selectedRepos();
        let preferences: Preferences = {
          ...store.preferences(),
          schemaVersion: 1,
          repositories: selected,
          history: store.historyPreference(),
          lastRoute: routeToSave(shellAdapter.routeToSave()),
        };
        const order = store.boardOrder();
        if (order?.length) {
          const bytes = (value: readonly string[]) => new TextEncoder().encode(
            JSON.stringify({ ...preferences, board: { ...preferences.board, order: value } }),
          ).length;
          const fitted = fitOrder(order, bytes, preferencesByteLimit);
          if (fitted.length !== order.length) {
            preferences = { ...preferences, board: { ...preferences.board, order: fitted } };
            store.fitBoardOrder(fitted);
          }
        }
        patchState(store, { preferences });
        const body = JSON.stringify(preferences);
        if (body === lastSaved) return;
        try {
          await api("state", preferences, "PUT");
          lastSaved = body;
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            store.reportError(error);
            return;
          }
          if (noticeShown) return;
          noticeShown = true;
          patchState(store, {
            preferencesNotice: "Preferences could not be saved" +
              (error instanceof Error && error.message ? " (" + error.message + ")" : "") +
              ". Your current view is unaffected.",
          });
        }
      }

      return {
        registerPreferencesShell(adapter: PreferencesShellAdapter) {
          if (shellAdapter) throw new Error("Preferences shell is already registered.");
          shellAdapter = adapter;
        },
        restorePreferences(preferences: Preferences) {
          patchState(store, {
            preferences,
            theme: preferences.theme === "light" ? "light" : "dark",
            editor: validEditor(preferences.editor),
          });
        },
        setThemePreference(theme: "dark" | "light") {
          patchState(store, { theme, preferences: { ...store.preferences(), theme } });
        },
        setEditorPreference(value: unknown) {
          const editor = validEditor(value);
          patchState(store, { editor, preferences: { ...store.preferences(), editor } });
        },
        setDailyPreference(daily: NonNullable<Preferences["daily"]>) {
          patchState(store, { preferences: { ...store.preferences(), daily } });
        },
        setBoardPreference(order: string[]) {
          const current = store.preferences();
          patchState(store, { preferences: { ...current, board: { ...current.board, order } } });
        },
        rememberDocumentSelection(key: string, path: string) {
          const preferences = structuredClone(store.preferences());
          preferences.documents ??= {};
          touchRecent(preferences.documents, key, path, documentLimit);
          patchState(store, { preferences });
        },
        rememberDocumentPosition(key: string, top: number) {
          const preferences = structuredClone(store.preferences());
          preferences.positions ??= {};
          touchRecent(preferences.positions, key, top, positionLimit);
          patchState(store, { preferences });
        },
        useDocumentPosition(key: string) {
          const preferences = structuredClone(store.preferences());
          const position = preferences.positions?.[key];
          if (position !== undefined) {
            touchRecent(preferences.positions!, key, position, positionLimit);
            patchState(store, { preferences });
          }
        },
        dismissPreferencesNotice() {
          patchState(store, { preferencesNotice: "" });
        },
        destroyPreferences() {
          clearTimeout(saveTimer);
          saveTimer = undefined;
        },
        rememberPreferences(delay = 350) {
          if (!shellAdapter?.ready()) return;
          clearTimeout(saveTimer);
          saveTimer = setTimeout(() => void persistPreferences(), delay);
        },
        persistPreferences,
      };
    }),
    withHooks((store) => ({
      onDestroy() {
        store.destroyPreferences();
      },
    })),
  );
}

function routeToSave(route: string) {
  try {
    const url = new URL(route, "http://worklog.local");
    if (url.pathname !== "/daily") return route;
    url.searchParams.delete("day");
    return url.pathname + url.search;
  } catch {
    return route;
  }
}
