import { Component, computed, inject, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { archiveEntries } from "../archive";
import { Change } from "../models";
import { changeKey } from "../reviews";
import { ActivityStore } from "../state/activity-store";
import { ArchiveState } from "../state/archive-state";
import { CatalogStore } from "../state/catalog-store";
import { DisplayFormat } from "../state/display-format";

/** The Archive view: archived changes of the selected repositories, newest first, with a local name filter. */
@Component({
  selector: "archive-view",
  standalone: true,
  imports: [FormsModule],
  templateUrl: "./archive-view.html",
  styleUrl: "./archive-view.scss",
})
export class ArchiveView {
  private readonly catalogStore = inject(CatalogStore);
  private readonly activityStore = inject(ActivityStore);
  private readonly format = inject(DisplayFormat);

  /** Open review comments per change, keyed by `changeKey`. */
  readonly commentCounts = input<ReadonlyMap<string, number>>(new Map());
  /** A change, or one of its documents, was chosen. */
  readonly open = output<{ change: Change; path?: string }>();

  /** Case-insensitive name filter. */
  readonly archiveFilter = inject(ArchiveState).filter;
  readonly archiveList = computed(() =>
    archiveEntries(
      this.catalogStore.catalog()?.changes ?? [],
      (repositories) => this.catalogStore.inScope(repositories),
      this.archiveFilter(),
      this.activityStore.activity(),
    ),
  );

  commentCount(change: Change) {
    return this.commentCounts().get(changeKey(change.sourceId, change.variant)) ?? 0;
  }
  openChange(change: Change, path?: string) {
    this.open.emit(path === undefined ? { change } : { change, path });
  }
  repositoryLabel(id: string) {
    return this.catalogStore.repositoryLabel(id);
  }
  sourceShort(id: string) {
    return this.catalogStore.sourceShort(id);
  }
  statusLabel(status: string) {
    return this.format.statusLabel(status);
  }
  formatDate(value: string) {
    return this.format.formatDate(value);
  }
}
