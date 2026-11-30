import { CommonModule } from "@angular/common";
import { Component, DestroyRef, computed, inject, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { humanize } from "../api";
import { boardWindowDays, BoardCard, MoveAction, Stage } from "../board";
import { quietDays } from "../quiet";
import { changeKey, countByChange, groupReviews, updatedDocuments } from "../reviews";
import { TicketList } from "../components/ticket-list";
import { EditorPreset, ReadSummary, ReviewItem, ReviewList, Row, Insight, Change } from "../models";
import { AppStore } from "../state/app-store";
import type { ViewName } from "../state/with-view-state";
import { editorPresets, validEditor } from "../archive";

@Component({
  selector: "ongoing-view",
  standalone: true,
  imports: [CommonModule, FormsModule, TicketList],
  templateUrl: "./ongoing-view.html",
  styleUrl: "./ongoing-view.scss",
})
export class OngoingView {
  protected readonly store = inject(AppStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly inbox = input<ReviewList | null>(null);
  readonly readSummary = input<ReadSummary["entries"]>({});
  readonly editor = input<EditorPreset>("vscode");
  readonly editorChanged = output<EditorPreset>();
  readonly openReview = output<ReviewItem>();
  readonly openEditor = output<{ item: ReviewItem; line: number }>();
  readonly openChange = output<{ change: Change; path?: string }>();
  readonly selectCopies = output<{ copies: Change[]; path?: string }>();
  readonly openItem = output<{ item: Row | Insight; day?: string; direct?: boolean }>();
  readonly navigate = output<ViewName>();
  readonly rememberBoard = output<string[]>();

  readonly humanize = humanize;
  readonly quietDays = quietDays;
  readonly boardWindowDays = boardWindowDays;
  readonly boardStages: { stage: Stage; label: string; empty: string }[] = [
    { stage: "proposed", label: "Proposed", empty: "Nothing proposed" },
    { stage: "in_progress", label: "In progress", empty: "Nothing in progress" },
    { stage: "done", label: "Done", empty: "Nothing done yet" },
  ];
  readonly inboxScopes = [
    { value: "active" as const, label: "Active" },
    { value: "archived" as const, label: "Archived" },
    { value: "all" as const, label: "All" },
  ];
  readonly editorPresets = editorPresets;
  readonly activeChanges = this.store.activeChanges;
  readonly ongoing = this.store.ongoing;
  readonly fullBoard = this.store.fullBoard;
  readonly board = this.store.board;
  readonly boardTotal = this.store.boardTotal;
  readonly boardShown = this.store.boardShown;
  readonly boardFilter = this.store.boardFilter;
  readonly boardAnnouncement = this.store.boardAnnouncement;
  readonly dragged = this.store.dragged;
  readonly dropMark = this.store.dropMark;
  readonly unlinkedTruncated = this.store.unlinkedTruncated;
  readonly inboxScope = this.store.inboxScope;
  readonly reviewGroups = computed(() => groupReviews(this.inbox()?.items ?? [], this.inboxScope()));
  readonly reviewTotal = computed(() => this.reviewGroups().reduce((total, group) => total + group.count, 0));
  private readonly commentCounts = computed(() => countByChange(this.inbox()?.items ?? []));
  /** Decorations are keyed and built once as the board, inbox, or read summary inputs change. */
  readonly cardDecorations = computed(() => {
    const counts = this.commentCounts();
    const summary = this.readSummary();
    return new Map(Object.values(this.store.board()).flatMap((cards) => cards.map((card) => [card.key, {
      comments: card.copies.reduce((total, copy) => total + (counts.get(changeKey(copy.sourceId, copy.variant)) ?? 0), 0),
      updated: [...new Set(card.copies.flatMap((copy) => updatedDocuments(copy, summary)))],
    }] as const)));
  });

  setScope(scope: "active" | "archived" | "all") { this.store.setInboxScope(scope); }
  commentCount(change: Pick<Change, "sourceId" | "variant">) {
    return this.commentCounts().get(changeKey(change.sourceId, change.variant)) ?? 0;
  }
  setFilter(value: string) { this.store.setBoardFilter(value); }
  clearFilter() { this.store.setBoardFilter(""); }
  changeEditor(value: unknown) {
    this.editorChanged.emit(validEditor(value));
  }
  repositoryLabel(id: string) { return this.store.repositoryLabel(id); }
  sourceShort(id: string) { return this.store.sourceShort(id); }
  statusLabel(status: string) { return this.store.statusLabel(status); }
  formatDate(value: string) { return this.store.formatDate(value); }
  formatTime(value: string) { return this.store.formatTime(value); }
  quiet(card: BoardCard) { return this.store.quiet(card); }
  isExpanded(card: BoardCard) { return this.store.isExpanded(card.key); }
  toggleCard(card: BoardCard) { this.store.toggleExpanded(card.key); }

  openCard(card: BoardCard, path?: string) {
    const copies = path ? card.copies.filter((copy) => copy.documents.some((doc) => doc.path === path)) : card.copies;
    if (copies.length > 1) {
      this.selectCopies.emit({ copies, path });
    } else if (copies[0] ?? card.change) {
      this.openChange.emit({ change: copies[0] ?? card.change!, path });
    }
  }
  selectItem(item: Row | Insight, direct = false) { this.openItem.emit({ item, direct }); }

  moveCard(card: BoardCard, action: MoveAction) {
    const order = this.store.moveBoardCard(card.key, action);
    if (order) this.rememberBoard.emit(order);
    this.focusCard(card.key, action);
  }
  dragStart(card: BoardCard, event: DragEvent) {
    this.store.startBoardDrag(card.key, card.stage);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", card.key);
      const element = (event.target as Element | null)?.closest?.("[data-card-key]");
      if (element) event.dataTransfer.setDragImage(element, 12, 12);
    }
  }
  dragEnd() { this.store.endBoardDrag(); }
  dragOver(card: BoardCard, event: DragEvent) {
    const dragged = this.dragged();
    if (!dragged || dragged.stage !== card.stage) {
      if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    const box = (event.currentTarget as Element).getBoundingClientRect();
    this.store.setDropMark({ key: card.key, after: event.clientY > box.top + box.height / 2 });
  }
  dropOn(card: BoardCard, event: DragEvent): boolean {
    const dragged = this.dragged();
    if (!dragged || dragged.stage !== card.stage) {
      this.dragEnd();
      return false;
    }
    event.preventDefault();
    const order = this.store.dropBoardCard(card.key);
    if (!order) return false;
    this.rememberBoard.emit(order);
    return true;
  }
  private focusCard(key: string, action: MoveAction) {
    const epoch = this.store.navigationEpoch();
    setTimeout(() => {
      if (this.destroyRef.destroyed || this.store.navigationEpoch() !== epoch) return;
      const card = Array.from(document.querySelectorAll<HTMLElement>("[data-card-key]")).find((element) => element.dataset["cardKey"] === key);
      (card?.querySelector<HTMLElement>(`[data-move="${action}"]`) ?? card)?.focus();
    });
  }
}
