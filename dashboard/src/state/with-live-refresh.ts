import { inject, Injector } from "@angular/core";
import {
  EmptyFeatureResult,
  Prettify,
  SignalStoreFeature,
  SignalStoreFeatureResult,
  StateSignals,
  signalStoreFeature,
  type,
  withHooks,
} from "@ngrx/signals";
import { APP_STORE_SELF } from "./app-store";
import { LiveSyncService, RefreshContext } from "./live-sync";
import { RefreshJobName } from "./refresh-jobs";

/** What a refresh part sees of the store it belongs to. */
type RefreshStore<Input extends SignalStoreFeatureResult> = Prettify<
  StateSignals<Input["state"]> & Input["props"] & Input["methods"]
>;

/**
 * Attaches one part of a declared refresh job (`refreshJobs`) to live sync when the store is created.
 * The closures see the store instance that was injected, resolved at call time, so a method replaced on it (a spec's spy) is
 * the one the part runs.
 */
export function withLiveRefresh<Input extends SignalStoreFeatureResult>(config: {
  readonly name: RefreshJobName;
  readonly part: string;
  /** This part's segment of the job scope (see `RefreshRegistration`). */
  readonly scope?: (store: RefreshStore<Input>) => string | null;
  readonly run: (store: RefreshStore<Input>, context: RefreshContext) => Promise<boolean>;
}): SignalStoreFeature<Input, EmptyFeatureResult> {
  return signalStoreFeature(
    type<Input>(),
    withHooks((_store, liveSync = inject(LiveSyncService), injector = inject(Injector)) => ({
      onInit() {
        // The instance is not complete while it is being created, so it is looked up when a part runs.
        const view = () => injector.get(APP_STORE_SELF) as RefreshStore<Input>;
        const { scope } = config;
        liveSync.register({
          name: config.name,
          part: config.part,
          ...(scope ? { scope: () => scope(view()) } : {}),
          run: (context) => config.run(view(), context),
        });
      },
    })),
  ) as unknown as SignalStoreFeature<Input, EmptyFeatureResult>;
}
