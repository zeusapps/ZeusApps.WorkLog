import { Component, computed, inject, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { archiveEntries } from "../archive";
import { Change } from "../models";
import { changeKey } from "../reviews";
import { AppStore } from "../state/app-store";
import { ArchiveState } from "../state/archive-state";

/** The Archive view: archived changes of the selected repositories, newest first, with a local name filter. */
@Component({
  selector: "archive-view",
  standalone: true,
  imports: [FormsModule],
  templateUrl: "./archive-view.html",
  styleUrl: "./archive-view.scss",
})
export class ArchiveView {
  private readonly store = inject(AppStore);

  /** Open review comments per change, keyed by `changeKey`. */
  readonly commentCounts = input<ReadonlyMap<string, number>>(new Map());
  /** A change, or one of its documents, was chosen. */
  readonly open = output<{ change: Change; path?: string }>();

  /** Case-insensitive name filter. */
  readonly archiveFilter = inject(ArchiveState).filter;
  readonly archiveList = computed(() =>
    archiveEntries(
      this.store.catalog()?.changes ?? [],
      (repositories) => this.store.inScope(repositories),
      this.archiveFilter(),
      this.store.activity(),
    ),
  );

  commentCount(change: Change) {
    return this.commentCounts().get(changeKey(change.sourceId, change.variant)) ?? 0;
  }
  openChange(change: Change, path?: string) {
    this.open.emit(path === undefined ? { change } : { change, path });
  }
  repositoryLabel(id: string) {
    return this.store.repositoryLabel(id);
  }
  sourceShort(id: string) {
    return this.store.sourceShort(id);
  }
  statusLabel(status: string) {
    return this.store.statusLabel(status);
  }
  formatDate(value: string) {
    return this.store.formatDate(value);
  }
}
