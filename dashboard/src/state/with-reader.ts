import { computed, inject } from "@angular/core";
import { DomSanitizer, SafeHtml } from "@angular/platform-browser";
import { patchState, signalStoreFeature, type, withComputed, withHooks, withMethods, withState } from "@ngrx/signals";
import { ApiError, api } from "../api";
import { removedReviews, updatedDocuments, baselineKey, changeKey } from "../reviews";
import { renderMarkdown, Review } from "../markdown";
import { readMarks, ReadMarks, sourceSegments } from "../diff";
import { groupDocuments } from "../document-navigation";
import {
  Catalog, Change, DocumentContent, DocumentRequest, DocumentUnchanged, Preferences,
  ReadBaseline, ReadMarkResult, ReviewList, Selection,
} from "../models";
import { LiveSyncService, RefreshContext } from "./live-sync";
import { injectStoreSelf } from "./app-store";
import { NewestLoads } from "./newest-loads";
import { withPreferences } from "./with-preferences";
import { withLiveRefresh } from "./with-live-refresh";
import { ViewName } from "./with-view-state";

export interface ReaderFocusKey { id?: string; start?: string; reviewLine?: string }
export interface ReaderLoadCapture {
  readonly scrollTop: number;
  readonly currentHeading?: string;
  readonly focus: ReaderFocusKey | null;
  readonly navigationFocusToken?: string;
}
export interface ReaderLoadPresentation {
  readonly documentKey: string;
  readonly renderToken: number;
  readonly anchor?: string;
  readonly same: boolean;
  readonly poll: boolean;
  readonly capture: ReaderLoadCapture;
}
export interface ReaderBaselineCapture {
  readonly scrollTop: number | null;
  readonly focus: ReaderFocusKey | null;
  readonly focusToken?: string;
}
export interface ReaderBaselinePresentation {
  readonly documentKey: string;
  readonly selectionEpoch: number;
  readonly documentRevision: string;
  readonly scrollTop: number | undefined;
  readonly scrollEpoch: number;
  readonly capture: ReaderBaselineCapture;
}

/** The narrow DOM adapter required while the existing reader markup remains in App. */
export interface ReaderPresentationBridge {
  captureLoad(same: boolean, poll: boolean): ReaderLoadCapture;
  releaseLoadCapture(capture: ReaderLoadCapture): void;
  scheduleLoadRestore(plan: ReaderLoadPresentation, isCurrent: () => boolean, complete: () => void): void;
  captureBaseline(positionRestorePending: boolean): ReaderBaselineCapture;
  releaseBaselineCapture(capture: ReaderBaselineCapture): void;
  currentScrollTop(): number | null;
  scheduleBaselineRestore(plan: ReaderBaselinePresentation, isCurrent: () => boolean, complete: () => void): void;
  scheduleTaskAnchors(): void;
  syncStops(): number;
  cancel(): void;
}

type ReaderSelf = {
  document: import("@angular/core").Signal<DocumentContent | null>;
  documentLoading: import("@angular/core").Signal<boolean>;
  saving: import("@angular/core").Signal<boolean>;
  selectedChange: import("@angular/core").Signal<Change | null>;
  baseline: import("@angular/core").Signal<ReadBaseline | null>;
  readerPresentationAttached(): boolean;
  readerDocumentKey(value: DocumentRequest): string;
  loadDocument(request: DocumentRequest, anchor?: string, poll?: boolean, skipUnchanged?: boolean): Promise<boolean>;
  renderDocument(value: DocumentContent): void;
  refreshCatalog(): Promise<boolean>;
  waitForForegroundIdle(): Promise<void>;
  refreshSelectedDocument(catalogChanged: boolean): Promise<boolean>;
  refreshOpenBaseline(selectionEpoch: number): Promise<boolean>;
  readerScope(): string;
  readerSelectionEpoch(): number;
  readerDisposed(): boolean;
  disposeReader(): void;
  stashReaderDraft(): void;
  invalidateReaderDocument(): void;
  selectReaderChange(change: Change | null): void;
  clearReaderCopies(): void;
  readerBaselineIsCurrent(plan: ReaderBaselinePresentation): boolean;
  cancelReviewEdit(): void;
};

