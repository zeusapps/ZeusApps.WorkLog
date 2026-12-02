import {
  Component,
  computed,
  inject,
  signal,
  untracked,
  OnDestroy,
  AfterViewInit,
  HostListener,
  ViewChild,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { DomSanitizer } from "@angular/platform-browser";
import { NavigationEnd, Router, RouterOutlet } from "@angular/router";
import {
  api,
  ApiError,
  humanize,
} from "./api";
import { LiveConnectionStatus } from "./live-connection";
import { AppStore } from "./state/app-store";
import { NewestLoads } from "./state/newest-loads";
import type { ViewName } from "./state/with-view-state";
import { RevisionSnapshot } from "./live-updates";
import { LiveSyncService, RefreshContext } from "./state/live-sync";
import { editorPresets } from "./archive";
import { ReaderOverlay } from "./components/reader-overlay";
import { DetailDrawer } from "./components/detail-drawer";
import { ArchiveView } from "./views/archive-view";
import { DailyView } from "./views/daily-view";
import { HistoryView } from "./views/history-view";
import { OngoingView } from "./views/ongoing-view";
import {
  changeKey,
} from "./reviews";
import { validDate } from "./range";
export { documentLimit, positionLimit } from "./state/with-preferences";
import {
  Catalog,
  Change,
  Match,
  Preferences,
  ReviewItem,
} from "./models";

export type { ViewName };

const scrollSaveDelay = 1000;

@Component({
  selector: "worklog-app",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, ArchiveView, DailyView, HistoryView, OngoingView, ReaderOverlay, DetailDrawer],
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
  theme = this.store.theme;
  private dataLoaded = false;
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
  readonly authorizationLostMessage = "Authorization was lost; run `worklog dashboard` again to authorize this browser.";
  /** A short confirmation after a copy action, and the text to copy by hand when the clipboard is unavailable. */
  copyToast = this.store.copyToast;
  manualCopy = this.store.manualCopy;
  repoMenu = signal(false);
  private destroyed = false;
  private startupAttempt?: Promise<void>;
  private autoStartLive = false;
  private catalogEpoch = 0;
  private pendingConnectToken: string | null = null;
  @ViewChild(ReaderOverlay) private readerOverlay!: ReaderOverlay;
  @ViewChild(DetailDrawer) private detailDrawer?: DetailDrawer;
  private navigating = false;
  readonly humanize = humanize;
  readonly editorPresets = editorPresets;
  readonly selectedRepoLabel = computed(() => {
    const selected = this.selectedRepos();
    if (!selected) return "All repositories";
    return selected.length === 1 ? this.store.repositoryLabel(selected[0]) : selected.length + " repositories";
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
  }
  ngAfterViewInit() {
    this.autoStartLive = true;
    void this.start();
  }
  ngOnDestroy() {
    this.store.disposeSession();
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
    this.store.releaseForegroundWaiters();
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
      this.store.reportError(error);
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
  repositoryColor(id: string) {
    return this.store.repositoryPresentation(id).color;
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
  /** Opens the document at a line in the remembered editor. The server resolves the file; only the document identity and line are sent. */
  async openInEditor(
    d: { sourceId: string; change: string; path: string; variant?: string | null },
    line: number,
  ) {
    try {
      await api("open", {
        document: { sourceId: d.sourceId, change: d.change, path: d.path, variant: d.variant ?? null },
        line,
        editor: this.store.editor(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.store.reportError(error);
      else this.store.notify(error instanceof Error ? error.message : String(error));
    }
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
  }
  async openMatch(match: Match) {
    const change = this.catalog()?.changes.find(
      (c) => c.sourceId === match.sourceId && c.variant === match.variant,
    );
    if (change) await this.openChange(change, match.path, "line-" + match.line);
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
    if (this.store.detail()) {
      this.detailDrawer?.handleKeyboard(event);
      return;
    }
    if (this.readerOverlay.handleKeyboard(event)) return;
    if (event.key === "Escape") this.repoMenu.set(false);
  }
}
