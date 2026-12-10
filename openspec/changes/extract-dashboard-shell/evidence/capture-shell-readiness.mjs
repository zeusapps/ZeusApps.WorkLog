const trackers = new WeakMap();

export const initialDataApis = [
  "/api/bootstrap", "/api/catalog", "/api/state", "/api/info", "/api/timeline",
  "/api/ongoing/unlinked", "/api/reviews", "/api/reads/summary", "/api/activity/changes",
];

export function createCaptureGate() {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  return { pending, release };
}

export function shouldWaitForThemeSave(state, changed) {
  return changed && !state.startsWith("startup-");
}

export function trackApiLifecycle(page) {
  if (trackers.has(page)) return trackers.get(page);
  const tracker = { pending: new Map(), started: new Map(), completed: new Map(), failures: [], statuses: [], lastActivity: Date.now() };
  const finish = (request, failed = false) => {
    const item = tracker.pending.get(request);
    if (!item) return;
    tracker.pending.delete(request);
    increment(tracker.completed, item.key);
    if (failed) tracker.failures.push({ path: item.path, method: item.method, error: request.failure()?.errorText ?? "request failed" });
    tracker.lastActivity = Date.now();
  };
  page.on("request", request => {
    const path = apiPath(request.url());
    if (!path) return;
    const method = request.method();
    const key = `${method} ${path}`;
    tracker.pending.set(request, { path, method, key });
    increment(tracker.started, key);
    tracker.lastActivity = Date.now();
  });
  page.on("response", response => {
    const path = apiPath(response.url());
    if (!path) return;
    tracker.statuses.push({ path, method: response.request().method(), status: response.status() });
  });
  page.on("requestfinished", request => finish(request));
  page.on("requestfailed", request => finish(request, true));
  tracker.count = (path, method = "GET") => tracker.completed.get(`${method} ${path}`) ?? 0;
  tracker.snapshot = () => ({
    completed: [...tracker.completed.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([request, count]) => ({ request, count })),
    statuses: tracker.statuses.map(item => ({ ...item })).sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method) || a.status - b.status),
    failures: tracker.failures.map(item => ({ ...item, error: String(item.error) })),
  });
  trackers.set(page, tracker);
  return tracker;
}

export function apiReadiness({ pendingCount, completed, failed = false, quietForMs, quietMs = 400, requiredPaths = [] }) {
  const completedPaths = new Set(completed);
  return pendingCount === 0 && !failed && requiredPaths.every(path => completedPaths.has(path)) && quietForMs >= quietMs;
}

export async function waitForApiIdle(page, { requiredPaths = [], timeoutMs = 15_000, quietMs = 400 } = {}) {
  const tracker = trackers.get(page);
  if (!tracker) throw new Error("API lifecycle tracking must be installed before navigation.");
  const deadline = Date.now() + timeoutMs;
  const failedRequired = () => tracker.failures.find(item => requiredPaths.includes(item.path));
  while (Date.now() < deadline) {
    const failure = failedRequired();
    if (failure) throw new Error(`Required ${failure.method} ${failure.path} request failed: ${failure.error}`);
    const completedPaths = [...new Set([...tracker.completed.keys()].map(key => key.slice(key.indexOf(" ") + 1)))];
    const quietForMs = Date.now() - tracker.lastActivity;
    if (apiReadiness({ pendingCount: tracker.pending.size, completed: completedPaths, quietForMs, quietMs, requiredPaths })) return tracker.snapshot();
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const missing = requiredPaths.filter(path => ![...tracker.completed.keys()].some(key => key.endsWith(` ${path}`)));
  const pending = [...tracker.pending.values()].map(item => `${item.method} ${item.path}`);
  throw new Error(`API readiness timed out; missing [${missing.join(", ")}], pending [${pending.join(", ")}].`);
}

export async function waitForApiCount(page, path, count, { method = "GET", timeoutMs = 15_000 } = {}) {
  const tracker = trackers.get(page);
  if (!tracker) throw new Error("API lifecycle tracking must be installed before navigation.");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const failure = tracker.failures.find(item => item.path === path && item.method === method);
    if (failure) throw new Error(`Required ${method} ${path} request failed: ${failure.error}`);
    if (tracker.count(path, method) >= count) return waitForApiIdle(page, { timeoutMs: Math.max(1, deadline - Date.now()) });
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`API response timed out waiting for ${method} ${path} completion ${count}.`);
}

export function apiPath(value) {
  try {
    const path = new URL(value).pathname;
    return path.startsWith("/api/") && !path.startsWith("/api/live") ? path : null;
  } catch { return null; }
}

function increment(map, key) { map.set(key, (map.get(key) ?? 0) + 1); }
