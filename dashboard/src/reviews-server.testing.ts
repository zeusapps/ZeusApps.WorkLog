import { TestBed } from "@angular/core/testing";
import { vi } from "vitest";
import type { Catalog, Change, DocumentContent, ReviewItem } from "./models";
import { baselineKey } from "./reviews";
import { AppStore } from "./state/app-store";
import { seed } from "./state/app-store.testing";

export const change: Change = {
  sourceId: "s",
  name: "demo",
  directoryName: "demo",
  variant: "v",
  archived: false,
  archivedOn: null,
  repositories: ["r"],
  documents: [
    { path: "design.md", label: "design", fingerprint: "100:5000" },
    { path: "tasks.md", label: "tasks", fingerprint: "40:6000" },
  ],
  completedTasks: 1,
  totalTasks: 3,
  error: null,
};
export const other: Change = {
  ...change,
  name: "other",
  directoryName: "other",
  variant: "v2",
  documents: [{ path: "design.md", label: "design", fingerprint: "7:70" }],
};
export const archived: Change = {
  ...change,
  name: "old",
  directoryName: "2026-10-01-old",
  variant: "v3",
  archived: true,
  archivedOn: "2026-10-01",
  documents: [{ path: "design.md", label: "design", fingerprint: "8:80" }],
};
export const idA = "a".repeat(32);
export const timeline = { snapshot: 1, rows: [], total: 0, nextOffset: null, insights: { longestSpans: [], completions: [], subsequentWork: [], days: [] } };
export const marker = (id: string, quote: string, comment: string) =>
  `<!-- REVIEW: id=${id}\nTarget: preceding passage\nQuote: ${quote}\nComment:\n${comment}\n-->`;
export const item = (c: Change, path: string, line: number, comment: string): ReviewItem => ({
  sourceId: c.sourceId, change: c.name, variant: c.variant, path, archived: c.archived, repositories: c.repositories,
  line, id: null, quote: "A passage", comment, truncated: false,
});

export interface Call { path: string; method: string; body: any }
export interface Stored { revision: string; text: string }


/** A fake server: documents, a baseline store that behaves like the real one (409 for a stale revision), and the overview. */
export function serveReviews() {
  const calls: Call[] = [];
  let revisionNumber = 0;
  const nextRevision = () => "r" + ++revisionNumber;
  const server = {
    calls,
    catalog: {
      repositories: [{ id: "r", label: "Project" }], sources: [{ id: "s", repositories: ["r"], location: "project", error: null }],
      changes: [change, other, archived], launchRepository: "r", revision: "1", notices: [], journalSnapshot: 5,
    } as Catalog,
    docs: new Map<string, Stored>(),
    baselines: new Map<string, Stored>(),
    summary: {} as Record<string, string>,
    reviews: { items: [] as ReviewItem[], unavailable: [] as string[] },
    count: (path: string) => calls.filter((c) => c.path === path).length,
    marks: () => calls.filter((c) => c.path === "/api/reads/mark").map((c) => [c.body.document.path, c.body.revision]),
    /** The agent rewrites a document; its revision changes. */
    edit(path: string, text: string) {
      const stored = { revision: nextRevision(), text };
      server.docs.set(path, stored);
      return stored;
    },
    seed(path: string, text: string) {
      return server.edit(path, text);
    },
  };
  const content = (path: string): DocumentContent => ({
    sourceId: "s", change: "demo", path, location: "project", archived: false, canComment: true, tasks: [], ...server.docs.get(path)!,
  });
  const key = (body: any) => baselineKey(body.document.sourceId, body.document.change, body.document.path);
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
    const path = String(input);
    const method = options?.method ?? "GET";
    const body = options?.body ? JSON.parse(options.body as string) : undefined;
    calls.push({ path, method, body });
    switch (path) {
      case "/api/catalog": return Response.json(server.catalog);
      case "/api/state": return method === "GET" ? Response.json({ schemaVersion: 1 }) : new Response(null, { status: 204 });
      case "/api/info": return Response.json({ timezone: "UTC" });
      case "/api/timeline": return Response.json(timeline);
      case "/api/search": return Response.json({ matches: [], limitReached: false, unavailable: [] });
      case "/api/reviews": return Response.json(server.reviews);
      case "/api/reads/summary": return Response.json({ entries: server.summary });
      case "/api/document":
        return body.knownRevision && body.knownRevision === server.docs.get(body.path)?.revision
          ? Response.json({ revision: body.knownRevision, unchanged: true })
          : Response.json(content(body.path));
      case "/api/reads/get": return Response.json(server.baselines.get(key(body)) ?? null);
      case "/api/reads/mark": {
        const current = server.docs.get(body.document.path)!;
        if (current.revision !== body.revision) return Response.json({ error: "The document changed after it was displayed." }, { status: 409 });
        server.baselines.set(key(body), { ...current });
        return Response.json({ revision: current.revision, fingerprint: "100:5000" });
      }
      case "/api/comments": {
        const current = server.docs.get(body.path)!;
        server.edit(body.path, current.text.replace(/\n*$/, "\n\n") + marker(idA, body.blockText, body.comment) + "\n");
        return Response.json(content(body.path));
      }
      case "/api/comments/delete": {
        const current = server.docs.get(body.path)!;
        server.edit(body.path, current.text.replace(body.markerText, "").replace(/\n{3,}/g, "\n\n"));
        return Response.json(content(body.path));
      }
    }
    throw new Error("Unexpected request: " + path);
  });
  return { server, content };
}

/** Seeds the server's catalog over the root store; `open` displays a document of the change `demo`. */
export function seedReviews() {
  const { server, content } = serveReviews();
  const store = TestBed.inject(AppStore);
  seed({ catalog: server.catalog });
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const open = async (path: string) => {
    await store.loadDocument({ sourceId: "s", change: "demo", path, variant: "v" });
    seed({ selectedChange: change });
  };
  return { store, server, content, open };
}

export const changedStarts = (html: string) =>
  Array.from(new DOMParser().parseFromString(html, "text/html").querySelectorAll<HTMLElement>(".changed-since-read")).map((e) => e.dataset["start"]);
export const html = (store: AppStore) => String((store.html() as any).changingThisBreaksApplicationSecurity ?? "");

export const design = "# Design\n\nIntro paragraph.\n\nSecond paragraph.\n\nThird paragraph.\n";

