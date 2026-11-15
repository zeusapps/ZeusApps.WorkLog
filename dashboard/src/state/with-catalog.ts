import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { Catalog } from "../models";

/** The loaded catalog and the repository selection, with the labels derived from them. */
export function withCatalog() {
  return signalStoreFeature(
    withState({
      catalog: null as Catalog | null,
      /** The selected repository ids; null means every repository. */
      selectedRepos: null as string[] | null,
    }),
    withMethods((store) => {
      const sourceLabel = (id: string) =>
        store.catalog()?.sources.find((s) => s.id === id)?.location ?? "Unavailable source";
      return {
        catalogLoaded(catalog: Catalog | null) {
          patchState(store, { catalog });
        },
        selectRepositories(ids: string[] | null) {
          patchState(store, { selectedRepos: ids });
        },
        /** Whether a change in these repositories belongs to the current repository selection. */
        inScope(repositories: string[]) {
          const selected = store.selectedRepos();
          return selected === null || repositories.some((r) => selected.includes(r));
        },
        repositoryLabel(id: string) {
          return store.catalog()?.repositories.find((r) => r.id === id)?.label ?? id;
        },
        sourceLabel,
        sourceShort(id: string) {
          return sourceLabel(id).split(/[\\/]/).at(-1) ?? sourceLabel(id);
        },
      };
    }),
  );
}
