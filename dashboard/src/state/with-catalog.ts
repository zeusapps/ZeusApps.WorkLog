import { computed, inject } from "@angular/core";
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from "@ngrx/signals";
import { api } from "../api";
import { Catalog } from "../models";
import { repositoryColorKey, RepositoryPaletteKey } from "../repository-colors";
import { injectStoreSelf } from "./app-store";
import { NewestLoads } from "./newest-loads";

export interface RepositoryPresentation {
  id: string;
  label: string;
  color: RepositoryPaletteKey | null;
}

type CatalogOwner = {
  sessionDisposed(): boolean;
  reportError(error: unknown): void;
};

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
    withMethods((store, loads = inject(NewestLoads), current = injectStoreSelf<CatalogOwner>()) => {
      let catalogEpoch = 0;
      const sourceLabel = (id: string) =>
        store.catalog()?.sources.find((s) => s.id === id)?.location ?? "Unavailable source";
      return {
        catalogLoaded(catalog: Catalog | null) {
          patchState(store, { catalog });
        },
        async refreshCatalog(): Promise<boolean> {
          if (current().sessionDisposed()) return false;
          const epoch = ++catalogEpoch;
          return loads.run("catalog", async (newest) => {
            try {
              const catalog = await api<Catalog>("catalog");
              if (current().sessionDisposed()) return false;
              if (epoch !== catalogEpoch) return newest();
              patchState(store, { catalog });
              return true;
            } catch (error) {
              if (current().sessionDisposed()) return false;
              if (epoch !== catalogEpoch) return newest(error);
              loads.report(error);
              return false;
            }
          });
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
