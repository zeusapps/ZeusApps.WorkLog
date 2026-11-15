import { inject } from "@angular/core";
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
import { injectStoreSelf } from "./app-store";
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
 *
 * Contract:
 * - It is valid only in a slice that is composed into `AppStore`: the instance it resolves is the root `AppStore`.
 * - A part's scope and run execute against the injected instance (`injectStoreSelf`), never against the store under construction,
 *   so a spy installed on the instance reaches them. Each declared slot is filled once; a second part for it throws.
 * - A slice method that needs the spy-able instance (a recursive or re-entrant call that a spec may spy on) obtains it with
 *   `injectStoreSelf` too. Nothing else resolves the store-self token, so there is one lookup and one cast per use.
 * - The modules that take part in the `app-store` import cycle (`app-store`, the slices, `live-sync`, this file) keep every
 *   cross-reference inside a function body and keep feature factories as function declarations: a module-level use of an import
 *   from the cycle reads an uninitialized binding.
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
    withHooks((_store, liveSync = inject(LiveSyncService), view = injectStoreSelf<RefreshStore<Input>>()) => ({
      onInit() {
        // The instance is not complete while it is being created, so it is looked up when a part runs.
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
