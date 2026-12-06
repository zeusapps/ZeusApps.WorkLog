import { inject } from "@angular/core";
import { patchState, signalStoreFeature, type, withHooks, withMethods, withState } from "@ngrx/signals";
import { ApiError } from "../api";
import { LiveSyncHost, LiveSyncService } from "./live-sync";
import { NewestLoads } from "./newest-loads";
import { injectStoreSelf } from "./app-store";

/** Browser work that still belongs to the shell while its reader moves into the store. */
export interface SessionShellAdapter {
  authorizationLost(): void;
  dispose(): void;
}

type SessionStore = {
  error: import("@angular/core").Signal<string>;
  notice: import("@angular/core").Signal<string>;
  clearNotice(): void;
  reportError(error: unknown): void;
  clearError(): void;
  authorizationLost(): void;
  authorizationRestored(): void;
  sessionDisposed(): boolean;
  disposeSession(): void;
};

/** Application-lifetime reporting and the single host for authorization, loading and live updates. */
export function withSession() {
  return signalStoreFeature(
    {
      methods: type<{
        clearNotice(): void;
      }>(),
    },
    withState({
      error: "",
      sessionIsDisposed: false,
      ready: false,
      startupRetrying: false,
      versionLabel: "",
    }),
    withMethods((store, liveSync = inject(LiveSyncService)) => {
      let shellAdapter: SessionShellAdapter | undefined;
      let disposed = false;

      return {
        registerSessionShell(adapter: SessionShellAdapter) {
          if (shellAdapter) throw new Error("Session shell is already registered.");
          shellAdapter = adapter;
        },
        reportError(error: unknown) {
          if (error instanceof ApiError && error.status === 401) liveSync.invalidateAuthorization();
          patchState(store, { error: error instanceof Error ? error.message : String(error) });
        },
        authorizationLost() {
          shellAdapter?.authorizationLost();
        },
        authorizationRestored() {
          patchState(store, { error: "" });
          store.clearNotice();
        },
        clearError() {
          patchState(store, { error: "" });
        },
        setReady(ready: boolean) { patchState(store, { ready }); },
        setStartupRetrying(startupRetrying: boolean) { patchState(store, { startupRetrying }); },
        setVersionLabel(versionLabel: string) { patchState(store, { versionLabel }); },
        sessionDisposed() {
          return disposed;
        },
        disposeSession() {
          if (disposed) return;
          disposed = true;
          patchState(store, { sessionIsDisposed: true });
          shellAdapter?.dispose();
          liveSync.destroy();
        },
      };
    }),
    withHooks((store, liveSync = inject(LiveSyncService), newestLoads = inject(NewestLoads), current = injectStoreSelf<SessionStore>()) => ({
      onInit() {
        const host: LiveSyncHost = {
          report: (error) => current().reportError(error),
          authorizationLost: () => current().authorizationLost(),
          authorizationRestored: () => current().authorizationRestored(),
        };
        liveSync.attach(host);
        newestLoads.configure({
          report: host.report,
          clearError: () => current().clearError(),
          isDisposed: () => store.sessionIsDisposed(),
        });
      },
      onDestroy() {
        store.disposeSession();
      },
    })),
  );
}
