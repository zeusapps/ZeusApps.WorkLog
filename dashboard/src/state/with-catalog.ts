import { computed } from "@angular/core";
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from "@ngrx/signals";
import { Catalog } from "../models";
import { repositoryColorKey, RepositoryPaletteKey } from "../repository-colors";

export interface RepositoryPresentation {
  id: string;
  label: string;
  color: RepositoryPaletteKey | null;
}

/** The loaded catalog and the repository selection, with the labels derived from them. */
export function withCatalog() {
  return signalStoreFeature(
    withState({
      catalog: null as Catalog | null,
      /** The selected repository ids; null means every repository. */
      selectedRepos: null as string[] | null,
    }),
    withComputed((store) => ({
      /** Catalog-derived labels and palette identities, rebuilt only when the catalog changes. */
      repositoryPresentations: computed(() => new Map(
        (store.catalog()?.repositories ?? []).map((repository) => [repository.id, {
          id: repository.id,
          label: repository.label,
          color: repositoryColorKey(repository.id),
        }]),
      )),
    })),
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
          return store.repositoryPresentations().get(id)?.label ?? id;
        },
        repositoryPresentation(id: string): RepositoryPresentation {
          return store.repositoryPresentations().get(id) ?? { id, label: id, color: repositoryColorKey(id) };
        },
        sourceLabel,
        sourceShort(id: string) {
          return sourceLabel(id).split(/[\\/]/).at(-1) ?? sourceLabel(id);
        },
      };
    }),
  );
}
