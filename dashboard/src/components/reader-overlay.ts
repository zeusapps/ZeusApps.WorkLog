import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnDestroy, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NavigationEnd, Router } from "@angular/router";
import { DomSanitizer } from "@angular/platform-browser";
import { ApiError, api, humanize } from "../api";
import { editorLabel, editorPresets, firstVisibleLine, sourceLineAfter } from "../archive";
import { changeStops, ReadMarks, sourceSegments } from "../diff";
import { Review } from "../markdown";
import { Change, ReviewItem } from "../models";
import { AppStore } from "../state/app-store";
import { LiveSyncService } from "../state/live-sync";
import { ReaderBaselineCapture, ReaderBaselinePresentation, ReaderFocusKey, ReaderLoadCapture, ReaderLoadPresentation, ReaderPresentationBridge } from "../state/with-reader";
import { updatedDocuments } from "../reviews";
import { openAddress } from "../external-link";

const scrollSaveDelay = 1000;

function captureReaderFocus(pane: HTMLElement | null): ReaderFocusKey | null {
  const active = document.activeElement;
  if (!pane || !(active instanceof HTMLElement) || !pane.contains(active)) return null;
  const review = active.closest<HTMLElement>("[data-review-line]");
  if (review?.dataset["reviewLine"]) return { reviewLine: review.dataset["reviewLine"] };
  const block = active.closest<HTMLElement>("[data-start]");
  if (block?.dataset["start"]) return { start: block.dataset["start"] };
  return active.id ? { id: active.id } : null;
}

function restoreReaderFocus(pane: HTMLElement | null, key: ReaderFocusKey | null) {
  if (!pane || !key) return;
  let target: HTMLElement | null = null;
  if (key.reviewLine) target = pane.querySelector(`[data-review-line="${Number(key.reviewLine)}"]`);
  else if (key.start) target = pane.querySelector(`[data-start="${Number(key.start)}"]`);
  else if (key.id) target = Array.from(pane.querySelectorAll<HTMLElement>("[id]")).find((element) => element.id === key.id) ?? null;
  target?.focus({ preventScroll: true });
}

