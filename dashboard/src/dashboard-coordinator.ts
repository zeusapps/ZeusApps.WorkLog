import { Injectable, inject } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { ApiError, api } from "./api";
import type { Catalog, Preferences, Change, Match, ReviewItem } from "./models";
import type { ViewName } from "./state/with-view-state";
import { AppStore } from "./state/app-store";
import { LiveSyncService } from "./state/live-sync";
import { validDate } from "./range";

/** Browser capabilities used by startup and theme restoration; the coordinator never reads DOM globals. */
export interface DashboardBrowserAdapter {
  readLaunchLocation(): { hash: string; pathname: string; search: string };
  removeLaunchFragment(pathname: string, search: string): void;
  applyTheme(theme: "dark" | "light"): void;
  isHidden(): boolean;
}

@Injectable({ providedIn: "root" })
export class DashboardCoordinator {
  private readonly router = inject(Router);
  private readonly store = inject(AppStore);
  private readonly liveSync = inject(LiveSyncService);
  private browser?: DashboardBrowserAdapter;
  private routerSubscription?: { unsubscribe(): void };
  private startupAttempt?: Promise<void>;
  private pendingConnectToken: string | null = null;
  private dataLoaded = false;
  private disposed = false;
  private presentationAttached = false;
  private autoStartLive = false;

