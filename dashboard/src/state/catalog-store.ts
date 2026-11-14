import { Injectable, signal } from "@angular/core";
import { Catalog } from "../models";

/** The loaded catalog and the repository selection, with the labels derived from them. */
@Injectable({ providedIn: "root" })
export class CatalogStore {
  readonly catalog = signal<Catalog | null>(null);
  /** The selected repository ids; null means every repository. */
  readonly selectedRepos = signal<string[] | null>(null);

  /** Whether a change in these repositories belongs to the current repository selection. */
  inScope(repositories: string[]) {
    return (
      this.selectedRepos() === null ||
      repositories.some((r) => this.selectedRepos()!.includes(r))
    );
  }

  repositoryLabel(id: string) {
    return this.catalog()?.repositories.find((r) => r.id === id)?.label ?? id;
  }

  sourceLabel(id: string) {
    return (
      this.catalog()?.sources.find((s) => s.id === id)?.location ??
      "Unavailable source"
    );
  }

  sourceShort(id: string) {
    return this.sourceLabel(id).split(/[\\/]/).at(-1) ?? this.sourceLabel(id);
  }
}
