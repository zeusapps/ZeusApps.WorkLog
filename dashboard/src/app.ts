import {
  Component,
  computed,
  inject,
  signal,
  untracked,
  OnDestroy,
  AfterViewInit,
  HostListener,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { DomSanitizer, SafeHtml } from "@angular/platform-browser";
import { NavigationEnd, Router, RouterOutlet } from "@angular/router";
import {
  api,
  ApiError,
  elapsed,
  humanize,
} from "./api";
import { LiveConnectionStatus } from "./live-connection";
import { AppStore } from "./state/app-store";
import { NewestLoads } from "./state/newest-loads";
import type { ViewName } from "./state/with-view-state";
import type { ReaderPresentationBridge, ReaderLoadPresentation, ReaderBaselinePresentation } from "./state/with-reader";
import { RevisionSnapshot } from "./live-updates";
import { LiveSyncService, RefreshContext } from "./state/live-sync";
import { renderMarkdown, Heading, Review } from "./markdown";
import { editorLabel, editorPresets, firstVisibleLine, sourceLineAfter } from "./archive";
import { branchUrl, repositoryUrl } from "./links";
import { markdownObservationLimit, workItemMarkdown } from "./workitem-markdown";
import { changeStops, readMarks, ReadMarks, sourceSegments } from "./diff";
import { openExternal } from "./external-link";
import { TicketList } from "./components/ticket-list";
import { ArchiveView } from "./views/archive-view";
import { DailyView } from "./views/daily-view";
import { HistoryView } from "./views/history-view";
import { OngoingView } from "./views/ongoing-view";
import { groupDocuments } from "./document-navigation";
import {
  baselineKey,
  changeKey,
  removedReviews,
  updatedDocuments,
} from "./reviews";
import { validDate } from "./range";
export { documentLimit, positionLimit } from "./state/with-preferences";
import {
  Catalog,
  Change,
  EditorPreset,
  DocumentContent,
  DocumentRequest,
  DocumentUnchanged,
  Entry,
  Insight,
  Match,
  ObservationPage,
  Preferences,
  ReadBaseline,
  ReadMarkResult,
  ReviewItem,
  Row,
  Selection,
  TimelineQuery,
} from "./models";

export type { ViewName };

const scrollSaveDelay = 1000;

type ReaderFocus = { id?: string; start?: string; reviewLine?: string };

function captureReaderFocus(pane: HTMLElement | null): ReaderFocus | null {
  const active = document.activeElement;
  if (!pane || !(active instanceof HTMLElement) || !pane.contains(active)) return null;
  const review = active.closest<HTMLElement>("[data-review-line]");
  if (review?.dataset["reviewLine"]) return { reviewLine: review.dataset["reviewLine"] };
  const block = active.closest<HTMLElement>("[data-start]");
  if (block?.dataset["start"]) return { start: block.dataset["start"] };
  return active.id ? { id: active.id } : null;
}

function restoreReaderFocus(pane: HTMLElement | null, focus: ReaderFocus | null) {
  if (!pane || !focus) return;
  const target = focus.id
    ? Array.from(pane.querySelectorAll<HTMLElement>("[id]")).find((node) => node.id === focus.id) ?? null
    : focus.reviewLine
      ? Array.from(pane.querySelectorAll<HTMLElement>("[data-review-line]")).find((node) => node.dataset["reviewLine"] === focus.reviewLine) ?? null
      : Array.from(pane.querySelectorAll<HTMLElement>("[data-start]")).find((node) => node.dataset["start"] === focus.start) ?? null;
  target?.focus({ preventScroll: true });
}

@Component({
  selector: "worklog-app",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, ArchiveView, DailyView, HistoryView, OngoingView, TicketList],
  templateUrl: "./app.html",
})
export class App implements OnDestroy, AfterViewInit {
  readonly router = inject(Router);
  private sanitizer = inject(DomSanitizer);
  readonly store = inject(AppStore);
  private readonly newestLoads = inject(NewestLoads);
  private readonly liveSync = inject(LiveSyncService);
  /** Transition aliases: the same signal instances the store keeps. They are read-only; every write goes through a store intent. */
  catalog = this.store.catalog;
  selectedRepos = this.store.selectedRepos;
  get preferences(): Preferences { return this.store.preferences(); }
  view = this.store.view;
  ready = signal(false);
  readonly liveStatus = this.liveSync.liveStatus;
  readonly presentedLiveStatus = this.liveSync.presentedLiveStatus;
  readonly liveBarVisible = this.liveSync.liveBarVisible;
  liveAnnouncement = this.liveSync.liveAnnouncement;
  liveRetrying = signal(false);
  lastSuccessfulRefresh = this.liveSync.lastSuccessfulRefresh;
  unauthorized = this.liveSync.unauthorized;
  startupRetrying = signal(false);
  error = this.store.error;
  notice = this.store.notice;
  documentLoading = this.store.documentLoading;
  theme = this.store.theme;
  private dataLoaded = false;
  get historyQuery(): TimelineQuery | null { return this.store.historyQuery(); }
  get ongoingQuery(): TimelineQuery | null { return this.store.ongoingQuery(); }
  selectedChange = this.store.selectedChange;
  documentFilter = this.store.documentFilter;
  mobileDocumentNavigationOpen = this.store.mobileDocumentNavigationOpen;
  copies = this.store.copies;
  /** The document the user asked for when a change card opened the copy chooser. */
  get copyPath(): string | undefined { return this.store.copyPath(); }
  document = this.store.document;
  html = this.store.html;
  headings = this.store.headings;
  reviews = this.store.reviews;
  /** Open review comments across the selected repositories, active and archived. The overview's scope switch filters them. */
  inbox = this.store.inbox;
  /** The fingerprint (length and write time) each document had when the user last read it, by baseline key. */
  readSummary = this.store.readSummary;
  /** The open document as the user last read it. */
  baseline = this.store.baseline;
  /** Where the open document differs from the baseline; null when it does not. */
  readMarks = this.store.readMarks;
  removedComments = this.store.removedComments;
  changeCount = this.store.changeCount;
  changePosition = this.store.changePosition;
  editingReview = this.store.editingReview;
  deletingReview = this.store.deletingReview;
  sourceView = this.store.sourceView;
  /** First and latest recorded observation of every change name in the selected repositories. */
  activity = this.store.activity;
  /** The remembered editor preset for Open in editor. */
  editor = this.store.editor;
  readonly editorPresets = editorPresets;
  readonly editorLabel = editorLabel;
  selection = this.store.selection;
  comment = this.store.comment;
  commentStatus = this.store.commentStatus;
  saving = this.store.saving;
  /** The reporting timezone lives in the store. It is read untracked, as the plain field it replaced was. */
  get timezone() {
    return untracked(() => this.store.timezone());
  }
  set timezone(value: string) {
    this.store.setTimezone(value);
  }
  /** The running application's one version label (plain version, or the development label). Empty when unknown. */
  versionLabel = signal("");
  preferencesNotice = this.store.preferencesNotice;
  readonly repositoryUrl = repositoryUrl;
  readonly branchUrl = branchUrl;
  readonly authorizationLostMessage = "Authorization was lost; run `worklog dashboard` again to authorize this browser.";
  /** A short confirmation after a copy action, and the text to copy by hand when the clipboard is unavailable. */
  copyToast = this.store.copyToast;
  manualCopy = this.store.manualCopy;
  markdownBusy = signal(false);
  repoMenu = signal(false);
  detail = signal<
    (Partial<Row> & { id: string; title: string; repository: string }) | null
  >(null);
  observations = signal<Entry[]>([]);
  observationNext = signal<number | null>(null);
  observationTotal = signal(0);
  detailDay = signal<string | null>(null);
  detailLoading = signal(false);
  detailQuery: TimelineQuery | null = null;
  /** Counts navigations; the view-state slice owns it. */
  private get selectionEpoch() {
    return this.store.navigationEpoch();
  }
  private destroyed = false;
  private startupAttempt?: Promise<void>;
  private autoStartLive = false;
  private catalogEpoch = 0;
  private pendingConnectToken: string | null = null;
  private detailEpoch = 0;
  private readonly readerBridgeTimers = new Map<number, () => void>();
  private readonly readerBridgeElements = new Map<string, HTMLElement>();
  private readerBridgeToken = 0;
  private navigating = false;
  readonly humanize = humanize;
  readonly elapsed = elapsed;
  readonly filteredChanges = this.store.filteredChanges;
  /** Open comments of the change the reader shows, in document order. */
  readonly readerComments = computed(() => {
    const change = this.selectedChange();
    return change
      ? (this.inbox()?.items ?? []).filter(
          (item) => item.sourceId === change.sourceId && item.variant === change.variant,
        )
      : [];
  });
  readonly sourceParts = computed(() => {
    const d = this.document();
    return d ? sourceSegments(d.text, this.readMarks()) : [];
  });
  readonly selectedRepoLabel = computed(() => {
    const selected = this.selectedRepos();
    if (!selected) return "All repositories";
    return selected.length === 1 ? this.repositoryLabel(selected[0]) : selected.length + " repositories";
  });
  readonly missingDocuments = computed(() => {
    const change = this.selectedChange();
    return change
      ? ["proposal.md", "design.md", "tasks.md"].filter(
          (p) => !change.documents.some((d) => d.path === p),
        )
      : [];
  });
  readonly documentNavigationGroups = computed(() =>
    groupDocuments(this.selectedChange()?.documents ?? [], this.documentFilter()),
  );
  readonly visibleObservations = computed(() => {
    const day = this.detailDay();
    return day
      ? this.observations().filter((e) => this.day(e.occurredAt) === day)
      : this.observations();
  });

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd && this.ready())
        void this.routeChanged();
    });
    this.store.registerSessionShell({
      authorizationLost: () => {
        this.invalidateAuthorizationWork();
        this.store.notify(this.authorizationLostMessage);
      },
      dispose: () => this.disposeShellWork(),
    });
    this.store.registerPreferencesShell({ ready: () => this.ready(), routeToSave: () => this.routeToSave() });
    this.registerRefreshes();
    this.store.attachReaderPresentation(this.createReaderPresentationBridge());
  }
  /**
   * This shell's parts of the declared refresh jobs (`refreshJobs`); the activity part is registered by the activity slice.
   * Queue order and part order come from the declaration, not from the order here.
   */
  private registerRefreshes() {
    const sync = this.liveSync;
    sync.register({ name: "journal-view", part: "detail", run: () => this.detail() ? this.refreshDetail() : Promise.resolve(true) });
  }
  ngAfterViewInit() {
    this.autoStartLive = true;
    void this.start();
  }
  ngOnDestroy() {
    this.store.detachReaderPresentation();
    this.store.disposeSession();
  }
  private scheduleReaderBridge(work: () => void, complete: () => void = () => {}) {
    const timer = window.setTimeout(() => {
      this.readerBridgeTimers.delete(timer);
      try { work(); } finally { complete(); }
    }, 0);
    this.readerBridgeTimers.set(timer, complete);
  }
  private createReaderPresentationBridge(): ReaderPresentationBridge {
    return {
      captureLoad: (same, poll) => {
        const pane = document.querySelector<HTMLElement>(".document-scroll");
        const navigation = !poll && document.activeElement instanceof HTMLElement
          && document.activeElement.closest(".document-navigation") ? document.activeElement : null;
        const navigationFocusToken = navigation ? "navigation-" + (++this.readerBridgeToken) : undefined;
        if (navigation && navigationFocusToken) this.readerBridgeElements.set(navigationFocusToken, navigation);
        const currentHeading = same ? this.headings().filter((heading) =>
          (document.getElementById(heading.id)?.getBoundingClientRect().top ?? Infinity) < 250,
        ).at(-1)?.id : undefined;
        return { scrollTop: pane?.scrollTop ?? 0, currentHeading, focus: captureReaderFocus(pane), navigationFocusToken };
      },
      releaseLoadCapture: (capture) => {
        if (capture.navigationFocusToken) this.readerBridgeElements.delete(capture.navigationFocusToken);
      },
      scheduleLoadRestore: (plan, isCurrent, complete) => this.scheduleReaderBridge(() => {
        if (!isCurrent()) return;
        this.attachTaskAnchors();
        this.syncStops();
        if (plan.anchor) this.scrollTo(plan.anchor);
        else if (plan.same && plan.capture.currentHeading) this.scrollTo(plan.capture.currentHeading, false);
        else {
          const pane = document.querySelector<HTMLElement>(".document-scroll");
          if (pane) this.restoreScroll(pane, plan.same ? plan.capture.scrollTop : (this.preferences.positions?.[plan.documentKey] ?? 0));
        }
        if (plan.same && plan.poll) restoreReaderFocus(document.querySelector<HTMLElement>(".document-scroll"), plan.capture.focus);
        if (!plan.same && !plan.anchor) {
          const target = plan.capture.navigationFocusToken ? this.readerBridgeElements.get(plan.capture.navigationFocusToken) : undefined;
          const active = document.activeElement;
          const focusMoved = active instanceof HTMLElement && active.isConnected && active !== document.body && active !== target;
          if (!focusMoved) {
            if (target?.isConnected) target.focus({ preventScroll: true });
            else document.querySelector<HTMLElement>(".reader")?.focus({ preventScroll: true });
          }
        }
      }, complete),
      captureBaseline: (positionRestorePending) => {
        const pane = document.querySelector<HTMLElement>(".document-scroll");
        const active = pane?.contains(document.activeElement) ? document.activeElement : null;
        const focusToken = active ? "baseline-" + (++this.readerBridgeToken) : undefined;
        if (active instanceof HTMLElement && focusToken) this.readerBridgeElements.set(focusToken, active);
        return {
          scrollTop: positionRestorePending && pane?.scrollTop === 0 ? null : pane?.scrollTop ?? null,
          focus: captureReaderFocus(pane), focusToken,
        };
      },
      releaseBaselineCapture: (capture) => {
        if (capture.focusToken) this.readerBridgeElements.delete(capture.focusToken);
      },
      currentScrollTop: () => document.querySelector<HTMLElement>(".document-scroll")?.scrollTop ?? null,
      scheduleBaselineRestore: (plan, isCurrent, complete) => this.scheduleReaderBridge(() => {
        if (!isCurrent()) return;
        this.attachTaskAnchors();
        this.syncStops();
        const pane = document.querySelector<HTMLElement>(".document-scroll");
        if (pane && plan.scrollTop !== undefined && this.store.readerScrollEpoch() === plan.scrollEpoch)
          this.restoreScroll(pane, plan.scrollTop);
        const original = plan.capture.focusToken ? this.readerBridgeElements.get(plan.capture.focusToken) : undefined;
        const active = document.activeElement;
        const neutralFocus = active === document.body || active === document.documentElement || !active?.isConnected;
        if (plan.capture.focus && (active === original || (!original?.isConnected && neutralFocus))) restoreReaderFocus(pane, plan.capture.focus);
      }, complete),
      scheduleTaskAnchors: () => this.scheduleReaderBridge(() => this.attachTaskAnchors()),
      syncStops: () => {
        const root = document.querySelector(".document-scroll");
        const count = this.readMarks() && root ? changeStops(root).length : 0;
        this.store.setChangeNavigation(count, 0);
        return count;
      },
      cancel: () => {
        for (const [timer, complete] of this.readerBridgeTimers) {
          window.clearTimeout(timer);
          complete();
        }
        this.readerBridgeTimers.clear();
        this.readerBridgeElements.clear();
      },
    };
  }
  private disposeShellWork() {
    this.destroyed = true;
    this.store.disposeReader();
    this.store.invalidateNavigation();
    this.store.invalidateHistoryLoads();
    this.store.disposeOngoing();
    this.store.invalidateSearch();
    this.catalogEpoch++;
    this.store.disposeReviewState();
    this.detailEpoch++;
    this.releaseForegroundWaiters();
    this.store.destroyTimeRefresh();
    this.store.destroyPreferences();
  }
  private async start() {
    if (this.ready()) return;
    if (this.startupAttempt) return this.startupAttempt;
    this.startupRetrying.set(true);
    const attempt = this.initializeStart();
    this.startupAttempt = attempt;
    try {
      await attempt;
    } finally {
      if (this.startupAttempt === attempt) this.startupAttempt = undefined;
      this.startupRetrying.set(false);
    }
  }
  async retryStartup() {
    if (this.startupAttempt || this.ready()) return;
    this.store.clearError();
    this.unauthorized.set(false);
    await this.start();
  }
  private async initializeStart() {
    try {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const token = fragment.get("connect");
      if (token && this.pendingConnectToken === null) {
        this.pendingConnectToken = token;
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
      }
      let verifiedInfo: { timezone: string; version?: string } | undefined;
      if (this.pendingConnectToken !== null) {
        try {
          await api("bootstrap", { token: this.pendingConnectToken });
          this.pendingConnectToken = null;
        } catch (error) {
          if (!(error instanceof ApiError && error.status === 401)) throw error;
          // A one-time launch token may already have been used in this browser. Only the
          // protected endpoint below can prove that its existing cookie still works.
          this.pendingConnectToken = null;
          verifiedInfo = await api<{ timezone: string; version?: string }>("info");
        }
      }
      const [catalog, state, info] = await Promise.all([
        api<Catalog>("catalog"),
        api<Preferences>("state"),
        verifiedInfo ? Promise.resolve(verifiedInfo) : api<{ timezone: string; version?: string }>("info"),
      ]);
      this.store.catalogLoaded(catalog);
      this.versionLabel.set(info.version ?? "");
      this.store.restorePreferences(state);
      this.store.restoreBoardOrder(Array.isArray(state.board?.order) ? state.board.order.filter((key) => typeof key === "string") : []);
      this.store.restoreDaily(state.daily);
      this.applyTheme(this.theme());
      const known = new Set(catalog.repositories.map((r) => r.id));
      const saved = state.repositories?.filter((r) => known.has(r));
      this.store.selectRepositories(
        saved?.length
          ? saved
          : state.repositories === null
            ? null
            : catalog.launchRepository
              ? [catalog.launchRepository]
              : null,
      );
      // Preserve the old startup order: repository selection is established before a remembered-zone probe runs.
      await this.store.restoreHistory(state.history, info.timezone);
      this.liveSync.seedSnapshot(catalog.journalSnapshot, catalog.digestRevision);
      this.ready.set(true);
      if (
        window.location.pathname === "/" &&
        !window.location.search &&
        state.lastRoute
      ) {
        await this.router.navigateByUrl(state.lastRoute);
      } else await this.routeChanged();
      // From here on a route change loads the Daily view itself; the first refresh below covers the opening route.
      this.dataLoaded = true;
      await this.refreshData();
      await this.refreshOverview();
      if (this.autoStartLive) this.liveSync.start();
      this.store.startTimeRefresh();
    } catch (error) {
      this.report(error);
    }
  }
  /**
   * Keyboard focus on the Retry button would fall to the body once the button is disabled or removed while recovery runs.
   * Move it to a stable element of the same surface before awaiting; focus elsewhere (a comment draft) is never touched.
   */
  private keepFocusOffRetry(event: Event | undefined, target: HTMLElement | null | undefined) {
    const button = event?.currentTarget as HTMLElement | null | undefined;
    if (!button || !target || globalThis.document?.activeElement !== button) return;
    target.focus({ preventScroll: true });
  }
  async retryLiveUpdates(event?: Event) {
    this.keepFocusOffRetry(event, globalThis.document?.querySelector<HTMLElement>("[data-testid=live-indicator]") ?? globalThis.document?.querySelector<HTMLElement>("main"));
    if (!this.liveSync.connected) return;
    this.liveSync.requestSnapshot();
    this.liveRetrying.set(true);
    try {
      await this.liveSync.retry();
    } finally {
      this.liveRetrying.set(false);
    }
  }
  async retryLiveFromReader(event: Event) {
    const reader = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>(".reader") ?? null;
    this.keepFocusOffRetry(event, reader);
    await this.retryLiveUpdates();
    // The Retry button leaves the DOM once updates resume; keep focus inside the modal.
    setTimeout(() => {
      const active = globalThis.document?.activeElement;
      if (reader?.isConnected && (!active || active === globalThis.document.body)) reader.focus({ preventScroll: true });
    });
  }
  presentedLabel() {
    return this.labelFor(this.presentedLiveStatus());
  }
  private labelFor(status: LiveConnectionStatus) {
    return status === "live" ? "Live" : status === "connecting" ? "Connecting…" : status === "reconnecting" ? "Reconnecting" : "Updates paused";
  }
  /** The header indicator's tooltip and accessible name. */
  liveIndicatorLabel() {
    return this.presentedLabel() + " · " + this.lastRefreshLabel();
  }
  lastRefreshLabel() {
    const value = this.lastSuccessfulRefresh();
    if (!value) return "No successful live refresh yet";
    return "Last successful refresh " + this.store.formatDateTime(value);
  }
  private async activateLiveScope() {
    await this.liveSync.activate(
      this.view() === "daily"
        ? [{ name: "journal-view" }, { name: "daily-digest", run: this.store.guardedDaily }]
        : [{ name: "journal-view" }],
      { dataLoaded: this.dataLoaded },
    );
  }
  private waitForForegroundIdle(): Promise<void> { return this.store.waitForForegroundIdle(); }
  private releaseForegroundWaiters() { this.store.releaseForegroundWaiters(); }
  private async refreshCatalog(): Promise<boolean> { return this.store.refreshCatalog(); }
  private async refreshSelectedDocument(catalogChanged: boolean): Promise<boolean> { return this.store.refreshSelectedDocument(catalogChanged); }
  private restoreScroll(pane: HTMLElement, top: number) {
    if (typeof pane.scrollTo === "function") pane.scrollTo({ top, behavior: "instant" });
    else pane.scrollTop = top;
  }
  private async refreshOpenBaseline(selection: number): Promise<boolean> { return this.store.refreshOpenBaseline(selection); }  private async refreshDetail(): Promise<boolean> {
    const detail = this.detail();
    if (!detail) return true;
    const query = this.view() === "ongoing" || this.view() === "daily" ? this.ongoingQuery : this.historyQuery;
    if (!query) return true;
    const epoch = ++this.detailEpoch;
    try {
      const page = await api<ObservationPage>("observations", { query, id: detail.id, day: this.detailDay() });
      if (epoch !== this.detailEpoch || this.detail()?.id !== detail.id) return false;
      this.detailQuery = query;
      this.observations.set(page.entries);
      this.observationNext.set(page.nextOffset);
      this.observationTotal.set(page.total);
      return true;
    } catch (error) {
      if (epoch === this.detailEpoch) this.report(error);
      return false;
    }
  }
  private report(error: unknown) {
    this.store.reportError(error);
  }
  private invalidateAuthorizationWork() {
    this.store.invalidateReaderDocument();
  }
  private applyTheme(theme: "dark" | "light") {
    document.documentElement.dataset["theme"] = theme;
  }
  toggleTheme() {
    const theme = this.theme() === "dark" ? "light" : "dark";
    this.store.setThemePreference(theme);
    this.applyTheme(theme);
    this.remember();
  }
  repositoryLabel(id: string) {
    return this.store.repositoryLabel(id);
  }
  repositoryColor(id: string) {
    return this.store.repositoryPresentation(id).color;
  }

  sourceLabel(id: string) {
    return this.store.sourceLabel(id);
  }
  sourceShort(id: string) {
    return this.store.sourceShort(id);
  }
  statusLabel(status: string) {
    return this.store.statusLabel(status);
  }
  day(value: string) {
    return this.store.day(value);
  }
  formatDate(value: string) {
    return this.store.formatDate(value);
  }
  formatTime(value: string) {
    return this.store.formatTime(value);
  }
  /** Loads the open review comments and the read summary: the data behind the overview, the chips and the counts. */
  async refreshOverview() {
    await Promise.all([this.loadReviews(), this.loadReadSummary()]);
  }
  async loadReviews() {
    return this.store.loadReviews();
  }
  async loadReadSummary() {
    return this.store.loadReadSummary();
  }
  setEditor(value: unknown) {
    this.store.setEditorPreference(value);
    this.remember();
  }
  /** The zero-based source line at the top of the reader: the first rendered block at or below its top edge. */
  readerLine(): number {
    const scroller = document.querySelector<HTMLElement>(".reader .document-scroll");
    if (!scroller) return 0;
    if (this.sourceView()) {
      const text = scroller.querySelector<HTMLElement>(".source-text");
      const rect = scroller.getBoundingClientRect();
      if (text) {
        // The text wraps and may sit below other content, so ask the layout which character is at the top edge.
        const box = text.getBoundingClientRect();
        if (box.top >= rect.top) return 0;
        const x = Math.min(Math.max(box.left + 1, rect.left + 1), rect.right - 1);
        const y = rect.top + 2;
        const caret = document.caretPositionFromPoint?.(x, y);
        const node = caret?.offsetNode ?? document.caretRangeFromPoint?.(x, y)?.startContainer;
        const offset = caret?.offset ?? document.caretRangeFromPoint?.(x, y)?.startOffset ?? 0;
        if (node && text.contains(node)) {
          const before = document.createRange();
          before.setStart(text, 0);
          before.setEnd(node, offset);
          return sourceLineAfter(before.toString());
        }
      }
      const style = text ? getComputedStyle(text) : null;
      const height = parseFloat(style?.lineHeight ?? "") || (parseFloat(style?.fontSize ?? "") || 12) * 1.5;
      return Math.max(0, Math.floor(scroller.scrollTop / height));
    }
    const top = scroller.getBoundingClientRect().top;
    return firstVisibleLine(
      Array.from(scroller.querySelectorAll<HTMLElement>(".markdown [data-start]")).map((e) => ({
        start: Number(e.dataset["start"]),
        top: e.getBoundingClientRect().top,
      })),
      top,
    );
  }
  /** Opens the document at a line in the remembered editor. The server resolves the file; only the document identity and line are sent. */
  async openInEditor(
    d: { sourceId: string; change: string; path: string; variant?: string | null },
    line: number,
  ) {
    try {
      await api("open", {
        document: { sourceId: d.sourceId, change: d.change, path: d.path, variant: d.variant ?? null },
        line,
        editor: this.editor(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.report(error);
      else this.store.notify(error instanceof Error ? error.message : String(error));
    }
  }
  /** Opens the reader's document at the reader's current position, or at an explicit line (a heading). */
  async openCurrentInEditor(line?: number) {
    const d = this.document();
    if (d) await this.openInEditor({ ...d, variant: d.variant ?? this.selectedChange()?.variant }, line ?? this.readerLine());
  }
  async openReview(item: ReviewItem) {
    const change = this.catalog()?.changes.find(
      (c) => c.sourceId === item.sourceId && c.variant === item.variant,
    );
    if (!change) {
      this.store.notify("That change is no longer available. The overview refreshes with the next catalog update.");
      return;
    }
    await this.openChange(change, item.path, "note:" + item.line);
  }
  trackChange(_index: number, c: Change) {
    return changeKey(c.sourceId, c.variant);
  }
  trackCopy(_index: number, c: Change) {
    return changeKey(c.sourceId, c.variant);
  }
  toggleRepository(id: string) {
    const current = this.selectedRepos();
    this.store.selectRepositories(
      current === null
        ? [id]
        : current.includes(id)
          ? current.filter((r) => r !== id)
          : [...current, id],
    );
    if (this.selectedRepos()?.length === 0) this.store.selectRepositories(null);
    void this.scopeChanged();
  }
  selectAll() {
    this.store.selectRepositories(null);
    void this.scopeChanged();
  }
  private async scopeChanged() {
    this.repoMenu.set(false);
    this.store.clearSearchResults();
    this.remember();
    void this.loadReviews();
    void this.store.loadActivity();
    await this.refreshData();
    if (this.store.searchText().trim()) void this.store.search();
  }
  async changeView(view: ViewName) {
    await this.router.navigate(["/" + view]);
  }
  async refreshData() {
    await Promise.all([this.loadHistory(), this.loadOngoing(), this.store.refreshDaily(true)]);
  }
  /** Saves the Daily view's remembered copy format and link choice. */
  protected rememberDaily() {
    this.store.setDailyPreference({ format: this.store.dailyFormat(), links: this.store.dailyLinks() });
    this.remember();
  }
  async loadHistory(more = false): Promise<boolean> {
    return this.store.loadHistory(more);
  }
  async loadOngoing(): Promise<boolean> {
    return this.store.loadOngoing();
  }
  rememberBoardOrder(order: string[]) {
    this.store.setBoardPreference(order);
    this.remember();
  }
  /** Computes the effective bounds from the focused day or the remembered range, as of now. */
  private evaluate() {
    this.store.evaluateHistory();
  }
  async acceptedHistoryTimezone() {
    this.store.rearmTimeRefresh();
    this.remember();
    await this.refreshData();
  }
  rememberHistory() { this.remember(); }
  async focusHistoryDay(date: string) {
    this.store.focusHistoryDay(date);
    await this.loadHistory();
  }
  async openChange(change: Change, path?: string, anchor?: string) {
    this.store.clearReaderCopies();
    const same =
      this.catalog()?.changes.filter(
        (c) =>
          c.sourceId === change.sourceId &&
          (c.name === change.name || c.directoryName === change.name),
      ) ?? [];
    const key = change.sourceId + ":" + change.name;
    const remembered = this.preferences.documents?.[key];
    const file =
      path ??
      (remembered && change.documents.some((d) => d.path === remembered)
        ? remembered
        : change.documents[0]?.path);
    if (!file) {
      this.store.notify("This change has no readable Markdown documents.");
      return;
    }
    await this.router.navigate(["/" + this.view()], {
      queryParams: {
        source: change.sourceId,
        change: change.name,
        doc: file,
        anchor: anchor ?? null,
        variant: same.length > 1 ? change.variant : null,
      },
    });
  }
  selectCopies(copies: Change[], path?: string) {
    this.store.showReaderCopies(copies, path);
  }
  async openDocument(path: string) {
    const d = this.document();
    if (!d) return;
    await this.router.navigate(["/" + this.view()], {
      queryParams: {
        source: d.sourceId,
        change: d.change,
        doc: path,
        variant:
          this.router.parseUrl(this.router.url).queryParams["variant"] ?? null,
      },
    });
  }
  selectReaderDocument(path: string) {
    if (this.mobileDocumentNavigationOpen()) this.closeMobileDocumentNavigation();
    void this.openDocument(path);
  }
  closeMobileDocumentNavigation() {
    this.store.closeMobileReaderNavigation();
    document.querySelector<HTMLElement>(".mobile-document-selector-toggle")?.focus({ preventScroll: true });
  }
  private selectChange(change: Change | null) {
    this.store.selectReaderChange(change);
  }
  async refreshDocument() {
    const current = this.document();
    if (current) await this.loadDocument(current);
  }
  async closeDocument() {
    this.store.clearReaderDocument();
    await this.router.navigate(["/" + this.view()]);
  }
  private async routeChanged() {
    if (this.destroyed || this.navigating) return;
    const url = this.router.parseUrl(this.router.url);
    const route = url.root.children["primary"]?.segments[0]?.path;
    const previous = this.view();
    this.store.navigated(route === "history" ? "history" : route === "archive" ? "archive" : route === "daily" ? "daily" : "ongoing");
    if (route === "daily") {
      const day = url.queryParams["day"];
      const wanted = validDate(day) ? day : null;
      const changed = this.store.dailyRouted(wanted, previous);
      if (changed && this.dataLoaded && !this.liveSync.connected) void this.store.loadDaily();
    }
    if (route !== "history") void this.store.loadActivity();
    const source = url.queryParams["source"] as string | undefined;
    const change = url.queryParams["change"] as string | undefined;
    const path = url.queryParams["doc"] as string | undefined;
    if (source && change && path) {
      const candidates = this.catalog()?.changes.filter((item) => item.sourceId === source && (item.name === change || item.directoryName === change)) ?? [];
      const variant = url.queryParams["variant"];
      const selected = candidates.filter((item) => !variant || item.variant === variant);
      if (selected.length > 1) {
        this.store.chooseReaderCopies(selected, path);
        return;
      }
      const sourceRepos = this.catalog()?.sources.find((item) => item.id === source)?.repositories ?? [];
      if (!this.store.inScope(sourceRepos)) {
        this.store.selectRepositories([...new Set([...(this.selectedRepos() ?? []), ...sourceRepos])]);
        this.store.notify("Repository filter updated to reveal the linked document.");
        void this.refreshData();
      }
      this.store.clearReaderCopies();
      this.store.selectReaderChange(selected[0] ?? null);
      await this.store.loadDocument({ sourceId: source, change, path, variant }, url.queryParams["anchor"]);
    } else {
      this.store.clearReaderDocument();
    }
    this.remember();
    if (this.destroyed) return;
    await this.activateLiveScope();
  }  private documentKey(value: DocumentRequest) { return this.store.readerDocumentKey(value); }
  private stashDraft() { this.store.stashReaderDraft(); }
  private async loadDocument(request: DocumentRequest, anchor?: string, poll = false, skipUnchanged = false): Promise<boolean> {
    return this.store.loadDocument(request, anchor, poll, skipUnchanged);
  }  private renderDocument(value: DocumentContent) { this.store.renderDocument(value); }
  async markRead() { return this.store.markRead(); }
  async markChangeRead() { return this.store.markChangeRead(); }  private stops() {
    const root = document.querySelector(".document-scroll");
    return root ? changeStops(root) : [];
  }
  private syncStops() {
    this.store.setChangeNavigation(this.readMarks() && this.stops().length ? this.stops().length : 0, 0);
  }  changeStatus(marks: ReadMarks) {
    if (marks.incomplete)
      return "Comparison is incomplete; individual passages are not marked. Use Next change to review this document.";
    const count = this.changeCount();
    return this.changePosition()
      ? "Change " + this.changePosition() + " of " + count
      : count + (count === 1 ? " change" : " changes");
  }
  setSourceView(value: boolean) {
    this.store.setReaderSourceView(value);
    setTimeout(() => this.syncStops(), 0);
  }
  /** Moves to the next (1) or previous (-1) change, wrapping at the ends. */
  navigateChange(direction: 1 | -1) {
    const stops = this.stops();
    if (!stops.length) return;
    const position = this.store.nextChangeIndex(direction, stops.length);
    const target = stops[position];
    target.scrollIntoView({ block: "center" });
    (target.querySelector<HTMLElement>("summary") ?? target).focus({ preventScroll: true });
  }
  private useDocument(value: DocumentContent) {
    this.store.rememberDocumentSelection(value.sourceId + ":" + value.change, value.path);
    const key = this.documentKey(value);
    this.store.useDocumentPosition(key);
  }
  taskAnchor(
    task: { number: string | null; text: string; line: number },
    index: number,
  ) {
    return task.number
      ? "task-" + task.number
      : "task-" +
          task.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-") +
          "-" +
          index;
  }
  private attachTaskAnchors() {
    const d = this.document();
    if (!d) return;
    for (const [i, task] of d.tasks.entries()) {
      const node = document.querySelector<HTMLElement>(
        '.markdown [data-start="' + task.line + '"]',
      );
      if (node) node.id = this.taskAnchor(task, i);
    }
  }
  scrollTo(anchor: string, report = true) {
    if (this.sourceView()) {
      this.setSourceView(false);
      setTimeout(() => this.scrollTo(anchor, report), 0);
      return;
    }
    this.attachTaskAnchors();
    let target: HTMLElement | null = null;
    // "note:" cannot be produced by a heading slug, which keeps only letters, digits, "-" and "_".
    if (anchor.startsWith("note:")) {
      target = document.querySelector<HTMLElement>(
        '.markdown [data-review-line="' + Number(anchor.slice(5)) + '"]',
      );
    } else if (anchor.startsWith("line-")) {
      const line = Number(anchor.slice(5));
      const blocks = Array.from(
        document.querySelectorAll<HTMLElement>(".markdown [data-start]"),
      );
      target =
        blocks
          .filter(
            (e) => +e.dataset["start"]! <= line && +e.dataset["end"]! > line,
          )
          .at(-1) ?? null;
    } else {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(".markdown [id]"),
      ).filter((n) => n.id === anchor);
      if (nodes.length === 1) target = nodes[0];
    }
    if (target) {
      target.scrollIntoView({ block: "start" });
      target.focus({ preventScroll: true });
    } else if (report)
      this.store.notify(
        "That section or task is unavailable or ambiguous. The current document is open.",
      );
  }
  selectBlock(event: Event) {
    const element = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-start]",
    );
    if (!element || !this.document()?.canComment) return;
    if (this.saving() || this.documentLoading()) return;
    const start = Number(element.dataset["start"]),
      end = Number(element.dataset["end"]);
    const text = this.document()!
      .text.replace(/\r\n|\r/g, "\n")
      .split("\n")
      .slice(start, end)
      .join("\n");
    this.store.selectPassage({ start, end, text });
  }
  readerKey(event: KeyboardEvent) {
    if (
      event.key === "Enter" &&
      !(event.target as HTMLElement).closest("a,button,input")
    ) {
      this.selectBlock(event);
      event.preventDefault();
    }
  }
  readerClick(event: MouseEvent) {
    const note = (event.target as HTMLElement).closest<HTMLElement>("[data-review-line]");
    if (note) {
      const review = this.reviews().find(r => r.line === Number(note.dataset["reviewLine"]));
      if (!review) return;
      const action = (event.target as HTMLElement).closest<HTMLElement>("[data-review-action]")?.dataset["reviewAction"];
      if (action === "delete") this.requestDeleteReview(review);
      else this.editReview(review);
      return;
    }
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a");
    if (link) {
      event.preventDefault();
      void this.followLink(link.getAttribute("href") ?? "");
      return;
    }
    this.selectBlock(event);
  }
  /** The links of the detail drawer open through the shared external navigation (`external-link.ts`). */
  readonly openExternal = openExternal;
  private async followLink(target: string) {
    if (/^https?:\/\//i.test(target)) {
      window.open(target, "_blank", "noopener,noreferrer");
      return;
    }
    if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("//")) {
      this.store.notify("This link type is unavailable.");
      return;
    }
    const d = this.document();
    if (!d) return;
    try {
      const value = await api<{
        sourceId: string;
        change: string;
        path: string;
        anchor: string | null;
      }>("link", { document: d, target });
      await this.router.navigate(["/" + this.view()], {
        queryParams: {
          source: value.sourceId,
          change: value.change,
          doc: value.path,
          anchor: value.anchor,
        },
      });
    } catch (error) {
      this.report(error);
    }
  }
  async saveComment() { return this.store.saveComment(); }
  editReview(review: Review) {
    this.store.editReview(review);
    setTimeout(() => document.querySelector<HTMLTextAreaElement>('.comment-entry textarea')?.focus(), 0);
  }
  cancelReviewEdit() {
    this.store.cancelReviewEdit();
  }
  requestDeleteReview(review: Review) {
    this.store.requestDeleteReview(review);
    setTimeout(() => document.querySelector<HTMLButtonElement>('.review-delete-confirm button')?.focus(), 0);
  }
  async deleteReview() { return this.store.deleteReview(); }
  async copyLink(anchor?: string) {
    const d = this.document();
    if (!d) return;
    const url = new URL("/" + this.view(), window.location.origin);
    url.searchParams.set("source", d.sourceId);
    url.searchParams.set("change", d.change);
    url.searchParams.set("doc", d.path);
    const variant = this.router.parseUrl(this.router.url).queryParams[
      "variant"
    ];
    if (variant) url.searchParams.set("variant", variant);
    if (anchor) url.searchParams.set("anchor", anchor);
    try {
      await navigator.clipboard.writeText(url.toString());
      this.store.notify("Link copied.");
    } catch {
      this.copyFallback.set(url.toString());
    }
  }
  copyFallback = signal("");
  onScroll(event: Event) {
    this.store.noteReaderScroll();
    const d = this.document();
    if (!d) return;
    this.rememberPosition(
      this.documentKey(d),
      (event.target as HTMLElement).scrollTop,
    );
    this.remember(scrollSaveDelay);
  }
  rememberPosition(key: string, top: number) {
    this.store.rememberDocumentPosition(key, top);
  }
  async openMatch(match: Match) {
    const change = this.catalog()?.changes.find(
      (c) => c.sourceId === match.sourceId && c.variant === match.variant,
    );
    if (change) await this.openChange(change, match.path, "line-" + match.line);
  }
  async openItem(item: Row | Insight, day?: string, ongoing = false) {
    const epoch = ++this.detailEpoch;
    const row =
      "id" in item
        ? item
        : {
            id: item.itemId,
            title: item.title,
            repository: item.repository,
            tickets: item.tickets ?? [],
          };
    this.detail.set(row);
    this.detailDay.set(day ?? null);
    this.observations.set([]);
    this.observationNext.set(null);
    this.detailLoading.set(true);
    this.detailQuery = ongoing ? this.ongoingQuery : this.historyQuery;
    try {
      if (this.detailQuery) {
        const page = await api<ObservationPage>("observations", {
          query: this.detailQuery,
          id: row.id,
          day: day ?? null,
        });
        if (epoch !== this.detailEpoch) return;
        this.observations.set(page.entries);
        this.observationNext.set(page.nextOffset);
        this.observationTotal.set(page.total);
      }
    } catch (error) {
      this.report(error);
    } finally {
      if (epoch === this.detailEpoch) this.detailLoading.set(false);
    }
  }
  async moreObservations() {
    const d = this.detail();
    if (!d || !this.detailQuery || this.observationNext() === null) return;
    const epoch = this.detailEpoch;
    this.detailLoading.set(true);
    try {
      const page = await api<ObservationPage>("observations", {
        query: this.detailQuery,
        id: d.id,
        offset: this.observationNext(),
        day: this.detailDay(),
      });
      if (epoch !== this.detailEpoch) return;
      this.observations.update((e) => [...e, ...page.entries]);
      this.observationNext.set(page.nextOffset);
    } catch (error) {
      this.report(error);
    } finally {
      if (epoch === this.detailEpoch) this.detailLoading.set(false);
    }
  }
  async showAllObservations() {
    const d = this.detail();
    if (!d) return;
    await this.openItem({
      itemId: d.id,
      title: d.title,
      repository: d.repository,
      at: "",
      tickets: d.tickets,
    });
  }
  /** Copies the open work item as Markdown, loading further observation pages up to the bounded maximum first. */
  async copyMarkdown() {
    const d = this.detail();
    if (!d || !this.detailQuery || this.markdownBusy()) return;
    const epoch = this.detailEpoch;
    this.markdownBusy.set(true);
    try {
      let entries = [...this.observations()];
      let next = this.observationNext();
      while (next !== null && entries.length < markdownObservationLimit) {
        const page = await api<ObservationPage>("observations", {
          query: this.detailQuery,
          id: d.id,
          offset: next,
          day: this.detailDay(),
        });
        if (epoch !== this.detailEpoch) return;
        entries = entries.concat(page.entries);
        next = page.nextOffset;
      }
      const text = workItemMarkdown({
        title: d.title,
        repository: d.repository,
        repositoryLabel: this.repositoryLabel(d.repository),
        tickets: d.tickets ?? [],
        changes: d.changes ?? [],
        firstAt: d.firstAt,
        lastAt: d.lastAt,
        status: d.status,
        day: this.detailDay(),
        entries,
        total: this.observationTotal(),
        timezone: this.timezone,
        formatDate: (v) => this.formatDate(v),
        formatDateTime: (v) => this.formatDate(v) + " " + this.formatTime(v),
        statusLabel: (v) => this.statusLabel(v),
      });
      await this.store.copy(text, "Copy this Markdown", "Markdown copied.", true);
    } catch (error) {
      if (epoch === this.detailEpoch) this.report(error);
    } finally {
      this.markdownBusy.set(false);
    }
  }
  associatedChanges() {
    const names = new Set([
      ...(this.detail()?.changes ?? []),
      ...this.observations()
        .map((e) => e.change)
        .filter((x): x is string => x !== null),
    ]);
    return this.filteredChanges().filter(
      (c) =>
        names.has(c.name) &&
        c.repositories.includes(this.detail()?.repository ?? ""),
    );
  }
  private remember(delay = 350) {
    this.store.rememberPreferences(delay);
  }
  /** Transition adapter retained while shell actions still call the former save entry point. */
  persist() {
    return this.store.persistPreferences();
  }
  /** The current route without the Daily view's selected day, which is not remembered. */
  private routeToSave() {
    try {
      const url = new URL(this.router.url, "http://worklog.local");
      if (url.pathname !== "/daily") return this.router.url;
      url.searchParams.delete("day");
      return url.pathname + url.search;
    } catch {
      return this.router.url;
    }
  }
  @HostListener("document:visibilitychange")
  async visibilityChanged() {
    if (document.hidden) {
      this.store.pauseTimeRefresh();
      return;
    }
    this.store.resumeTimeRefresh();
    this.liveSync.requestSnapshot();
    await this.liveSync.resume();
    await this.activateLiveScope();
  }
  @HostListener("window:focus")
  windowFocused() {
    this.store.reevaluateTime();
    void this.liveSync.resume();
  }
  @HostListener("document:keydown", ["$event"])
  keyboard(event: KeyboardEvent) {
    if (
      (event.key === "[" || event.key === "]") &&
      this.document() &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      !(event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable]"))
    ) {
      this.navigateChange(event.key === "]" ? 1 : -1);
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") {
      const target = event.target instanceof Element ? event.target : null;
      const field = target?.closest("textarea,input,select,.review-delete-confirm");
      if (field && (this.document() || this.copies().length || this.detail())) {
        // Escape leaves the field or the confirmation first; it closes the reader only from outside them.
        if (event.isComposing) return;
        if (this.deletingReview()) this.store.clearDeleteReview();
        else if (this.selection() && !this.comment().trim() && !this.editingReview())
          this.store.setReaderSelection(null);
        if (field instanceof HTMLElement && field.matches("textarea,input,select")) field.blur();
        document
          .querySelector<HTMLElement>(".reader")
          ?.focus({ preventScroll: true });
        event.preventDefault();
        return;
      }
      if (this.detail()) {
        this.detail.set(null);
        return;
      }
      if (this.mobileDocumentNavigationOpen()) {
        this.closeMobileDocumentNavigation();
        event.preventDefault();
        return;
      }
      if (this.document() || this.copies().length) {
        void this.closeDocument();
        return;
      }
      this.repoMenu.set(false);
    }
    if (event.key !== "Tab") return;
    const modal =
      document.querySelector<HTMLElement>(".activity-detail") ??
      document.querySelector<HTMLElement>(".reader");
    if (!modal) return;
    const nodes = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]),a[href],input:not([disabled]),textarea,select,[tabindex="0"]',
      ),
    ).filter((e) => e.getClientRects().length > 0);
    const first = nodes[0],
      last = nodes.at(-1);
    if (!first || !last) return;
    if (
      event.shiftKey &&
      (document.activeElement === first || document.activeElement === modal)
    ) {
      last.focus();
      event.preventDefault();
    } else if (
      !event.shiftKey &&
      (document.activeElement === last || document.activeElement === modal)
    ) {
      first.focus();
      event.preventDefault();
    }
  }
}