  attach(browser: DashboardBrowserAdapter) {
    if (this.browser) throw new Error("Dashboard coordinator is already attached.");
    this.browser = browser;
    this.routerSubscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd && this.store.ready() && this.isActive())
        void this.routeChanged();
    });
    this.store.registerSessionShell({
      authorizationLost: () => {
        this.store.invalidateReaderDocument();
        this.store.notify("Authorization was lost; run `worklog dashboard` again to authorize this browser.");
      },
      dispose: () => this.dispose(),
    });
    this.store.registerPreferencesShell({
      ready: () => this.store.ready(),
      routeToSave: () => {
        try {
          const url = new URL(this.router.url, "http://worklog.local");
          if (url.pathname !== "/daily") return this.router.url;
          url.searchParams.delete("day");
          return url.pathname + url.search;
        } catch { return this.router.url; }
      },
    });
  }

  /** Called after the presentation host and its child query targets exist. */
  presentationReady() {
    if (!this.isActive()) return;
    this.presentationAttached = true;
    this.autoStartLive = true;
    void this.start();
  }

  private isActive() { return !this.disposed && !this.store.sessionDisposed(); }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.store.setStartupRetrying(false);
    this.pendingConnectToken = null;
    this.routerSubscription?.unsubscribe();
    this.routerSubscription = undefined;
    this.browser = undefined;
    this.store.disposeReader();
    this.store.invalidateNavigation();
    this.store.invalidateHistoryLoads();
    this.store.disposeOngoing();
    this.store.invalidateSearch();
    this.store.disposeReviewState();
    this.store.releaseForegroundWaiters();
    this.store.destroyTimeRefresh();
    this.store.destroyPreferences();
  }

  async start() {
    if (!this.isActive() || this.store.ready()) return;
    if (this.startupAttempt) return this.startupAttempt;
    this.store.setStartupRetrying(true);
    const attempt = this.initializeStart();
    this.startupAttempt = attempt;
    try { await attempt; }
    finally {
      if (this.startupAttempt === attempt) this.startupAttempt = undefined;
      if (this.isActive()) this.store.setStartupRetrying(false);
    }
  }

  async retryStartup() {
    if (!this.isActive() || this.startupAttempt || this.store.ready()) return;
    this.store.clearError();
    this.liveSync.unauthorized.set(false);
    await this.start();
  }

  private async initializeStart() {
    try {
      const browser = this.browser;
      if (!browser || !this.isActive()) return;
      const location = browser.readLaunchLocation();
      const token = new URLSearchParams(location.hash.slice(1)).get("connect");
      if (token && this.pendingConnectToken === null) {
        this.pendingConnectToken = token;
        browser.removeLaunchFragment(location.pathname, location.search);
      }
      let verifiedInfo: { timezone: string; version?: string } | undefined;
      if (this.pendingConnectToken !== null) {
        try {
          await api("bootstrap", { token: this.pendingConnectToken });
          if (!this.isActive()) return;
          this.pendingConnectToken = null;
        } catch (error) {
          if (!this.isActive()) return;
          if (!(error instanceof ApiError && error.status === 401)) throw error;
          this.pendingConnectToken = null;
          verifiedInfo = await api<{ timezone: string; version?: string }>("info");
          if (!this.isActive()) return;
        }
      }
      const [catalog, state, info] = await Promise.all([
        api<Catalog>("catalog"), api<Preferences>("state"),
        verifiedInfo ? Promise.resolve(verifiedInfo) : api<{ timezone: string; version?: string }>("info"),
      ]);
      if (!this.isActive()) return;
      this.store.catalogLoaded(catalog);
      this.store.setVersionLabel(info.version ?? "");
      this.store.restorePreferences(state);
      this.store.restoreBoardOrder(Array.isArray(state.board?.order) ? state.board.order.filter((key) => typeof key === "string") : []);
      this.store.restoreDaily(state.daily);
      this.browser?.applyTheme(this.store.theme());
      const known = new Set(catalog.repositories.map((repo) => repo.id));
      const saved = state.repositories?.filter((repo) => known.has(repo));
      this.store.selectRepositories(saved?.length ? saved : state.repositories === null ? null : catalog.launchRepository ? [catalog.launchRepository] : null);
      await this.store.restoreHistory(state.history, info.timezone);
      if (!this.isActive()) return;
      this.liveSync.seedSnapshot(catalog.journalSnapshot, catalog.digestRevision);
      this.store.setReady(true);
      const launch = this.browser?.readLaunchLocation();
      if (launch?.pathname === "/" && !launch.search && state.lastRoute) {
        await this.router.navigateByUrl(state.lastRoute);
        if (!this.isActive()) return;
      } else {
        await this.routeChanged();
        if (!this.isActive()) return;
      }
      this.dataLoaded = true;
      await this.refreshData();
      if (!this.isActive()) return;
      await this.refreshOverview();
      if (!this.isActive()) return;
      if (this.autoStartLive) this.liveSync.start();
      if (!this.isActive()) return;
      this.store.startTimeRefresh();
    } catch (error) {
      if (this.isActive()) this.store.reportError(error);
    }
  }

  async activateLiveScope(view: ViewName) {
    if (!this.isActive()) return;
    await this.liveSync.activate(
      view === "daily" ? [{ name: "journal-view" }, { name: "daily-digest", run: this.store.guardedDaily }] : [{ name: "journal-view" }],
      { dataLoaded: this.dataLoaded },
    );
  }

  async refreshData() {
    await Promise.all([this.store.loadHistory(), this.store.loadOngoing(), this.store.refreshDaily(true)]);
  }
  async refreshOverview() {
    await Promise.all([this.store.loadReviews(), this.store.loadReadSummary()]);
  }
  async scopeChanged() {
    if (!this.isActive()) return;
    this.store.clearSearchResults();
    this.store.rememberPreferences();
    void this.store.loadReviews();
    void this.store.loadActivity();
    await this.refreshData();
    if (!this.isActive()) return;
    if (this.store.searchText().trim()) void this.store.search();
  }
  async changeView(view: ViewName) { await this.router.navigate(["/" + view]); }
  async openChange(change: Change, path?: string, anchor?: string) {
    if (!this.isActive()) return;
    this.store.clearReaderCopies();
    const same = this.store.catalog()?.changes.filter((candidate) => candidate.sourceId === change.sourceId && (candidate.name === change.name || candidate.directoryName === change.name)) ?? [];
    const key = change.sourceId + ":" + change.name;
    const remembered = this.store.preferences().documents?.[key];
    const file = path ?? (remembered && change.documents.some((doc) => doc.path === remembered) ? remembered : change.documents[0]?.path);
    if (!file) { this.store.notify("This change has no readable Markdown documents."); return; }
    await this.router.navigate(["/" + this.store.view()], { queryParams: {
      source: change.sourceId, change: change.name, doc: file, anchor: anchor ?? null,
      variant: same.length > 1 ? change.variant : null,
    } });
  }
  async openMatch(match: Match) {
    const change = this.store.catalog()?.changes.find((candidate) => candidate.sourceId === match.sourceId && candidate.variant === match.variant);
    if (change) await this.openChange(change, match.path, "line-" + match.line);
  }
  async openInEditor(document: { sourceId: string; change: string; path: string; variant?: string | null }, line: number) {
    if (!this.isActive()) return;
    try {
      await api("open", {
        document: { sourceId: document.sourceId, change: document.change, path: document.path, variant: document.variant ?? null },
        line,
        editor: this.store.editor(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.store.reportError(error);
      else this.store.notify(error instanceof Error ? error.message : String(error));
    }
  }
  async openReview(item: ReviewItem) {
    if (!this.isActive()) return;
    const change = this.store.catalog()?.changes.find((candidate) => candidate.sourceId === item.sourceId && candidate.variant === item.variant);
    if (!change) {
      this.store.notify("That change is no longer available. The overview refreshes with the next catalog update.");
      return;
    }
    await this.openChange(change, item.path, "note:" + item.line);
  }
  async routeChanged() {
    if (!this.isActive()) return;
    const url = this.router.parseUrl(this.router.url);
    const route = url.root.children["primary"]?.segments[0]?.path;
    const previous = this.store.view();
    this.store.navigated(route === "history" ? "history" : route === "archive" ? "archive" : route === "daily" ? "daily" : "ongoing");
    if (route === "daily") {
      const wanted = validDate(url.queryParams["day"]) ? url.queryParams["day"] : null;
      const changed = this.store.dailyRouted(wanted, previous);
      if (changed && this.dataLoaded && !this.liveSync.connected) void this.store.loadDaily();
    }
    if (route !== "history") void this.store.loadActivity();
    const source = url.queryParams["source"] as string | undefined;
    const change = url.queryParams["change"] as string | undefined;
    const path = url.queryParams["doc"] as string | undefined;
    if (source && change && path) {
      const catalog = this.store.catalog();
      const candidates = catalog?.changes.filter((item) => item.sourceId === source && (item.name === change || item.directoryName === change)) ?? [];
      const variant = url.queryParams["variant"];
      const selected = candidates.filter((item) => !variant || item.variant === variant);
      if (selected.length > 1) { this.store.chooseReaderCopies(selected, path); return; }
      const sourceRepos = catalog?.sources.find((item) => item.id === source)?.repositories ?? [];
      if (!this.store.inScope(sourceRepos)) {
        this.store.selectRepositories([...new Set([...(this.store.selectedRepos() ?? []), ...sourceRepos])]);
        this.store.notify("Repository filter updated to reveal the linked document.");
        void this.refreshData();
      }
      this.store.clearReaderCopies();
      this.store.selectReaderChange(selected[0] ?? null);
      await this.store.loadDocument({ sourceId: source, change, path, variant }, url.queryParams["anchor"]);
      if (!this.isActive()) return;
    } else this.store.clearReaderDocument();
    this.store.rememberPreferences();
    if (!this.isActive()) return;
    await this.activateLiveScope(this.store.view());
  }
  async visibilityChanged() {
    if (!this.isActive()) return;
    if (this.browser?.isHidden()) { this.store.pauseTimeRefresh(); return; }
    this.store.resumeTimeRefresh();
    this.liveSync.requestSnapshot();
    await this.liveSync.resume();
    if (!this.isActive()) return;
    await this.activateLiveScope(this.store.view());
  }
  windowFocused() {
    if (!this.isActive()) return;
    this.store.reevaluateTime();
    void this.liveSync.resume();
  }

  get isPresentationAttached() { return this.presentationAttached; }
}
