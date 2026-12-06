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
import { Router, RouterOutlet } from "@angular/router";
import {
  humanize,
} from "./api";
import { LiveConnectionStatus } from "./live-connection";
import { AppStore } from "./state/app-store";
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
import { DashboardCoordinator } from "./dashboard-coordinator";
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
  private readonly coordinator = inject(DashboardCoordinator);
  readonly store = inject(AppStore);
  private readonly liveSync = inject(LiveSyncService);
  /** Transition aliases: the same signal instances the store keeps. They are read-only; every write goes through a store intent. */
  catalog = this.store.catalog;
  selectedRepos = this.store.selectedRepos;
  get preferences(): Preferences { return this.store.preferences(); }
  view = this.store.view;
  ready = this.store.ready;
  readonly liveStatus = this.liveSync.liveStatus;
  readonly presentedLiveStatus = this.liveSync.presentedLiveStatus;
  readonly liveBarVisible = this.liveSync.liveBarVisible;
  liveAnnouncement = this.liveSync.liveAnnouncement;
  liveRetrying = signal(false);
  lastSuccessfulRefresh = this.liveSync.lastSuccessfulRefresh;
  unauthorized = this.liveSync.unauthorized;
  startupRetrying = this.store.startupRetrying;
  error = this.store.error;
  notice = this.store.notice;
  theme = this.store.theme;
  /** The reporting timezone lives in the store. It is read untracked, as the plain field it replaced was. */
  get timezone() {
    return untracked(() => this.store.timezone());
  }
  set timezone(value: string) {
    this.store.setTimezone(value);
  }
  /** The running application's one version label (plain version, or the development label). Empty when unknown. */
  versionLabel = this.store.versionLabel;
  preferencesNotice = this.store.preferencesNotice;
  /** A short confirmation after a copy action, and the text to copy by hand when the clipboard is unavailable. */
  copyToast = this.store.copyToast;
  manualCopy = this.store.manualCopy;
  repoMenu = signal(false);
  @ViewChild(ReaderOverlay) private readerOverlay!: ReaderOverlay;
  @ViewChild(DetailDrawer) private detailDrawer?: DetailDrawer;
  readonly humanize = humanize;
  readonly editorPresets = editorPresets;
  readonly selectedRepoLabel = computed(() => {
    const selected = this.selectedRepos();
    if (!selected) return "All repositories";
    return selected.length === 1 ? this.store.repositoryLabel(selected[0]) : selected.length + " repositories";
  });
  constructor() {
    this.coordinator.attach({
      readLaunchLocation: () => ({ hash: window.location.hash, pathname: window.location.pathname, search: window.location.search }),
      removeLaunchFragment: (pathname, search) => window.history.replaceState(null, "", pathname + search),
      applyTheme: (theme) => { document.documentElement.dataset["theme"] = theme; },
      isHidden: () => document.hidden,
    });
  }
  ngAfterViewInit() {
    this.coordinator.presentationReady();
  }
  ngOnDestroy() {
    this.store.disposeSession();
  }
  async retryStartup() {
    await this.coordinator.retryStartup();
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
    await this.coordinator.activateLiveScope(this.view());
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
    await this.coordinator.refreshOverview();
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
    await this.coordinator.openInEditor(d, line);
  }
  async openReview(item: ReviewItem) {
    await this.coordinator.openReview(item);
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
    await this.coordinator.scopeChanged();
  }
  async changeView(view: ViewName) {
    await this.coordinator.changeView(view);
  }
  async refreshData() {
    await this.coordinator.refreshData();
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
    await this.coordinator.openChange(change, path, anchor);
  }
  private routeChanged() { return this.coordinator.routeChanged(); }
  async openMatch(match: Match) {
    await this.coordinator.openMatch(match);
  }
  private remember(delay = 350) {
    this.store.rememberPreferences(delay);
  }
  /** Transition adapter retained while shell actions still call the former save entry point. */
  persist() {
    return this.store.persistPreferences();
  }
  @HostListener("document:visibilitychange")
  async visibilityChanged() {
    await this.coordinator.visibilityChanged();
  }
  @HostListener("window:focus")
  windowFocused() {
    this.coordinator.windowFocused();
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