@Component({
  selector: "reader-overlay",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./reader-overlay.html",
  styleUrl: "./reader-overlay.scss",
  host: { class: "reader-overlay-host" },
})
export class ReaderOverlay implements OnDestroy {
  readonly store = inject(AppStore);
  private readonly router = inject(Router);
  private readonly liveSync = inject(LiveSyncService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly host = inject(ElementRef) as ElementRef<HTMLElement>;
  private readonly bridgeTimers = new Map<number, () => void>();
  private readonly bridgeElements = new Map<string, HTMLElement>();
  private bridgeToken = 0;
  private readonly bridge: ReaderPresentationBridge;

  readonly catalog = this.store.catalog;
  readonly view = this.store.view;
  readonly preferences = this.store.preferences;
  readonly selectedChange = this.store.selectedChange;
  readonly documentFilter = this.store.documentFilter;
  readonly mobileDocumentNavigationOpen = this.store.mobileDocumentNavigationOpen;
  readonly copies = this.store.copies;
  readonly copyPath = this.store.copyPath;
  readonly document = this.store.document;
  readonly html = this.store.html;
  readonly headings = this.store.headings;
  readonly reviews = this.store.reviews;
  readonly readerComments = this.store.readerComments;
  readonly sourceParts = this.store.sourceParts;
  readonly documentNavigationGroups = this.store.documentNavigationGroups;
  readonly missingDocuments = this.store.missingDocuments;
  readonly documentLoading = this.store.documentLoading;
  readonly baseline = this.store.baseline;
  readonly readMarks = this.store.readMarks;
  readonly removedComments = this.store.removedComments;
  readonly changeCount = this.store.changeCount;
  readonly changePosition = this.store.changePosition;
  readonly editingReview = this.store.editingReview;
  readonly deletingReview = this.store.deletingReview;
  readonly sourceView = this.store.sourceView;
  readonly selection = this.store.selection;
  readonly comment = this.store.comment;
  readonly commentStatus = this.store.commentStatus;
  readonly saving = this.store.saving;
  readonly editor = this.store.editor;
  readonly readerCopyFallback = this.store.readerCopyFallback;
  readonly notice = this.store.notice;
  readonly liveStatus = this.liveSync.liveStatus;
  readonly presentedLiveStatus = this.liveSync.presentedLiveStatus;
  readonly lastSuccessfulRefresh = this.liveSync.lastSuccessfulRefresh;
  readonly liveRetrying = signal(false);
  readonly humanize = humanize;
  readonly editorPresets = editorPresets;
  readonly editorLabel = editorLabel;

  constructor() {
    this.bridge = this.createPresentationBridge();
    this.store.attachReaderPresentation(this.bridge);
  }

  get retainedFocusCaptureCount() { return this.bridgeElements.size; }

  ngOnDestroy() {
    this.store.detachReaderPresentation();
  }

  presentedLabel() {
    const status = this.presentedLiveStatus();
    return status === "live" ? "Live" : status === "connecting" ? "Connecting…" : status === "reconnecting" ? "Reconnecting" : "Updates paused";
  }

  lastRefreshLabel() {
    const value = this.lastSuccessfulRefresh();
    return value ? "Last successful refresh " + this.store.formatDateTime(value) : "No successful live refresh yet";
  }

  liveIndicatorLabel() { return this.presentedLabel() + " · " + this.lastRefreshLabel(); }

  changeStatus(marks: ReadMarks) {
    if (marks.incomplete) return "Comparison is incomplete; individual passages are not marked. Use Next change to review this document.";
    const count = this.changeCount();
    return this.changePosition() ? "Change " + this.changePosition() + " of " + count : count + (count === 1 ? " change" : " changes");
  }

  trackCopy(_index: number, change: Change) { return change.sourceId + ":" + (change.variant ?? ""); }
  sourceLabel(id: string) { return this.store.sourceLabel(id); }

  async openChange(change: Change, path?: string, anchor?: string) {
    this.store.clearReaderCopies();
    const same = this.catalog()?.changes.filter((candidate) => candidate.sourceId === change.sourceId
      && (candidate.name === change.name || candidate.directoryName === change.name)) ?? [];
    const remembered = this.preferences().documents?.[change.sourceId + ":" + change.name];
    const file = path ?? (remembered && change.documents.some((item) => item.path === remembered)
      ? remembered : change.documents[0]?.path);
    if (!file) {
      this.store.notify("This change has no readable Markdown documents.");
      return;
    }
    await this.router.navigate(["/" + this.view()], { queryParams: {
      source: change.sourceId,
      change: change.name,
      doc: file,
      anchor: anchor ?? null,
      variant: same.length > 1 ? change.variant : null,
    } });
  }

  async openDocument(path: string) {
    const value = this.document();
    if (!value) return;
    await this.router.navigate(["/" + this.view()], { queryParams: {
      source: value.sourceId,
      change: value.change,
      doc: path,
      variant: this.router.parseUrl(this.router.url).queryParams["variant"] ?? null,
    } });
  }

  selectReaderDocument(path: string) {
    if (this.mobileDocumentNavigationOpen()) this.closeMobileDocumentNavigation();
    void this.openDocument(path);
  }

  closeMobileDocumentNavigation() {
    this.store.closeMobileReaderNavigation();
    this.host.nativeElement.querySelector<HTMLElement>(".mobile-document-selector-toggle")?.focus({ preventScroll: true });
  }

  async closeDocument() {
    this.store.clearReaderDocument();
    await this.router.navigate(["/" + this.view()]);
  }

  async refreshDocument() { await this.store.refreshDocument(); }
  async markRead() { await this.store.markRead(); }
  async markChangeRead() { await this.store.markChangeRead(); }
  async saveComment() { await this.store.saveComment(); }
  async deleteReview() { await this.store.deleteReview(); }

  setSourceView(value: boolean) {
    this.store.setReaderSourceView(value);
    setTimeout(() => this.syncStops(), 0);
  }

  setEditor(value: unknown) {
    this.store.setEditorPreference(value);
    this.store.rememberPreferences();
  }

  editReview(review: Review) {
    this.store.editReview(review);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLTextAreaElement>(".comment-entry textarea")?.focus(), 0);
  }

