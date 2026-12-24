import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  signal,
  ViewChild,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { humanize } from "../api";
import { LiveConnectionStatus } from "../live-connection";
import { editorPresets } from "../archive";
import type { Change, Match, ReviewItem } from "../models";
import type { ViewName } from "../state/with-view-state";
import { AppStore } from "../state/app-store";
import { openAddress } from "../external-link";
import { guardLinks } from "../link-guard";
import { LiveSyncService } from "../state/live-sync";
import { DashboardCoordinator } from "../dashboard-coordinator";
import { ReaderOverlay } from "./reader-overlay";
import { DetailDrawer } from "./detail-drawer";
import { ArchiveView } from "../views/archive-view";
import { DailyView } from "../views/daily-view";
import { HistoryView } from "../views/history-view";
import { OngoingView } from "../views/ongoing-view";

@Component({
  selector: "dashboard-shell",
  standalone: true,
  imports: [CommonModule, FormsModule, ArchiveView, DailyView, HistoryView, OngoingView, ReaderOverlay, DetailDrawer],
  templateUrl: "./dashboard-shell.html",
  styleUrl: "./dashboard-shell.scss",
})
export class DashboardShell implements AfterViewInit, OnDestroy {
  readonly store = inject(AppStore);
  readonly coordinator = inject(DashboardCoordinator);
  private readonly liveSync = inject(LiveSyncService);
  private readonly host = inject(ElementRef) as ElementRef<HTMLElement>;

  readonly catalog = this.store.catalog;
  readonly selectedRepos = this.store.selectedRepos;
  readonly view = this.store.view;
  readonly ready = this.store.ready;
  readonly presentedLiveStatus = this.liveSync.presentedLiveStatus;
  readonly liveBarVisible = this.liveSync.liveBarVisible;
  readonly liveAnnouncement = this.liveSync.liveAnnouncement;
  readonly lastSuccessfulRefresh = this.liveSync.lastSuccessfulRefresh;
  readonly unauthorized = this.liveSync.unauthorized;
  readonly startupRetrying = this.store.startupRetrying;
  readonly error = this.store.error;
  readonly notice = this.store.notice;
  readonly theme = this.store.theme;
  readonly versionLabel = this.store.versionLabel;
  readonly preferencesNotice = this.store.preferencesNotice;
  readonly copyToast = this.store.copyToast;
  readonly manualCopy = this.store.manualCopy;
  private readonly removeLinkGuard = guardLinks(globalThis.document, (url) => {
    openAddress(url).catch((error) => this.store.reportError(error));
  });
  readonly liveRetrying = signal(false);
  readonly repoMenu = signal(false);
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

  ngAfterViewInit() { this.coordinator.presentationReady(); }
  ngOnDestroy() {
    this.removeLinkGuard();
    this.store.disposeSession();
  }

  async retryStartup() { await this.coordinator.retryStartup(); }
  private keepFocusOffRetry(event: Event | undefined, target: HTMLElement | null | undefined) {
    const button = event?.currentTarget as HTMLElement | null | undefined;
    if (!button || !target || globalThis.document?.activeElement !== button) return;
    target.focus({ preventScroll: true });
  }
  async retryLiveUpdates(event?: Event) {
    const button = event?.currentTarget as HTMLElement | null | undefined;
    const target = this.host.nativeElement.querySelector<HTMLElement>("[data-testid=live-indicator]")
      ?? this.host.nativeElement.querySelector<HTMLElement>("main");
    this.keepFocusOffRetry(event, target);
    if (!this.liveSync.connected) return;
    this.liveSync.requestSnapshot();
    this.liveRetrying.set(true);
    try { await this.liveSync.retry(); }
    finally { this.liveRetrying.set(false); }
  }
  presentedLabel() { return this.labelFor(this.presentedLiveStatus()); }
  private labelFor(status: LiveConnectionStatus) {
    return status === "live" ? "Live" : status === "connecting" ? "Connecting…" : status === "reconnecting" ? "Reconnecting" : "Updates paused";
  }
  liveIndicatorLabel() { return this.presentedLabel() + " · " + this.lastRefreshLabel(); }
  lastRefreshLabel() {
    const value = this.lastSuccessfulRefresh();
    if (!value) return "No successful live refresh yet";
    return "Last successful refresh " + this.store.formatDateTime(value);
  }
  toggleTheme() {
    const theme = this.theme() === "dark" ? "light" : "dark";
    this.store.setThemePreference(theme);
    document.documentElement.dataset["theme"] = theme;
    this.store.rememberPreferences();
  }
  setEditor(value: unknown) {
    this.store.setEditorPreference(value);
    this.store.rememberPreferences();
  }
  async openInEditor(d: { sourceId: string; change: string; path: string; variant?: string | null }, line: number) {
    await this.coordinator.openInEditor(d, line);
  }
  async openReview(item: ReviewItem) { await this.coordinator.openReview(item); }
  toggleRepository(id: string) {
    const current = this.selectedRepos();
    this.store.selectRepositories(current === null ? [id] : current.includes(id) ? current.filter((r) => r !== id) : [...current, id]);
    if (this.selectedRepos()?.length === 0) this.store.selectRepositories(null);
    void this.scopeChanged();
  }
  selectAll() { this.store.selectRepositories(null); void this.scopeChanged(); }
  private async scopeChanged() { this.repoMenu.set(false); await this.coordinator.scopeChanged(); }
  async changeView(view: ViewName) { await this.coordinator.changeView(view); }
  async refreshData() { await this.coordinator.refreshData(); }
  rememberDaily() {
    this.store.setDailyPreference({ format: this.store.dailyFormat(), links: this.store.dailyLinks() });
    this.store.rememberPreferences();
  }
  rememberBoardOrder(order: string[]) {
    this.store.setBoardPreference(order);
    this.store.rememberPreferences();
  }
  async acceptedHistoryTimezone() {
    this.store.rearmTimeRefresh();
    this.store.rememberPreferences();
    await this.refreshData();
  }
  rememberHistory() { this.store.rememberPreferences(); }
  async focusHistoryDay(date: string) { this.store.focusHistoryDay(date); await this.store.loadHistory(); }
  async openChange(change: Change, path?: string, anchor?: string) { await this.coordinator.openChange(change, path, anchor); }
  async openMatch(match: Match) { await this.coordinator.openMatch(match); }

  @HostListener("document:visibilitychange") async visibilityChanged() { await this.coordinator.visibilityChanged(); }
  @HostListener("window:focus") windowFocused() { this.coordinator.windowFocused(); }
  @HostListener("document:keydown", ["$event"]) keyboard(event: KeyboardEvent) {
    if (this.store.detail()) { this.detailDrawer?.handleKeyboard(event); return; }
    if (this.readerOverlay.handleKeyboard(event)) return;
    if (event.key === "Escape") this.repoMenu.set(false);
  }
}