/** Persistent reader data and asynchronous work. Browser elements and events live only in its one shell presentation bridge. */
export function withReader() {
  return signalStoreFeature(
    {
      state: type<{
        selectedRepos: string[] | null;
        boardOrder: string[];
        dailyFormat: "text" | "markdown";
        dailyLinks: boolean;
        catalog: Catalog | null;
        inbox: ReviewList | null;
        readSummary: ReadSummaryEntries;
        sessionIsDisposed: boolean;
        navigationEpoch: number;
        view: ViewName;
      }>(),
      methods: type<{
        historyPreference(): Preferences["history"];
        fitBoardOrder(order: string[]): void;
        reportError(error: unknown): void;
        notify(message: string): void;
        catalogLoaded(catalog: Catalog): void;
        noteReadFingerprint(key: string, fingerprint: string): void;
        loadReviews(): Promise<boolean>;
        sessionDisposed(): boolean;
      }>(),
    },
    withPreferences(),
    withState({
      selectedChange: null as Change | null,
      documentFilter: "",
      mobileDocumentNavigationOpen: false,
      copies: [] as Change[],
      copyPath: undefined as string | undefined,
      document: null as DocumentContent | null,
      html: "" as SafeHtml,
      headings: [] as import("../markdown").Heading[],
      reviews: [] as Review[],
      documentLoading: false,
      baseline: null as ReadBaseline | null,
      readMarks: null as ReadMarks | null,
      removedComments: [] as Review[],
      changeCount: 0,
      changePosition: 0,
      editingReview: null as (Review & { revision: string }) | null,
      deletingReview: null as (Review & { revision: string }) | null,
      sourceView: false,
      selection: null as Selection | null,
      comment: "",
      commentStatus: "",
      readerCopyFallback: "",
      saving: false,
    }),
    withComputed((store) => ({
      readerComments: computed(() => {
        const change = store.selectedChange();
        return change
          ? (store.inbox()?.items ?? []).filter((item) => item.sourceId === change.sourceId && item.variant === change.variant)
          : [];
      }),
      sourceParts: computed(() => store.document() ? sourceSegments(store.document()!.text, store.readMarks()) : []),
      missingDocuments: computed(() => {
        const change = store.selectedChange();
        return change ? ["proposal.md", "design.md", "tasks.md"].filter((path) => !change.documents.some((doc) => doc.path === path)) : [];
      }),
      documentNavigationGroups: computed(() => groupDocuments(store.selectedChange()?.documents ?? [], store.documentFilter())),
    })),
    withMethods((store,
      loads = inject(NewestLoads),
      live = inject(LiveSyncService),
      sanitizer = inject(DomSanitizer),
      current = injectStoreSelf<ReaderSelf>(),
    ) => {
      let bridge: ReaderPresentationBridge | undefined;
      let bridgeGeneration = 0;
      let disposed = false;
      let documentEpoch = 0;
      let loadRenderEpoch = 0;
      let scrollEpoch = 0;
      let pendingPositionRestores = 0;
      let filterOwner = "";
      let changeCursor = -1;
      let marksMemo: { key: string; marks: ReadMarks | null } | null = null;
      let removedReviewsMemo: { key: string; reviews: Review[] } | null = null;
      let foregroundWaiters: (() => void)[] = [];
      const activeCaptureReleases = new Set<() => void>();
      const drafts = new Map<string, { selection: Selection | null; comment: string; editing: (Review & { revision: string }) | null }>();

      const keyOf = (value: DocumentRequest) => value.sourceId + ":" + value.change + ":" + value.path + ":" + (value.variant ?? "");
      const unavailable = () => disposed || store.sessionDisposed() || store.sessionIsDisposed();
      const releaseForegroundWaiters = () => {
        const waiters = foregroundWaiters.splice(0);
        for (const resolve of waiters) resolve();
      };
      const captureRelease = <T>(owner: ReaderPresentationBridge | undefined, capture: T, release: (capture: T) => void) => {
        let released = false;
        const finish = () => {
          if (released) return;
          released = true;
          activeCaptureReleases.delete(finish);
          if (owner) release(capture);
        };
        activeCaptureReleases.add(finish);
        return finish;
      };
      const presentationIsCurrent = (owner: ReaderPresentationBridge | undefined, generation: number) =>
        !!owner && bridge === owner && bridgeGeneration === generation;
      const stashReaderDraft = () => {
        const value = store.document();
        if (value) drafts.set(keyOf(value), { selection: store.selection(), comment: store.comment(), editing: store.editingReview() });
      };
      const marksFor = (value: DocumentContent): ReadMarks | null => {
        const baseline = store.baseline();
        if (!baseline || baseline.revision === value.revision) return null;
        const key = baseline.revision + ">" + value.revision;
        if (marksMemo?.key !== key) marksMemo = { key, marks: readMarks(baseline.text, value.text) };
        return marksMemo.marks;
      };
      const logicalName = (value: DocumentRequest) => value.change === "@source"
        ? value.change
        : (store.catalog()?.changes.find((change) => change.sourceId === value.sourceId
          && (change.name === value.change || change.directoryName === value.change))?.name ?? value.change);
      const readRequest = (value: DocumentRequest): DocumentRequest => ({ sourceId: value.sourceId, change: value.change, path: value.path, variant: value.variant });
      const noteRead = (value: DocumentRequest, result: ReadMarkResult) => {
        store.noteReadFingerprint(baselineKey(value.sourceId, logicalName(value), value.path), result.fingerprint);
      };
      const looksUpdated = (value: DocumentRequest) => {
        const change = store.catalog()?.changes.find((item) => item.sourceId === value.sourceId
          && (item.name === value.change || item.directoryName === value.change)
          && (!value.variant || item.variant === value.variant));
        return !!change && updatedDocuments(change, store.readSummary()).includes(value.path);
      };
      const finishRender = (token: number, key: string) => {
        if (pendingPositionRestores > 0) pendingPositionRestores--;
        // The completion may be stale; its only state effect is releasing its own pending count.
        void token; void key;
      };

      async function loadBaseline(value: DocumentContent, originEpoch: number) {
        const originCurrent = () => !unavailable() && originEpoch === documentEpoch;
        if (!originCurrent()) return;
        patchState(store, { baseline: null, readMarks: null, removedComments: [] });
        removedReviewsMemo = null;
        try {
          const document = readRequest(value);
          let baseline = await api<ReadBaseline | null>("reads/get", { document });
          if (!originCurrent()) return;
          let marked: ReadMarkResult | undefined;
          if (!baseline) {
            if (!originCurrent()) return;
            marked = await api<ReadMarkResult>("reads/mark", { document, revision: value.revision });
            if (!originCurrent()) return;
            baseline = { revision: value.revision, text: value.text };
          } else if (baseline.revision === value.revision && looksUpdated(value)) {
            if (!originCurrent()) return;
            marked = await api<ReadMarkResult>("reads/mark", { document, revision: value.revision });
            if (!originCurrent()) return;
          }
          if (!originCurrent()) return;
          if (marked) noteRead(value, marked);
          patchState(store, { baseline });
        } catch {
          // The document stays readable when no read baseline is available.
        }
      }

      function renderDocument(value: DocumentContent) {
        const marks = marksFor(value);
        const rendered = renderMarkdown(value.text, value.canComment, marks);
        patchState(store, {
          readMarks: marks,
          html: sanitizer.bypassSecurityTrustHtml(rendered.html),
          headings: rendered.headings,
          reviews: rendered.reviews,
        });
        const baseline = store.baseline();
        if (marks && baseline) {
          const key = keyOf(value) + "|" + baseline.revision + ">" + value.revision;
          if (removedReviewsMemo?.key !== key) removedReviewsMemo = { key, reviews: removedReviews(baseline.text, rendered.reviews) };
          patchState(store, { removedComments: removedReviewsMemo.reviews });
        } else {
          removedReviewsMemo = null;
          patchState(store, { removedComments: [] });
        }
        bridge?.scheduleTaskAnchors();
      }

      async function loadDocumentNow(newest: (error?: unknown) => Promise<boolean>, request: DocumentRequest, anchor: string | undefined, poll: boolean, skipUnchanged: boolean) {
        const old = store.document();
        const same = !!old && keyOf(old) === keyOf(request);
        const epoch = ++documentEpoch;
        const presentation = bridge;
        const presentationGeneration = bridgeGeneration;
        const presentationAttached = () => presentationIsCurrent(presentation, presentationGeneration);
        const capture = presentation?.captureLoad(same, poll) ?? { scrollTop: 0, focus: null };
        const releaseCapture = captureRelease(presentation, capture, (value) => presentation?.releaseLoadCapture(value));
        let restoreScheduled = false;
        if (!poll) {
          stashReaderDraft();
          patchState(store, { documentLoading: true, commentStatus: "" });
          if (!same) patchState(store, { selection: null, comment: "", editingReview: null, deletingReview: null });
        }
        try {
          const body: DocumentRequest = { sourceId: request.sourceId, change: request.change, path: request.path, variant: request.variant };
          if (skipUnchanged && same) body.knownRevision = old!.revision;
          const answer = await api<DocumentContent | DocumentUnchanged>("document", body);
          if (unavailable()) return false;
          if (epoch !== documentEpoch) return newest();
          if ("unchanged" in answer && answer.unchanged) return true;
          const value = answer as DocumentContent;
          if (poll && same && value.revision === old!.revision && value.canComment === old!.canComment) {
            patchState(store, { document: value });
            return true;
          }
          if (!same) {
            await loadBaseline(value, epoch);
            if (unavailable()) return false;
            if (epoch !== documentEpoch) return newest();
          }
          patchState(store, { document: value });
          const renderToken = ++loadRenderEpoch;
          renderDocument(value);
          if (!same) {
            const draft = drafts.get(keyOf(value));
            patchState(store, { selection: draft?.selection ?? null, comment: draft?.comment ?? "", editingReview: draft?.editing ?? null });
          } else if (poll && store.comment()) {
            patchState(store, { commentStatus: store.editingReview()
              ? "Document updated. Your edit is retained; saving checks the original note."
              : "Document updated. Your comment is retained; reselect its passage before saving." });
          }
          if (!poll) {
            store.rememberDocumentSelection(value.sourceId + ":" + value.change, value.path);
            store.useDocumentPosition(keyOf(value));
          }
          pendingPositionRestores++;
          const plan: ReaderLoadPresentation = { documentKey: keyOf(value), renderToken, anchor, same, poll, capture };
          const complete = () => {
            releaseCapture();
            finishRender(renderToken, keyOf(value));
          };
          if (presentation && presentationAttached()) {
            presentation.scheduleLoadRestore(plan, () => !unavailable() && renderToken === loadRenderEpoch
            && presentationAttached() && !!store.document() && keyOf(store.document()!) === keyOf(value), complete);
            restoreScheduled = true;
          }
          else complete();
          return true;
        } catch (error) {
          if (unavailable()) return false;
          if (epoch === documentEpoch) {
            patchState(store, { commentStatus: error instanceof Error ? error.message : String(error) });
            if (!poll || (error instanceof ApiError && error.status === 401)) store.reportError(error);
            return false;
          }
          return newest(error);
        } finally {
          if (!restoreScheduled) releaseCapture();
          if (!unavailable() && epoch === documentEpoch) patchState(store, { documentLoading: false });
          if (epoch === documentEpoch && !poll) releaseForegroundWaiters();
        }
      }

      return {
        renderDocument,
        attachReaderPresentation(value: ReaderPresentationBridge) {
          if (bridge) throw new Error("Reader presentation bridge is already attached.");
          bridge = value;
          bridgeGeneration++;
        },
        detachReaderPresentation() {
          bridgeGeneration++;
          bridge?.cancel();
          bridge = undefined;
          for (const release of [...activeCaptureReleases]) release();
        },
        readerPresentationAttached() { return !!bridge; },
        readerDocumentKey(value: DocumentRequest) { return keyOf(value); },
        readerSelectionEpoch() { return store.navigationEpoch(); },
        readerDisposed() { return unavailable(); },
        readerLoadRenderEpoch() { return loadRenderEpoch; },
        readerScrollEpoch() { return scrollEpoch; },
        readerHasPendingPositionRestore() { return pendingPositionRestores > 0; },
        readerForegroundWaiters() { return foregroundWaiters.length; },
        readerRemovedReviewsMemo() { return removedReviewsMemo; },
        readerDocumentEpoch() { return documentEpoch; },
        readerLoadRenderIsCurrent(token: number, key: string) {
          const value = store.document();
          return !unavailable() && token === loadRenderEpoch && !!value && keyOf(value) === key;
        },
        readerBaselineIsCurrent(plan: ReaderBaselinePresentation) {
          const value = store.document();
          return !unavailable() && plan.selectionEpoch === store.navigationEpoch() && !!value
            && keyOf(value) === plan.documentKey && value.revision === plan.documentRevision;
        },
        completeReaderRender(token: number, key: string) { finishRender(token, key); },
        waitForForegroundIdle() {
          if (unavailable() || (!store.saving() && !store.documentLoading())) return Promise.resolve();
          return new Promise<void>((resolve) => foregroundWaiters.push(resolve));
        },
        releaseForegroundWaiters,
        noteReaderScroll() { scrollEpoch++; },
        setReaderFilter(value: string) { patchState(store, { documentFilter: value }); },
        toggleMobileReaderNavigation() { patchState(store, { mobileDocumentNavigationOpen: !store.mobileDocumentNavigationOpen() }); },
        closeMobileReaderNavigation() { patchState(store, { mobileDocumentNavigationOpen: false }); },
        setReaderSourceView(value: boolean) { patchState(store, { sourceView: value }); },
        setReaderComment(value: string) { patchState(store, { comment: value }); },
        setReaderCopyFallback(value: string) { patchState(store, { readerCopyFallback: value }); },
        clearReaderCopyFallback() { patchState(store, { readerCopyFallback: "" }); },
        clearDeleteReview() { patchState(store, { deletingReview: null }); },
        setReaderSelection(value: Selection | null) { patchState(store, { selection: value }); },
        setChangeNavigation(count: number, position: number) {
          changeCursor = position ? position - 1 : -1;
          patchState(store, { changeCount: count, changePosition: position });
        },
        nextChangeIndex(direction: 1 | -1, count: number) {
          if (!count) return -1;
          changeCursor = direction === 1 ? (changeCursor + 1) % count : changeCursor <= 0 ? count - 1 : changeCursor - 1;
          patchState(store, { changeCount: count, changePosition: changeCursor + 1 });
          return changeCursor;
        },
        selectReaderChange(change: Change | null) {
          const identity = change ? changeKey(change.sourceId, change.variant) : "";
          if (identity !== filterOwner) {
            filterOwner = identity;
            patchState(store, { documentFilter: "", mobileDocumentNavigationOpen: false });
          }
          patchState(store, { selectedChange: change });
        },
        showReaderCopies(copies: Change[], path?: string) { patchState(store, { copies, copyPath: path }); },
        chooseReaderCopies(copies: Change[], path: string) {
          current().stashReaderDraft();
          current().invalidateReaderDocument();
          patchState(store, { document: null, copies, copyPath: path });
        },
        clearReaderCopies() { patchState(store, { copies: [], copyPath: undefined }); },
        stashReaderDraft,
        invalidateReaderDocument() {
          documentEpoch++;
          loadRenderEpoch++;
          for (const release of [...activeCaptureReleases]) release();
          patchState(store, { documentLoading: false });
          releaseForegroundWaiters();
        },
        clearReaderDocument() {
          current().stashReaderDraft();
          current().invalidateReaderDocument();
          patchState(store, { document: null, baseline: null, readMarks: null, removedComments: [], commentStatus: "" });
          current().selectReaderChange(null);
          current().clearReaderCopies();
        },
        selectPassage(selection: Selection) {
          if (!store.document()?.canComment || store.saving() || store.documentLoading()) return;
          patchState(store, { selection, editingReview: null, deletingReview: null, commentStatus: "" });
        },
        async loadDocument(request: DocumentRequest, anchor?: string, poll = false, skipUnchanged = false) {
          if (unavailable()) return false;
          return loads.run("document", (newest) => loadDocumentNow(newest, request, anchor, poll, skipUnchanged));
        },
        async refreshDocument() {
          const value = store.document();
          if (value) return current().loadDocument(value);
          return true;
        },
        async refreshSelectedDocument(catalogChanged: boolean) {
          const selected = store.document();
          if (!selected) return true;
          const selection = store.navigationEpoch();
          const candidates = store.catalog()?.changes.filter((change) => change.sourceId === selected.sourceId
            && (change.name === selected.change || change.directoryName === selected.change)
            && (!selected.variant || change.variant === selected.variant)) ?? [];
          const matching = candidates.length === 1 ? candidates[0] : null;
          const archiveStateChanged = matching !== null && matching.archived !== selected.archived;
          current().selectReaderChange(matching);
          if (selection !== store.navigationEpoch()) return true;
          return current().loadDocument(readRequest(selected), undefined, true, !(catalogChanged || archiveStateChanged));
        },
        async refreshOpenBaseline(selectionEpoch: number) {
          if (unavailable()) return false;
          const initial = store.document();
          if (!initial) return true;
          const key = keyOf(initial);
          const presentation = bridge;
          const presentationGeneration = bridgeGeneration;
          const presentationAttached = () => presentationIsCurrent(presentation, presentationGeneration);
          const capture = presentation?.captureBaseline(pendingPositionRestores > 0) ?? { scrollTop: null, focus: null };
          const releaseCapture = captureRelease(presentation, capture, (value) => presentation?.releaseBaselineCapture(value));
          let restoreScheduled = false;
          try {
            for (let attempt = 0; attempt < 2; attempt++) {
              const selected = store.document();
              if (!selected) return true;
              if (selectionEpoch !== store.navigationEpoch() || keyOf(selected) !== key) return false;
              try {
                const baseline = await api<ReadBaseline | null>("reads/get", { document: readRequest(selected) });
                if (unavailable()) return false;
                const currentDocument = store.document();
                if (!currentDocument) return true;
                if (selectionEpoch !== store.navigationEpoch() || keyOf(currentDocument) !== key) return false;
                if (currentDocument.revision !== selected.revision) continue;
                const latestScrollTop = presentation && presentationAttached() ? presentation.currentScrollTop() : capture.scrollTop;
                const scrollTop = pendingPositionRestores > 0 && latestScrollTop === 0 ? undefined : latestScrollTop ?? undefined;
                const scrollEpochAtCapture = scrollEpoch;
                patchState(store, { baseline });
                current().renderDocument(currentDocument);
                const plan: ReaderBaselinePresentation = {
                  documentKey: key, selectionEpoch, documentRevision: currentDocument.revision,
                  scrollTop, scrollEpoch: scrollEpochAtCapture, capture,
                };
                if (presentation && presentationAttached()) {
                  presentation.scheduleBaselineRestore(plan, () => presentationAttached() && current().readerBaselineIsCurrent(plan), releaseCapture);
                  restoreScheduled = true;
                }
                return true;
              } catch (error) {
                if (unavailable()) return false;
                if (error instanceof ApiError && error.status === 401) store.reportError(error);
                return false;
              }
            }
            return false;
          } finally {
            if (!restoreScheduled) releaseCapture();
          }
        },
        async markRead() {
          const value = store.document();
          if (!value || store.documentLoading() || unavailable()) return;
          try {
            const result = await api<ReadMarkResult>("reads/mark", { document: readRequest(value), revision: value.revision });
            if (unavailable()) return;
            noteRead(value, result);
            if (store.document()?.revision === value.revision) {
              patchState(store, { baseline: { revision: value.revision, text: value.text } });
              current().renderDocument(value);
              bridge?.syncStops();
            }
          } catch (error) {
            if (unavailable()) return;
            if (error instanceof ApiError && error.status === 401) {
              store.reportError(error);
              store.notify("Authorization was lost; run `worklog dashboard` again to authorize this browser.");
              return;
            }
            store.notify(error instanceof ApiError && error.status === 409
              ? "The document changed while you were reading. It has been reloaded; review the changes, then mark it read."
              : "Could not mark the document as read. " + (error instanceof Error ? error.message : String(error)));
            if (error instanceof ApiError && error.status === 409) void current().loadDocument(value, undefined, true);
          }
        },
        async markChangeRead() {
          const change = store.selectedChange();
          if (!change || unavailable()) return;
          let marked = 0, conflicts = 0, failed = 0, authorizationLost = false;
          for (const item of change.documents) {
            try {
              const request: DocumentRequest = { sourceId: change.sourceId, change: change.name, path: item.path, variant: change.variant };
              const content = await api<DocumentContent>("document", request);
              const result = await api<ReadMarkResult>("reads/mark", { document: request, revision: content.revision });
              if (unavailable()) return;
              noteRead(request, result);
              marked++;
              const open = store.document();
              if (open && open.path === item.path && open.revision === content.revision) {
                patchState(store, { baseline: { revision: content.revision, text: content.text } });
                current().renderDocument(open);
                bridge?.syncStops();
              }
            } catch (error) {
              if (unavailable()) return;
              if (error instanceof ApiError && error.status === 401) { store.reportError(error); authorizationLost = true; break; }
              if (error instanceof ApiError && error.status === 409) conflicts++; else failed++;
            }
          }
          const outcomes = [
            marked ? `${marked} ${marked === 1 ? "document was" : "documents were"} marked as read` : "",
            conflicts ? `${conflicts} ${conflicts === 1 ? "document changed" : "documents changed"} while being marked and still show changes` : "",
            failed ? `${failed} ${failed === 1 ? "document could" : "documents could"} not be marked; refresh the change, confirm its documents and read state are available, then retry` : "",
            authorizationLost ? "Authorization was lost; run `worklog dashboard` again to authorize this browser." : "",
          ].filter(Boolean);
          store.notify(outcomes.join(". ") + (outcomes.length ? "." : ""));
        },
        async saveComment() {
          const value = store.document(), block = store.selection(), edit = store.editingReview();
          if (!value?.canComment || (!block && !edit) || !store.comment().trim() || store.saving() || unavailable()) return;
          const epoch = documentEpoch;
          const read = store.baseline()?.revision === value.revision;
          patchState(store, { saving: true, commentStatus: "" });
          try {
            const written = await api<DocumentContent>(edit ? "comments/edit" : "comments", edit ? {
              ...value, revision: edit.revision, line: edit.line, markerText: edit.marker, id: edit.id, comment: store.comment(),
            } : {
              ...value, revision: value.revision, startLine: block!.start, endLine: block!.end,
              blockText: block!.text, comment: store.comment(),
            });
            if (unavailable()) return;
            if (read) await advanceBaseline(value, written, epoch);
            void store.loadReviews();
            drafts.delete(keyOf(value));
            if (epoch !== documentEpoch) return;
            patchState(store, { comment: "", selection: null, editingReview: null });
            await current().loadDocument(value, undefined, true);
            patchState(store, { commentStatus: "Review comment saved." });
          } catch (error) {
            if (unavailable() || epoch !== documentEpoch) return;
            if (error instanceof ApiError && error.status === 401) store.reportError(error);
            patchState(store, { commentStatus: error instanceof Error ? error.message : String(error) });
            if (error instanceof ApiError && error.status === 409) await current().loadDocument(value, undefined, true);
            patchState(store, { commentStatus: error instanceof Error ? error.message : String(error) });
          } finally {
            if (!unavailable()) patchState(store, { saving: false });
            releaseForegroundWaiters();
          }
        },
        editReview(review: Review) {
          const value = store.document();
          if (!value?.canComment || store.saving() || store.documentLoading()) return;
          patchState(store, { editingReview: { ...review, revision: value.revision }, deletingReview: null, selection: null, comment: review.text, commentStatus: "" });
        },
        cancelReviewEdit() {
          patchState(store, { editingReview: null, selection: null, comment: "", commentStatus: "" });
          const value = store.document();
          if (value) drafts.delete(keyOf(value));
        },
        requestDeleteReview(review: Review) {
          const value = store.document();
          if (!value?.canComment || store.saving() || store.documentLoading()) return;
          patchState(store, { deletingReview: { ...review, revision: value.revision }, commentStatus: "" });
        },
        async deleteReview() {
          const value = store.document(), review = store.deletingReview();
          if (!value?.canComment || !review || store.saving() || unavailable()) return;
          const epoch = documentEpoch, read = store.baseline()?.revision === value.revision;
          patchState(store, { saving: true });
          try {
            const written = await api<DocumentContent>("comments/delete", {
              ...value, revision: review.revision, line: review.line, markerText: review.marker, id: review.id,
            });
            if (unavailable()) return;
            if (read) await advanceBaseline(value, written, epoch);
            void store.loadReviews();
            if (epoch !== documentEpoch) return;
            patchState(store, { deletingReview: null });
            if (store.editingReview()?.marker === review.marker) current().cancelReviewEdit();
            await current().loadDocument(value, undefined, true);
            patchState(store, { commentStatus: "Review comment deleted." });
          } catch (error) {
            if (unavailable() || epoch !== documentEpoch) return;
            if (error instanceof ApiError && error.status === 401) store.reportError(error);
            patchState(store, { commentStatus: error instanceof Error ? error.message : String(error) });
            if (error instanceof ApiError && error.status === 409) await current().loadDocument(value, undefined, true);
            patchState(store, { commentStatus: error instanceof Error ? error.message : String(error) });
          } finally {
            if (!unavailable()) patchState(store, { saving: false });
            releaseForegroundWaiters();
          }
        },
        disposeReader() {
          if (disposed) return;
          disposed = true;
          documentEpoch++;
          loadRenderEpoch++;
          pendingPositionRestores = 0;
          bridgeGeneration++;
          bridge?.cancel();
          bridge = undefined;
          for (const release of [...activeCaptureReleases]) release();
          patchState(store, { documentLoading: false, saving: false });
          releaseForegroundWaiters();
        },
        readerScope() { return store.document() ? keyOf(store.document()!) : "closed"; },
        async runCatalogAndReader(context: RefreshContext) {
          if (unavailable()) return false;
          if (!await current().refreshCatalog()) return false;
          if (context.selectionEpoch !== store.navigationEpoch()) return true;
          await current().waitForForegroundIdle();
          if (unavailable()) return false;
          if (context.selectionEpoch !== store.navigationEpoch()) return true;
          return current().refreshSelectedDocument(context.changes.has("catalog"));
        },
        async runOpenReadBaseline(context: RefreshContext) {
          await current().waitForForegroundIdle();
          if (unavailable() || live.unauthorized() || context.authorizationEpoch !== live.authorizationEpoch) return false;
          return current().refreshOpenBaseline(store.navigationEpoch());
        },
      };

      async function advanceBaseline(value: DocumentRequest, written: DocumentContent, epoch: number) {
        try {
          const result = await api<ReadMarkResult>("reads/mark", { document: readRequest(value), revision: written.revision });
          if (unavailable()) return;
          noteRead(value, result);
          if (epoch === documentEpoch) patchState(store, { baseline: { revision: written.revision, text: written.text } });
        } catch (error) {
          if (!unavailable() && error instanceof ApiError && error.status === 401) store.reportError(error);
        }
      }
    }),
    withLiveRefresh({
      name: "catalog-and-reader",
      part: "shell",
      scope: (store) => store.readerScope(),
      run: (store, context) => store.runCatalogAndReader(context),
    }),
    withLiveRefresh({
      name: "open-read-baseline",
      part: "shell",
      scope: (store) => store.readerScope(),
      run: (store, context) => store.runOpenReadBaseline(context),
    }),
    withHooks((store) => ({
      onDestroy() { store.disposeReader(); },
    })),
  );
}

type ReadSummaryEntries = Record<string, string>;
