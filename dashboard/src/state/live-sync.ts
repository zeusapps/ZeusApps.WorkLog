import { computed, effect, inject, Injectable, Injector, signal, untracked } from "@angular/core";
import { HttpTransportType, HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { LiveConnectionController, LiveConnectionStatus } from "../live-connection";
import { LiveDomain, RefreshQueue, RevisionSnapshot, RevisionTracker, revisionToken } from "../live-updates";
import { AppStore } from "./app-store";
import { REFRESH_JOBS, RefreshJobName } from "./refresh-jobs";
import { DASHBOARD_CLOCK } from "./with-clock";

/** A Reconnecting state shorter than this is a routine reconciliation and does not raise the page-level status bar. */
export const reconnectingGraceMs = 2_000;

/** What a refresh job learns about the reconcile that started it. */
export interface RefreshContext {
  // A reconcile captures this context when it begins. On the `enqueue` and `runNow` paths it is captured when the job starts,
  // with empty `changes`, so `changes` and the epochs describe that start instead.
  /** The domains whose revisions moved. */
  readonly changes: ReadonlySet<LiveDomain>;
  /** The selection epoch when the reconcile began; a job that sees a newer one was superseded by navigation. */
  readonly selectionEpoch: number;
  /** The authorization epoch when the reconcile began. */
  readonly authorizationEpoch: number;
}

/**
 * One part of a declared refresh job (see `refreshJobs`). The job's domains and the order of its parts come from the declaration;
 * a part names the slot it fills. The job's scope joins the segments of its parts, in part order.
 */
export interface RefreshRegistration {
  readonly name: string;
  readonly part: string;
  /**
   * This part's segment of the job scope, or null while the job does not apply (it is then neither enqueued nor run).
   * A part without a segment adds nothing. The job needs at least one segment.
   */
  readonly scope?: () => string | null;
  readonly run: (context: RefreshContext) => Promise<boolean>;
}

/** A job to activate, with the work that replaces its registered parts for this call only. */
export interface RefreshActivation {
  readonly name: RefreshJobName;
  readonly run?: () => Promise<boolean>;
}

/** What only the dashboard shell can answer or do for the service. These notices stay with the shell until roadmap step 5. */
export interface LiveSyncHost {
  report(error: unknown): void;
  /** The live connection lost authorization: the shell drops its own authorization-bound work and tells the user. */
  authorizationLost(): void;
  /** The live connection is authorized again: the shell clears the failure it showed. */
  authorizationRestored(): void;
}

interface Part {
  scope: (() => string | null) | undefined;
  run: ((context: RefreshContext) => Promise<boolean>) | undefined;
}

interface Job {
  readonly name: string;
  readonly depends: readonly LiveDomain[];
  /** The slots, in declared part order. */
  readonly parts: ReadonlyMap<string, Part>;
}

/**
 * The live revision pipeline: the connection, the status the page presents, the refresh queue and the registered refresh jobs.
 * Owners register jobs; a revision snapshot becomes one queue entry per job whose domains moved.
 */
@Injectable({ providedIn: "root" })
export class LiveSyncService {
  /** The last status that was not Reconnecting; written synchronously with every status change so no steady state is missed. */
  private readonly steadyStatus = signal<LiveConnectionStatus>("connecting");
  private readonly liveStatusState = signal<LiveConnectionStatus>("connecting");
  readonly liveStatus = this.liveStatusState.asReadonly();
  /** Set when revision work was postponed because the tab is hidden; that is not a failure. */
  private deferredWhileHidden = false;
  /** True once a Reconnecting state has lasted longer than the grace period; routine reconciliations never reach it. */
  private reconnectingLong = signal(false);
  /** The text of the polite status region: only real state changes are announced, never a routine reconciliation. */
  readonly liveAnnouncement = signal("");
  private liveAnnounced = false;
  /** The status the page presents: a Reconnecting shorter than the grace period keeps showing the previous state. */
  readonly presentedLiveStatus = computed<LiveConnectionStatus>(() => {
    const status = this.liveStatus();
    if (status !== "reconnecting") return status;
    return this.reconnectingLong() ? status : this.steadyStatus();
  });
  /** The page-level bar is for Updates paused and for Reconnecting that outlasts the grace period; Live uses the header indicator only. */
  readonly liveBarVisible = computed(() => {
    const status = this.presentedLiveStatus();
    return status === "paused" || status === "reconnecting";
  });
  readonly lastSuccessfulRefresh = signal<string | null>(null);
  readonly unauthorized = signal(false);
  /** The journal and digest revisions the shell last loaded or applied. */
  private journalRevision: number | undefined;
  private digestRevisionValue: number | undefined;
  /** The next snapshot applies forced, whether or not it moved any domain. */
  private forceSnapshotPending = false;
  get journalSnapshot() { return this.journalRevision; }
  get digestRevision() { return this.digestRevisionValue; }
  liveConnection?: LiveConnectionController;
  /** Whether the live connection exists (it is opened once and not replaced). Read-only for the views that load directly when it does not. */
  get connected(): boolean {
    return this.liveConnection !== undefined;
  }
  readonly revisionTracker = new RevisionTracker();
  private readonly refreshQueue = new RefreshQueue();
  private readonly jobs = new Map<string, Job>();
  private readonly injector = inject(Injector);
  private readonly clock = inject(DASHBOARD_CLOCK);
  private slotsChecked = false;
  private host?: LiveSyncHost;
  private authorizationLossNotified = false;
  private revisionWork: Promise<boolean> | null = null;
  private pendingRevision: { snapshot: RevisionSnapshot; force: boolean } | null = null;
  private supersessionFollowupEpoch = -1;
  /** Counts authorization losses and recoveries; work started under an older value is dropped. */
  authorizationEpoch = 0;
  private destroyed = false;

  constructor() {
    for (const declaration of inject(REFRESH_JOBS)) {
      this.jobs.set(declaration.name, {
        name: declaration.name,
        depends: declaration.depends,
        parts: new Map(declaration.parts.map((id) => [id, { scope: undefined, run: undefined }])),
      });
    }
    effect((onCleanup) => {
      const status = this.liveStatus();
      untracked(() => {
        this.reconnectingLong.set(false);
        if (status === "paused") this.announceLive("Updates paused");
        else if (status === "live") this.announceLive(this.liveAnnounced ? "Live" : "");
      });
      if (status !== "reconnecting") return;
      const timer = setTimeout(() => {
        this.reconnectingLong.set(true);
        this.announceLive("Reconnecting");
      }, reconnectingGraceMs);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** The shell attaches itself once; a second host would silently take over the notices of the first. */
  attach(host: LiveSyncHost) {
    if (this.host) throw new Error("LiveSyncService already has a host.");
    this.host = host;
  }

  /** Seeds revisions from the catalog loaded during startup. */
  seedSnapshot(journal: number | undefined, digests: number | undefined) {
    this.journalRevision = journal;
    this.digestRevisionValue = digests;
  }

  /** Forces the next transport snapshot through reconciliation, even when revisions are unchanged. */
  requestSnapshot() {
    this.forceSnapshotPending = true;
  }

  retry() {
    return this.liveConnection?.retry();
  }

  resume() {
    return this.liveConnection?.resume();
  }

  /** The only writer of the status: it records the last steady (not Reconnecting) state synchronously. */
  setLiveStatus(value: LiveConnectionStatus) {
    if (value !== "reconnecting") this.steadyStatus.set(value);
    this.liveStatusState.set(value);
  }

  private announceLive(text: string) {
    this.liveAnnounced = text !== "" && text !== "Live";
    this.liveAnnouncement.set(text);
  }

  /** Attaches a part to its declared slot. Queue order and part order come from the declaration, not from when this is called. */
  register(registration: RefreshRegistration) {
    const job = this.jobs.get(registration.name);
    if (!job) throw new Error("Refresh " + registration.name + " is not declared.");
    const part = job.parts.get(registration.part);
    if (!part) throw new Error("Refresh " + registration.name + " declares no part " + registration.part + ".");
    if (part.run) throw new Error("Refresh " + registration.name + " part " + registration.part + " is already registered.");
    part.scope = registration.scope;
    part.run = registration.run;
  }

  /** Throws when a declared slot has no owner, or a job provides no scope: a missing owner must fail loudly, not skip a refresh. */
  private ensureComplete() {
    if (this.slotsChecked) return;
    for (const job of this.jobs.values()) {
      for (const [id, part] of job.parts) {
        if (!part.run) throw new Error("Refresh " + job.name + " part " + id + " was never registered.");
      }
      if (![...job.parts.values()].some((part) => part.scope)) throw new Error("Refresh " + job.name + " has no scope.");
    }
    this.slotsChecked = true;
  }

  /** The job's scope: the non-null segments in part order, or null when any part says the job does not apply. */
  private scopeOf(job: Job): string | null {
    const segments: string[] = [];
    for (const part of job.parts.values()) {
      if (!part.scope) continue;
      const segment = part.scope();
      if (segment === null) return null;
      segments.push(segment);
    }
    return segments.join(":");
  }

  /** Runs a job's parts at once, outside the queue. Like `enqueue`, it captures the `RefreshContext` when the job starts, with empty `changes`. */
  runNow(name: string): Promise<boolean> {
    this.ensureComplete();
    const job = this.jobs.get(name);
    return job ? this.runParts(job, this.contextFor(new Set())) : Promise.resolve(true);
  }

  /**
   * Queues one registered job for a revision, with the token its registration builds.
   * `run` replaces the registered work for this call only. A job that does not apply (null scope) is not queued.
   * The registered parts get a `RefreshContext` captured when the job starts, with empty `changes`; a reconcile captures it when it begins.
   */
  enqueue(name: string, target: RevisionSnapshot, retryFailed = false, run?: () => Promise<boolean>): Promise<boolean> {
    this.ensureComplete();
    const job = this.jobs.get(name);
    const scope = job ? this.scopeOf(job) : null;
    if (!job || scope === null) return Promise.resolve(true);
    return this.refreshQueue.enqueue(
      name,
      revisionToken(target, job.depends) + ":" + scope,
      run ?? (() => this.runParts(job, this.contextFor(new Set()))),
      retryFailed,
    );
  }

  /**
   * Refreshes one job: queued against the desired revision when the connection is live, otherwise run now.
   * `run` replaces the registered work for this call only.
   */
  refresh(name: RefreshJobName, options: { retryFailed?: boolean; run?: () => Promise<boolean> } = {}): Promise<boolean> {
    const target = this.revisionTracker.desired();
    if (!this.liveConnection || !target) return options.run ? options.run() : this.runNow(name);
    return this.enqueue(name, target, options.retryFailed ?? false, options.run);
  }

  /**
   * Loads the visible scope when the page comes back. Before the first live revision the visible view must not wait for one
   * (ORCH-023): once the connection exists, any activation loads its own data, and Live still waits for a reconciled revision.
   */
  async activate(jobs: readonly RefreshActivation[], options: { dataLoaded: boolean }) {
    if (this.destroyed || document.hidden) return;
    const target = this.revisionTracker.desired();
    const connection = this.liveConnection;
    if (!target || !connection) {
      if (options.dataLoaded && connection) await Promise.all(jobs.map((job) => (job.run ? job.run() : this.runNow(job.name))));
      return;
    }
    const results = await Promise.all(jobs.map((job) => this.enqueue(job.name, target, false, job.run)));
    if (this.destroyed) return;
    if (results.every(Boolean) && this.revisionTracker.pending().length === 0) connection.markReconciled();
    else connection.markPaused();
  }

  /** Whether the job has failed or has newer work waiting. */
  dirty(name: string) {
    return this.refreshQueue.dirty(name);
  }

  private contextFor(changes: ReadonlySet<LiveDomain>): RefreshContext {
    return { changes, selectionEpoch: this.injector.get(AppStore).navigationEpoch(), authorizationEpoch: this.authorizationEpoch };
  }

  private async runParts(job: Job, context: RefreshContext): Promise<boolean> {
    const parts = [...job.parts.values()];
    if (parts.length === 1) return parts[0].run!(context);
    const results = await Promise.all(parts.map((part) => part.run!(context)));
    return results.every(Boolean);
  }

  /** Opens the live connection once. */
  start() {
    if (this.liveConnection) return;
    this.liveConnection = new LiveConnectionController({
      create: () => new HubConnectionBuilder()
        .withUrl("/api/live", {
          transport: HttpTransportType.WebSockets | HttpTransportType.ServerSentEvents,
          withCredentials: true,
        })
        .configureLogging(LogLevel.None)
        .build(),
      onRevision: (snapshot) => this.receiveRevision(snapshot),
      onSnapshot: async (snapshot) => {
        const force = this.forceSnapshotPending;
        this.forceSnapshotPending = false;
        const success = await this.applyRevisionSnapshot(snapshot, force);
        return !success && this.deferredWhileHidden ? "deferred" : success;
      },
      onStatus: (status) => this.setLiveStatus(status),
      onUnauthorized: () => this.controllerAuthorizationLost(),
      onAuthorized: () => {
        this.authorizationEpoch++;
        this.pendingRevision = null;
        this.unauthorized.set(false);
        this.authorizationLossNotified = false;
        this.host!.authorizationRestored();
      },
    });
    void this.liveConnection.start();
  }

  /** Drops the work that was started under authorization the server no longer accepts. */
  private invalidateAuthorizationState() {
    if (!this.unauthorized()) this.authorizationEpoch++;
    this.unauthorized.set(true);
    this.pendingRevision = null;
    this.refreshQueue.clear();
  }

  /** Invalidates service work and pauses the controller; one host callback covers both REST and transport 401s. */
  invalidateAuthorization() {
    this.invalidateAuthorizationState();
    this.liveConnection?.authorizationLost?.();
    this.notifyAuthorizationLost();
  }

  private controllerAuthorizationLost() {
    this.invalidateAuthorizationState();
    this.notifyAuthorizationLost();
  }

  private notifyAuthorizationLost() {
    if (this.authorizationLossNotified) return;
    this.authorizationLossNotified = true;
    this.host!.authorizationLost();
  }

  /** Stops the connection and cancels queued work for good. */
  destroy() {
    this.destroyed = true;
    this.pendingRevision = null;
    void this.liveConnection?.stop();
    this.refreshQueue.clear();
  }

  receiveRevision(snapshot: RevisionSnapshot): Promise<void> {
    if (this.destroyed || this.unauthorized()) return Promise.resolve();
    // A hidden tab only postpones the work: the status stays as it is until the tab is visible again.
    if (!document.hidden) {
      if (this.liveConnection) this.liveConnection.markReconciling();
      else this.setLiveStatus("reconnecting");
    }
    return this.queueRevisionWork(snapshot, false).then((success) => {
      if (success) this.liveConnection?.markReconciled();
      else if (this.deferredWhileHidden) this.liveConnection?.markDeferred();
      else this.liveConnection?.markPaused();
    });
  }

  applyRevisionSnapshot(snapshot: RevisionSnapshot, forcePending: boolean): Promise<boolean> {
    return this.queueRevisionWork(snapshot, forcePending);
  }

  private queueRevisionWork(snapshot: RevisionSnapshot, forcePending: boolean): Promise<boolean> {
    if (this.destroyed || this.unauthorized()) return Promise.resolve(false);
    if (this.revisionWork) {
      const pending = this.pendingRevision;
      this.pendingRevision = {
        snapshot: pending ? this.mergeRevisionSnapshots(pending.snapshot, snapshot) : snapshot,
        force: forcePending || !!pending?.force,
      };
      return this.revisionWork;
    }
    const work = this.drainRevisionWork(snapshot, forcePending);
    this.revisionWork = work;
    void work.then(() => this.finishRevisionWork(work), () => this.finishRevisionWork(work));
    return work;
  }

  private finishRevisionWork(work: Promise<boolean>) {
    if (this.revisionWork !== work) return;
    this.revisionWork = null;
    const pending = this.pendingRevision;
    this.pendingRevision = null;
    if (pending && !this.destroyed) void this.queueRevisionWork(pending.snapshot, pending.force);
  }

  private async drainRevisionWork(snapshot: RevisionSnapshot, force: boolean): Promise<boolean> {
    const authorizationEpoch = this.authorizationEpoch;
    let success = false;
    let current: { snapshot: RevisionSnapshot; force: boolean } | null = { snapshot, force };
    while (current) {
      if (this.destroyed || this.unauthorized() || authorizationEpoch !== this.authorizationEpoch) return false;
      success = await this.applyRevisionSnapshotNow(current.snapshot, current.force);
      if (this.destroyed || this.unauthorized() || authorizationEpoch !== this.authorizationEpoch) return false;
      current = this.pendingRevision;
      this.pendingRevision = null;
    }
    return success;
  }

  private mergeRevisionSnapshots(left: RevisionSnapshot, right: RevisionSnapshot): RevisionSnapshot {
    if (left.instance !== right.instance) return right;
    return {
      instance: right.instance,
      catalog: Math.max(left.catalog, right.catalog),
      documents: Math.max(left.documents, right.documents),
      journal: Math.max(left.journal, right.journal),
      digests: Math.max(left.digests, right.digests),
      reads: Math.max(left.reads, right.reads),
      dirty: [...new Set([...left.dirty, ...right.dirty])],
    };
  }

  private async applyRevisionSnapshotNow(snapshot: RevisionSnapshot, forcePending: boolean): Promise<boolean> {
    if (this.destroyed || this.unauthorized()) return false;
    const wasDeferred = this.deferredWhileHidden;
    this.deferredWhileHidden = false;
    let change;
    try {
      change = this.revisionTracker.accept(snapshot);
    } catch (error) {
      this.host!.report(error);
      return false;
    }
    const pending = this.revisionTracker.pending();
    if (!change.changed && pending.length === 0) return true;
    if (document.hidden) {
      // Pending work waits for the tab to become visible again; that is not a failure.
      this.deferredWhileHidden = true;
      return false;
    }
    // The first visible apply after a deferral is forced, whichever of focus and visibility arrives first.
    if (!change.changed && !forcePending && !wasDeferred) return false;
    const domains = pending;
    const target = this.revisionTracker.desired();
    if (!target) return false;
    this.journalRevision = target.journal;
    this.digestRevisionValue = target.digests;
    const success = await this.reconcileDomains(target, domains, forcePending || wasDeferred);
    if (this.destroyed) return false;
    if (!success) return false;
    this.revisionTracker.markApplied(target.instance, target, domains);
    if (this.revisionTracker.pending().length !== 0) return false;
    this.supersessionFollowupEpoch = -1;
    this.lastSuccessfulRefresh.set(this.clock.now().toISOString());
    this.liveConnection?.markReconciled();
    return true;
  }

  private async reconcileDomains(target: RevisionSnapshot, domains: readonly LiveDomain[], retryFailed: boolean): Promise<boolean> {
    if (this.destroyed || this.unauthorized()) return false;
    this.ensureComplete();
    const context = this.contextFor(new Set(domains));
    const authorizationEpoch = context.authorizationEpoch;
    const work: Promise<boolean>[] = [];
    for (const job of this.jobs.values()) {
      if (!job.depends.some((domain) => context.changes.has(domain))) continue;
      const scope = this.scopeOf(job);
      if (scope === null) continue;
      const token = revisionToken(target, job.depends) + ":" + scope;
      work.push(this.refreshQueue.enqueue(job.name, token, () => this.runParts(job, context), retryFailed));
    }
    const results = await Promise.all(work);
    if (this.destroyed || this.unauthorized() || authorizationEpoch !== this.authorizationEpoch) return false;
    const selectionEpoch = this.injector.get(AppStore).navigationEpoch();
    if (context.selectionEpoch !== selectionEpoch) {
      if (this.supersessionFollowupEpoch !== selectionEpoch) {
        this.supersessionFollowupEpoch = selectionEpoch;
        const pending = this.pendingRevision;
        this.pendingRevision = {
          snapshot: pending ? this.mergeRevisionSnapshots(pending.snapshot, target) : target,
          force: true,
        };
      }
      return false;
    }
    return results.every(Boolean);
  }
}