  cancelReviewEdit() { this.store.cancelReviewEdit(); }

  requestDeleteReview(review: Review) {
    this.store.requestDeleteReview(review);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLButtonElement>(".review-delete-confirm button")?.focus(), 0);
  }

  async openReview(item: ReviewItem) {
    const change = this.catalog()?.changes.find((candidate) => candidate.sourceId === item.sourceId && candidate.variant === item.variant);
    if (!change) {
      this.store.notify("That change is no longer available. The overview refreshes with the next catalog update.");
      return;
    }
    await this.openChange(change, item.path, "note:" + item.line);
  }

  scrollTo(anchor: string, report = true) {
    if (this.sourceView()) {
      this.setSourceView(false);
      setTimeout(() => this.scrollTo(anchor, report), 0);
      return;
    }
    this.attachTaskAnchors();
    let target: HTMLElement | null = null;
    const reader = this.host.nativeElement;
    if (anchor.startsWith("note:")) target = reader.querySelector(`[data-review-line="${Number(anchor.slice(5))}"]`);
    else if (anchor.startsWith("line-")) {
      const line = Number(anchor.slice(5));
      target = Array.from(reader.querySelectorAll<HTMLElement>(".markdown [data-start]"))
        .filter((element) => +element.dataset["start"]! <= line && +element.dataset["end"]! > line).at(-1) ?? null;
    } else {
      const nodes = Array.from(reader.querySelectorAll<HTMLElement>(".markdown [id]")).filter((node) => node.id === anchor);
      if (nodes.length === 1) target = nodes[0];
    }
    if (target) {
      target.scrollIntoView({ block: "start" });
      target.focus({ preventScroll: true });
    } else if (report) this.store.notify("That section or task is unavailable or ambiguous. The current document is open.");
  }

  taskAnchor(task: { number: string | null; text: string; line: number }, index: number) {
    return task.number ? "task-" + task.number : "task-" + task.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-") + "-" + index;
  }

  selectBlock(event: Event) {
    const element = (event.target as HTMLElement).closest<HTMLElement>("[data-start]");
    const value = this.document();
    if (!element || !value?.canComment || this.saving() || this.documentLoading()) return;
    const start = Number(element.dataset["start"]), end = Number(element.dataset["end"]);
    const text = value.text.replace(/\r\n|\r/g, "\n").split("\n").slice(start, end).join("\n");
    this.store.selectPassage({ start, end, text });
  }

  readerKey(event: KeyboardEvent) {
    if (event.key === "Enter" && !(event.target as HTMLElement).closest("a,button,input")) {
      this.selectBlock(event);
      event.preventDefault();
    }
  }

  readerClick(event: MouseEvent) {
    const node = event.target as HTMLElement;
    const note = node.closest<HTMLElement>("[data-review-line]");
    if (note) {
      const review = this.reviews().find((item) => item.line === Number(note.dataset["reviewLine"]));
      if (!review) return;
      const action = node.closest<HTMLElement>("[data-review-action]")?.dataset["reviewAction"];
      if (action === "delete") this.requestDeleteReview(review);
      else this.editReview(review);
      return;
    }
    const link = node.closest<HTMLAnchorElement>("a");
    if (link) {
      event.preventDefault();
      void this.followLink(link.getAttribute("href") ?? "");
      return;
    }
    this.selectBlock(event);
  }

  private async followLink(target: string) {
    if (/^https?:\/\//i.test(target)) {
      openAddress(target).catch((error) => this.store.reportError(error));
      return;
    }
    if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("//")) {
      this.store.notify("This link type is unavailable.");
      return;
    }
    const value = this.document();
    if (!value) return;
    try {
      const route = await api<{ sourceId: string; change: string; path: string; anchor: string | null }>("link", { document: value, target });
      await this.router.navigate(["/" + this.view()], { queryParams: { source: route.sourceId, change: route.change, doc: route.path, anchor: route.anchor } });
    } catch (error) { this.store.reportError(error); }
  }

  async openCurrentInEditor(line?: number) {
    const value = this.document();
    if (value) await this.openInEditor({ ...value, variant: value.variant ?? this.selectedChange()?.variant }, line ?? this.readerLine());
  }

  async openInEditor(value: { sourceId: string; change: string; path: string; variant?: string | null }, line: number) {
    try {
      await api("open", { document: { sourceId: value.sourceId, change: value.change, path: value.path, variant: value.variant ?? null }, line, editor: this.editor() });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.store.reportError(error);
      else this.store.notify(error instanceof Error ? error.message : String(error));
    }
  }

  readerLine(): number {
    const scroller = this.host.nativeElement.querySelector<HTMLElement>(".reader .document-scroll");
    if (!scroller) return 0;
    if (this.sourceView()) {
      const text = scroller.querySelector<HTMLElement>(".source-text"), rect = scroller.getBoundingClientRect();
      if (text) {
        const box = text.getBoundingClientRect();
        if (box.top >= rect.top) return 0;
        const x = Math.min(Math.max(box.left + 1, rect.left + 1), rect.right - 1), y = rect.top + 2;
        const caret = document.caretPositionFromPoint?.(x, y);
        const range = document.caretRangeFromPoint?.(x, y);
        const node = caret?.offsetNode ?? range?.startContainer, offset = caret?.offset ?? range?.startOffset ?? 0;
        if (node && text.contains(node)) {
          const before = document.createRange();
          before.setStart(text, 0); before.setEnd(node, offset);
          return sourceLineAfter(before.toString());
        }
      }
      const style = text ? getComputedStyle(text) : null;
      const height = parseFloat(style?.lineHeight ?? "") || (parseFloat(style?.fontSize ?? "") || 12) * 1.5;
      return Math.max(0, Math.floor(scroller.scrollTop / height));
    }
    const top = scroller.getBoundingClientRect().top;
    return firstVisibleLine(Array.from(scroller.querySelectorAll<HTMLElement>(".markdown [data-start]")).map((element) => ({
      start: Number(element.dataset["start"]), top: element.getBoundingClientRect().top,
    })), top);
  }

  async copyLink(anchor?: string) {
    const value = this.document();
    if (!value) return;
    const url = new URL("/" + this.view(), window.location.origin);
    url.searchParams.set("source", value.sourceId);
    url.searchParams.set("change", value.change);
    url.searchParams.set("doc", value.path);
    const variant = this.router.parseUrl(this.router.url).queryParams["variant"];
    if (variant) url.searchParams.set("variant", variant);
    if (anchor) url.searchParams.set("anchor", anchor);
    try {
      await navigator.clipboard.writeText(url.toString());
      this.store.notify("Link copied.");
    } catch { this.store.setReaderCopyFallback(url.toString()); }
  }

  onScroll(event: Event) {
    this.store.noteReaderScroll();
    const value = this.document();
    if (!value) return;
    this.store.rememberDocumentPosition(this.store.readerDocumentKey(value), (event.target as HTMLElement).scrollTop);
    this.store.rememberPreferences(scrollSaveDelay);
  }

  navigateChange(direction: 1 | -1) {
    const stops = this.stops();
    if (!stops.length) return;
    const target = stops[this.store.nextChangeIndex(direction, stops.length)];
    target.scrollIntoView({ block: "center" });
    (target.querySelector<HTMLElement>("summary") ?? target).focus({ preventScroll: true });
  }

  async retryLiveFromReader(event: Event) {
    const reader = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>(".reader") ?? null;
    const button = event.currentTarget as HTMLElement | null;
    if (button && reader && document.activeElement === button) reader.focus({ preventScroll: true });
    if (this.liveSync.connected) {
      this.liveSync.requestSnapshot();
      this.liveRetrying.set(true);
      try { await this.liveSync.retry(); } finally { this.liveRetrying.set(false); }
    }
    setTimeout(() => {
      const active = document.activeElement;
      if (reader?.isConnected && (!active || active === document.body)) reader.focus({ preventScroll: true });
    });
  }

  /** Called by App's one document keyboard listener after the detail adapter has had priority. */
  handleKeyboard(event: KeyboardEvent): boolean {
    if ((event.key === "[" || event.key === "]") && this.document() && !event.ctrlKey && !event.altKey && !event.metaKey
      && !(event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable]"))) {
      this.navigateChange(event.key === "]" ? 1 : -1);
      event.preventDefault();
      return true;
    }
    if (event.key === "Escape") {
      const target = event.target instanceof Element ? event.target : null;
      const field = target?.closest("textarea,input,select,.review-delete-confirm");
      if (field && (this.document() || this.copies().length)) {
        if (event.isComposing) return true;
        if (this.deletingReview()) this.store.clearDeleteReview();
        else if (this.selection() && !this.comment().trim() && !this.editingReview()) this.store.setReaderSelection(null);
        if (field instanceof HTMLElement && field.matches("textarea,input,select")) field.blur();
        this.host.nativeElement.querySelector<HTMLElement>(".reader")?.focus({ preventScroll: true });
        event.preventDefault();
        return true;
      }
      if (this.mobileDocumentNavigationOpen()) {
        this.closeMobileDocumentNavigation(); event.preventDefault(); return true;
      }
      if (this.document() || this.copies().length) { void this.closeDocument(); return true; }
      return false;
    }
    if (event.key !== "Tab") return false;
    const modal = this.host.nativeElement.querySelector<HTMLElement>(".reader");
    if (!modal) return false;
    const nodes = Array.from(modal.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),textarea,select,[tabindex="0"]'))
      .filter((element) => element.getClientRects().length > 0);
    const first = nodes[0], last = nodes.at(-1);
    if (!first || !last) return false;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
      last.focus(); event.preventDefault(); return true;
    }
    if (!event.shiftKey && (document.activeElement === last || document.activeElement === modal)) {
      first.focus(); event.preventDefault(); return true;
    }
    return false;
  }

  createPresentationBridge(): ReaderPresentationBridge {
    return {
      captureLoad: (same, poll) => {
        const pane = this.host.nativeElement.querySelector<HTMLElement>(".document-scroll");
        const active = document.activeElement;
        const navigation = !poll && active instanceof HTMLElement && active.closest(".document-navigation") ? active : null;
        const navigationFocusToken = navigation ? "navigation-" + (++this.bridgeToken) : undefined;
        if (navigation && navigationFocusToken) this.bridgeElements.set(navigationFocusToken, navigation);
        const heading = same ? this.store.headings().filter((item) => (Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>("[id]")).find((element) => element.id === item.id)?.getBoundingClientRect().top ?? Infinity) < 250).at(-1)?.id : undefined;
        return { scrollTop: pane?.scrollTop ?? 0, currentHeading: heading, focus: captureReaderFocus(pane), navigationFocusToken };
      },
      releaseLoadCapture: (capture) => { if (capture.navigationFocusToken) this.bridgeElements.delete(capture.navigationFocusToken); },
      scheduleLoadRestore: (plan, isCurrent, complete) => this.scheduleReaderBridge(() => {
        if (!isCurrent()) return;
        this.attachTaskAnchors(); this.syncStops();
        if (plan.anchor) this.scrollTo(plan.anchor);
        else if (plan.same && plan.capture.currentHeading) this.scrollTo(plan.capture.currentHeading, false);
        else {
          const pane = this.host.nativeElement.querySelector<HTMLElement>(".document-scroll");
          if (pane) this.restoreScroll(pane, plan.same ? plan.capture.scrollTop : this.preferences().positions?.[plan.documentKey] ?? 0);
        }
        if (plan.same && plan.poll) restoreReaderFocus(this.host.nativeElement.querySelector<HTMLElement>(".document-scroll"), plan.capture.focus);
        if (!plan.same && !plan.anchor) {
          const target = plan.capture.navigationFocusToken ? this.bridgeElements.get(plan.capture.navigationFocusToken) : undefined;
          const active = document.activeElement;
          const focusMoved = active instanceof HTMLElement && active.isConnected && active !== document.body && active !== target;
          if (!focusMoved) {
            if (target?.isConnected) target.focus({ preventScroll: true });
            else this.host.nativeElement.querySelector<HTMLElement>(".reader")?.focus({ preventScroll: true });
          }
        }
      }, complete),
      captureBaseline: (positionRestorePending) => {
        const pane = this.host.nativeElement.querySelector<HTMLElement>(".document-scroll");
        const active = pane?.contains(document.activeElement) ? document.activeElement : null;
        const focusToken = active ? "baseline-" + (++this.bridgeToken) : undefined;
        if (active instanceof HTMLElement && focusToken) this.bridgeElements.set(focusToken, active);
        return { scrollTop: positionRestorePending && pane?.scrollTop === 0 ? null : pane?.scrollTop ?? null, focus: captureReaderFocus(pane), focusToken };
      },
      releaseBaselineCapture: (capture) => { if (capture.focusToken) this.bridgeElements.delete(capture.focusToken); },
      currentScrollTop: () => this.host.nativeElement.querySelector<HTMLElement>(".document-scroll")?.scrollTop ?? null,
      scheduleBaselineRestore: (plan, isCurrent, complete) => this.scheduleReaderBridge(() => {
        if (!isCurrent()) return;
        this.attachTaskAnchors(); this.syncStops();
        const pane = this.host.nativeElement.querySelector<HTMLElement>(".document-scroll");
        if (pane && plan.scrollTop !== undefined && this.store.readerScrollEpoch() === plan.scrollEpoch) this.restoreScroll(pane, plan.scrollTop);
        const original = plan.capture.focusToken ? this.bridgeElements.get(plan.capture.focusToken) : undefined;
        const active = document.activeElement;
        const neutralFocus = active === document.body || active === document.documentElement || !active?.isConnected;
        if (plan.capture.focus && (active === original || (!original?.isConnected && neutralFocus))) restoreReaderFocus(pane, plan.capture.focus);
      }, complete),
      scheduleTaskAnchors: () => this.scheduleReaderBridge(() => this.attachTaskAnchors()),
      syncStops: () => this.syncStops(),
      cancel: () => {
        for (const [timer, complete] of this.bridgeTimers) { window.clearTimeout(timer); complete(); }
        this.bridgeTimers.clear(); this.bridgeElements.clear();
      },
    };
  }

  private scheduleReaderBridge(work: () => void, complete: () => void = () => {}) {
    const timer = window.setTimeout(() => {
      this.bridgeTimers.delete(timer);
      try { work(); } finally { complete(); }
    }, 0);
    this.bridgeTimers.set(timer, complete);
  }

  private attachTaskAnchors() {
    const value = this.document();
    if (!value) return;
    for (const [index, task] of value.tasks.entries()) {
      const node = this.host.nativeElement.querySelector<HTMLElement>(`.markdown [data-start="${task.line}"]`);
      if (node) node.id = this.taskAnchor(task, index);
    }
  }

  private syncStops() {
    const root = this.host.nativeElement.querySelector<HTMLElement>(".document-scroll");
    const count = this.readMarks() && root ? changeStops(root).length : 0;
    this.store.setChangeNavigation(count, 0);
    return count;
  }

  private stops() {
    const root = this.host.nativeElement.querySelector<HTMLElement>(".document-scroll");
    return root ? changeStops(root) : [];
  }

  private restoreScroll(pane: HTMLElement, top: number) {
    if (typeof pane.scrollTo === "function") pane.scrollTo({ top, behavior: "instant" });
    else pane.scrollTop = top;
  }
}
