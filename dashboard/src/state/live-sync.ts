import { computed, effect, Injectable, signal, untracked } from "@angular/core";
import { HttpTransportType, HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { LiveConnectionController, LiveConnectionStatus } from "../live-connection";
import { LiveDomain, RefreshQueue, RevisionSnapshot, RevisionTracker, revisionToken } from "../live-updates";

/** A Reconnecting state shorter than this is a routine reconciliation and does not raise the page-level status bar. */
export const reconnectingGraceMs = 2_000;

/** What a refresh job learns about the reconcile that started it. */
export interface RefreshContext {
  /** The domains whose revisions moved. */
  readonly changes: ReadonlySet<LiveDomain>;
  /** The selection epoch when the reconcile began; a job that sees a newer one was superseded by navigation. */
  readonly selectionEpoch: number;
  /** The authorization epoch when the reconcile began. */
  readonly authorizationEpoch: number;
}

/**
 * One refresh owned by a view or store. Registrations that share a name are parts of one job: the job's token is built
 * from the shared `depends` and the one `scope`, and its parts run together in registration order.
 */
export interface RefreshRegistration {
  readonly name: string;
  readonly depends: readonly LiveDomain[];
  /** The job's scope string, or null while the job does not apply (it is then neither enqueued nor run). Exactly one part provides it. */
  readonly scope?: () => string | null;
  readonly run: (context: RefreshContext) => Promise<boolean>;
}

/** What only the dashboard shell can answer or do for the service. */
export interface LiveSyncHost {
  /** Counts navigations; a reconcile that began before one is superseded and gets a forced follow-up. */
  selectionEpoch(): number;
  now(): Date;
  report(error: unknown): void;
  /** The live connection lost authorization: the shell drops its own authorization-bound work and tells the user. */
  authorizationLost(): void;
  /** The live connection is authorized again: the shell clears the failure it showed. */
  authorizationRestored(): void;
}

interface Job {
  readonly name: string;
  readonly depends: readonly LiveDomain[];
  scope: (() => string | null) | undefined;
  readonly parts: ((context: RefreshContext) => Promise<boolean>)[];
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
  journalSnapshot: number | undefined;
  digestRevision: number | undefined;
  /** The next snapshot applies forced, whether or not it moved any domain. */
  forceNextSnapshot = false;
  liveConnection?: LiveConnectionController;
  readonly revisionTracker = new RevisionTracker();
  private readonly refreshQueue = new RefreshQueue();
  private readonly jobs = new Map<string, Job>();
  private host?: LiveSyncHost;
  private revisionWork: Promise<boolean> | null = null;
  private pendingRevision: { snapshot: RevisionSnapshot; force: boolean } | null = null;
  private supersessionFollowupEpoch = -1;
  /** Counts authorization losses and recoveries; work started under an older value is dropped. */
  authorizationEpoch = 0;
  private destroyed = false;

  constructor() {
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

  attach(host: LiveSyncHost) {
    this.host = host;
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

  /** Adds a refresh. A new name appends a job; a repeated name adds a part to that job. */
  register(registration: RefreshRegistration) {
    let job = this.jobs.get(registration.name);
    if (!job) {
      job = { name: registration.name, depends: registration.depends, scope: undefined, parts: [] };
      this.jobs.set(registration.name, job);
    } else if (job.depends.join() !== registration.depends.join()) {
      throw new Error("Refresh " + registration.name + " is registered with different domains.");
    }
    if (registration.scope) {
      if (job.scope) throw new Error("Refresh " + registration.name + " has two scopes.");
      job.scope = registration.scope;
    }
    job.parts.push(registration.run);
  }

  /** Runs a job's parts at once, outside the queue. */
  runNow(name: string): Promise<boolean> {
    const job = this.jobs.get(name);
    return job ? this.runParts(job, this.contextFor(new Set())) : Promise.resolve(true);
  }

  /**
   * Queues one registered job for a revision, with the token its registration builds.
   * `run` replaces the registered work for this call only. A job that does not apply (null scope) is not queued.
   */
  enqueue(name: string, target: RevisionSnapshot, retryFailed = false, run?: () => Promise<boolean>): Promise<boolean> {
    const job = this.jobs.get(name);
    const scope = job?.scope?.() ?? null;
    if (!job || scope === null) return Promise.resolve(true);
    return this.refreshQueue.enqueue(
      name,
      revisionToken(target, job.depends) + ":" + scope,
      run ?? (() => this.runParts(job, this.contextFor(new Set()))),
      retryFailed,
    );
  }

  /** Whether the job has failed or has newer work waiting. */
  dirty(name: string) {
    return this.refreshQueue.dirty(name);
  }

  private contextFor(changes: ReadonlySet<LiveDomain>): RefreshContext {
    return { changes, selectionEpoch: this.host!.selectionEpoch(), authorizationEpoch: this.authorizationEpoch };
  }

  private async runParts(job: Job, context: RefreshContext): Promise<boolean> {
    if (job.parts.length === 1) return job.parts[0](context);
    const results = await Promise.all(job.parts.map((part) => part(context)));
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
        const force = this.forceNextSnapshot;
        this.forceNextSnapshot = false;
        const success = await this.applyRevisionSnapshot(snapshot, force);
        return !success && this.deferredWhileHidden ? "deferred" : success;
      },
      onStatus: (status) => this.setLiveStatus(status),
      onUnauthorized: () => this.host!.authorizationLost(),
      onAuthorized: () => {
        this.authorizationEpoch++;
        this.pendingRevision = null;
        this.unauthorized.set(false);
        this.host!.authorizationRestored();
      },
    });
    void this.liveConnection.start();
  }

  /** Drops the work that was started under authorization the server no longer accepts. */
  invalidateAuthorization() {
    if (!this.unauthorized()) this.authorizationEpoch++;
    this.unauthorized.set(true);
    this.pendingRevision = null;
    this.refreshQueue.clear();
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
    this.journalSnapshot = target.journal;
    this.digestRevision = target.digests;
    const success = await this.reconcileDomains(target, domains, forcePending || wasDeferred);
    if (this.destroyed) return false;
    if (!success) return false;
    this.revisionTracker.markApplied(target.instance, target, domains);
    if (this.revisionTracker.pending().length !== 0) return false;
    this.supersessionFollowupEpoch = -1;
    this.lastSuccessfulRefresh.set(this.host!.now().toISOString());
    this.liveConnection?.markReconciled();
    return true;
  }

  private async reconcileDomains(target: RevisionSnapshot, domains: readonly LiveDomain[], retryFailed: boolean): Promise<boolean> {
    if (this.destroyed || this.unauthorized()) return false;
    const context = this.contextFor(new Set(domains));
    const authorizationEpoch = context.authorizationEpoch;
    const work: Promise<boolean>[] = [];
    for (const job of this.jobs.values()) {
      if (!job.depends.some((domain) => context.changes.has(domain))) continue;
      const scope = job.scope?.() ?? null;
      if (scope === null) continue;
      const token = revisionToken(target, job.depends) + ":" + scope;
      work.push(this.refreshQueue.enqueue(job.name, token, () => this.runParts(job, context), retryFailed));
    }
    const results = await Promise.all(work);
    if (this.destroyed || this.unauthorized() || authorizationEpoch !== this.authorizationEpoch) return false;
    const selectionEpoch = this.host!.selectionEpoch();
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
