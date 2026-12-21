// Deterministic shell captures for the immutable baseline executable.
// Invoke from the repository root with a new capture ID. Baseline is the safe default;
// final captures require an explicit repository-relative DLL path and expected SHA-256.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { realpath } from "node:fs/promises";
import { prepareCaptureOutputs } from "./capture-shell-paths.mjs";
import { createCleanupCoordinator, removeOwnedFixture, scheduleCleanupDeadline } from "./capture-shell-cleanup.mjs";
import { exportFixtureSeed, fingerprintTree, fixtureSeedExists, removeFixtureSeed, restoreFixtureSeed } from "./capture-shell-seed.mjs";
import { createCaptureGate, initialDataApis, shouldWaitForThemeSave, trackApiLifecycle, waitForApiCount, waitForApiIdle } from "./capture-shell-readiness.mjs";

const repo = await realpath(resolve(process.cwd()));
const changeRoot = join(repo, "openspec/changes/extract-dashboard-shell");
const { captureId, subject, expectedHash, fixtureSeedId, caseSelection } = parseArguments(process.argv.slice(2));
const port = Number(process.env.WORKLOG_SHELL_CAPTURE_PORT ?? "47963");
const dimensions = [1440, 1100, 850, 600, 390];
const transitionWidths = [1201, 1200, 1199, 851, 850, 849];
const themes = ["dark", "light"];
const required = ["ongoing", "daily", "history", "archive", "repository-menu", "search-result", "search-empty", "search-limited", "search-unavailable", "startup-loading", "startup-error", "startup-unauthorized", "general-notice", "preferences-notice", "ready-error", "live-connecting", "live-reconnecting", "live-paused", "general-copy-toast", "general-copy-fallback", "modal-coexistence"];
const selectedCases = parseCaseSelection(caseSelection);
const normalCases = selectedCases ? selectedCases.filter(item => item.state !== "breakpoint") : dimensions.flatMap(width => themes.flatMap(theme => required.map(state => ({ state, theme, width }))));
const breakpointCases = selectedCases ? selectedCases.filter(item => item.state === "breakpoint") : transitionWidths.flatMap(width => themes.map(theme => ({ state: "breakpoint", theme, width })));
const styleProperties = ["display", "position", "width", "height", "margin-left", "padding", "gap", "color", "background-color", "font-size", "font-weight", "line-height", "border-radius", "border-color", "border-top-color", "z-index", "overflow", "flex-direction", "align-items", "justify-content", "box-shadow", "white-space", "text-align", "grid-template-columns", "opacity"];
const styleSelectors = [".app-shell", ".sidebar", ".sidebar-label", ".sidebar-label.task-outline-label", ".nav-count", ".repo-link", ".workspace", ".topbar", ".breadcrumb", ".topbar-right", ".page-heading", ".filter-wrapper", ".filter-button", ".search-bar", ".search-panel", ".search-result", ".source-notices", ".message", ".live-indicator", ".live-status", ".copy-toast", ".clipboard-fallback", ".reader-backdrop", ".reader", ".reader-header", ".reader-meta", ".reader-body", ".document-navigation", ".document-scroll", ".source-text", ".markdown", ".review-note", ".activity-detail", ".detail-backdrop", ".observation-list", ".ticket-links", ".ticket-link", ".ticket-ref", ".daily-panel", ".daily-list", ".timeline-row", ".archive-entry", ".board-card", ".stat-card", ".page-footer"];
if (!Number.isInteger(port) || port < 1 || port > 65535 || port === 47831) throw new Error("WORKLOG_SHELL_CAPTURE_PORT must be a valid test port other than 47831.");
const app = resolve(repo, subject);
const appRelative = relative(repo, app);
if (!appRelative || appRelative === ".." || appRelative.startsWith(`..${sep}`) || isAbsolute(appRelative)) throw new Error("Pinned subject must remain inside the repository.");
const smoke = join(repo, "tools/WorkLog.Smoke/bin/Release/net10.0/WorkLog.Smoke.dll");
const { chromium } = createRequire(join(repo, "dashboard/package.json"))("@playwright/test");
const base = `http://127.0.0.1:${port}`;
const screenshotRoot = join(changeRoot, "screenshots", captureId);
const evidenceRoot = join(changeRoot, "evidence", captureId);
const isBaseline = subject === "artifacts/shell-baseline/app/worklog.dll";
const manifest = { format: 5, captureId, subject, expectedSha256: expectedHash, subjectKind: isBaseline ? "pinned baseline" : "explicit final Release fixture", evidenceSource: "real dashboard executable with synthetic fixture data", captureScope: selectedCases ? "diagnostic subset" : "full matrix", selectedCases: selectedCases?.map(item => `${item.state}/${item.theme}/${item.width}`) ?? null, fixtureSeedId: fixtureSeedId ?? null, fixtureFingerprint: null, viewportHeight: 960, computedStyleSelectors: styleSelectors, computedStyleProperties: styleProperties, states: [], selectorInventory: [], selectorInventoryProvenance: {} };
let browser, server, deadline, hardTimer, fixtureRoot, fixtureOwnerCaptureId = captureId, fixtureSeedFingerprint = "", phase = "preflight", outputsPrepared = false, activePage, pageErrors = [], failedRequests = [], failurePageDiagnostics, serverTermination = { exitCode: null, signalCode: null };
let serverStdout = "", serverStderr = "";
let modalIdentity;
const cleanup = createCleanupCoordinator({
  async closeBrowser() {
    if (!browser) return;
    await browser.close();
    browser = undefined;
  },
  stopServer: stopOwnedServer,
  removeFixture: removeFixtureSafely,
  async writeFailure(report) {
    if (!outputsPrepared) return;
    const diagnostics = { browser: failurePageDiagnostics, server: { exitCode: serverTermination.exitCode, signalCode: serverTermination.signalCode, stdout: scrub(serverStdout), stderr: scrub(serverStderr) } };
    await writeFile(join(evidenceRoot, "capture-failure.txt"), `${report}\n${JSON.stringify(diagnostics, null, 2)}\n`);
  },
});

try {
  const outputs = await prepareCaptureOutputs(repo, changeRoot, captureId);
  outputsPrepared = true;
  const actualHash = await hash(app);
  if (actualHash !== expectedHash) throw new Error("Capture executable SHA-256 does not match the declared subject identity.");
  if (!samePath(await realpath(app), app)) throw new Error("Capture executable resolves through a redirected path.");
  deadline = Date.now() + 25 * 60_000;
  hardTimer = scheduleCleanupDeadline(cleanup, Math.max(1, deadline - Date.now()), () => phase, () => { process.exitCode = 1; });
  if (fixtureSeedId && (!isBaseline || await fixtureSeedExists(repo, fixtureSeedId))) {
    const restored = await restoreFixtureSeed(repo, "artifacts/shell-capture-prep", fixtureSeedId);
    fixtureRoot = restored.fixturePath;
    fixtureOwnerCaptureId = restored.ownerCaptureId;
    fixtureSeedFingerprint = restored.fingerprint;
  } else {
    fixtureRoot = join(repo, "artifacts/shell-capture-prep", `${captureId}-${randomUUID()}`);
    await mkdir(dirname(fixtureRoot), { recursive: true });
    const generated = spawnSync("dotnet", [smoke, "--dashboard-fixture", fixtureRoot], { cwd: repo, encoding: "utf8", windowsHide: true, timeout: remaining() });
    remaining();
    if (generated.status !== 0) throw new Error(`Synthetic fixture generation failed (exit ${generated.status}).`);
    if (fixtureSeedId) {
      const seed = await exportFixtureSeed(repo, fixtureRoot, fixtureSeedId, captureId);
      fixtureSeedFingerprint = seed.fingerprint;
    }
  }
  if (fixtureSeedId && !isBaseline) fixtureSeedFingerprint = await fingerprintTree(fixtureRoot);
  manifest.fixtureFingerprint = fixtureSeedFingerprint || await fingerprintTree(fixtureRoot);
  const info = JSON.parse(await readFile(join(fixtureRoot, "fixture.json"), "utf8"));
  server = spawn("dotnet", [app, "dashboard", "--no-open", "--port", String(port), "--data-dir", info.data, "--repository", info.repo], { cwd: repo, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.on("data", chunk => { serverStdout = (serverStdout + scrub(chunk.toString())).slice(-16_000); });
  server.stderr.on("data", chunk => { serverStderr = (serverStderr + scrub(chunk.toString())).slice(-16_000); });
  await waitForServer();
  browser = await chromium.launch({ channel: process.env.WORKLOG_BROWSER_CHANNEL ?? "msedge", headless: true, timeout: Math.min(20_000, remaining()) });

  // Capture supported shell states across both themes and every required width.
  for (const { state, theme, width } of normalCases) {
    remaining();
    phase = `${state}/${theme}/${width}`;
    const page = await browser.newPage({ viewport: { width, height: manifest.viewportHeight } });
    activePage = page;
    pageErrors = [];
    failedRequests = [];
    page.on("pageerror", error => { pageErrors.push(scrub(error.message)); if (pageErrors.length > 50) pageErrors.shift(); });
    page.on("requestfailed", request => { failedRequests.push({ method: request.method(), url: scrub(request.url()), error: scrub(request.failure()?.errorText ?? "request failed") }); if (failedRequests.length > 100) failedRequests.shift(); });
    page.setDefaultTimeout(Math.min(12_000, remaining()));
    await page.clock.setFixedTime(new Date("2026-11-30T12:00:00Z"));
    if (state === "general-copy-toast" || state === "general-copy-fallback") {
      await page.addInitScript(mode => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
          writeText: async () => { if (mode === "general-copy-fallback") throw new DOMException("Synthetic clipboard denial.", "NotAllowedError"); },
        } });
      }, state);
    }
    const scenario = await configureScenario(page, state);
    await authorize(page, info, state);
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
    await setTheme(page, theme, state);
    await prepareState(page, state);
    await assertState(page, state);
    await capture(page, outputs.screenshotRoot, state, theme, width);
    scenario.release();
    await page.context().close();
    activePage = undefined;
  }
  for (const { width, theme } of breakpointCases) {
    phase = `breakpoint/${theme}/${width}`;
    const page = await browser.newPage({ viewport: { width, height: manifest.viewportHeight } });
    activePage = page;
    pageErrors = [];
    failedRequests = [];
    page.on("pageerror", error => { pageErrors.push(scrub(error.message)); if (pageErrors.length > 50) pageErrors.shift(); });
    page.on("requestfailed", request => { failedRequests.push({ method: request.method(), url: scrub(request.url()), error: scrub(request.failure()?.errorText ?? "request failed") }); if (failedRequests.length > 100) failedRequests.shift(); });
    page.setDefaultTimeout(Math.min(12_000, remaining()));
    await page.clock.setFixedTime(new Date("2026-11-30T12:00:00Z"));
    await authorize(page, info);
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
    await setTheme(page, theme);
    await page.locator(".app-shell").waitFor({ state: "visible" });
    const expectedSidebar = width <= 850 ? "65px" : width <= 1200 ? "195px" : "230px";
    const actualSidebar = await page.locator(".workspace").evaluate(element => getComputedStyle(element).marginLeft);
    if (actualSidebar !== expectedSidebar) throw new Error(`Expected ${expectedSidebar} sidebar transition at ${width}px, received ${actualSidebar}.`);
    await capture(page, outputs.screenshotRoot, "breakpoint", theme, width);
    await page.context().close();
    activePage = undefined;
  }
  const expectedCaptures = selectedCases?.length ?? required.length * dimensions.length * themes.length + transitionWidths.length * themes.length;
  if (manifest.states.length !== expectedCaptures) throw new Error(`Capture matrix incomplete: expected ${expectedCaptures}, captured ${manifest.states.length}.`);
  manifest.states.sort((a, b) => a.state.localeCompare(b.state) || a.theme.localeCompare(b.theme) || a.width - b.width);
  finalizeSelectorEvidence();
  await writeFile(join(outputs.evidenceRoot, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  if (fixtureSeedId && !isBaseline) await removeFixtureSeed(repo, fixtureSeedId);
  console.log(`Captured ${manifest.states.length} screenshots across the declared shell-state matrix.`);
} catch (error) {
  failurePageDiagnostics = await collectFailureDiagnostics();
  cleanup.noteFailure(`Capture failed during ${phase}: ${scrub(error instanceof Error ? error.message : "Unknown failure")}`);
  console.error(`Capture failed during ${phase}; see evidence/${captureId}/capture-failure.txt.`);
  process.exitCode = 1;
} finally {
  if (hardTimer) hardTimer();
  const cleanupResult = await cleanup.run();
  if (cleanupResult.failed) process.exitCode = 1;
}

async function configureScenario(page, state) {
  if (state === "startup-loading") {
    const gate = createCaptureGate();
    await page.route("**/api/catalog", async route => { await gate.pending; await route.continue(); }, { times: 1 });
    return gate;
  } else if (state.startsWith("startup-")) {
    await page.route("**/api/bootstrap", route => route.fulfill({ status: state === "startup-unauthorized" ? 401 : 503, contentType: "application/json", body: JSON.stringify({ error: "Synthetic startup failure." }) }), { times: 1 });
    if (state === "startup-unauthorized") await page.route("**/api/info", route => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Synthetic authorization required." }) }));
  } else if (state === "general-notice") {
    await page.route("**/api/document", route => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Synthetic document unavailable." }) }), { times: 1 });
  } else if (state === "preferences-notice") {
    await page.route("**/api/state", async route => {
      if (route.request().method() === "PUT") return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Synthetic preference save failure." }) });
      await route.continue();
    });
  } else if (state === "ready-error") {
    await page.route("**/api/timeline", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Synthetic timeline failure." }) }), { times: 1 });
  } else if (state === "live-connecting") {
    await page.route("**/api/live/negotiate*", async () => { await new Promise(() => {}); }, { times: 1 });
  } else if (state === "live-paused") {
    await page.route("**/api/live/negotiate*", route => route.fulfill({ status: 503, body: "Synthetic transport unavailable." }));
  } else if (state === "live-reconnecting") {
    let refuse = false;
    await page.route("**/api/live/negotiate*", async route => {
      if (refuse) return route.fulfill({ status: 503, body: "Synthetic reconnect interruption." });
      await route.continue();
    });
    let disconnected = false;
    await page.routeWebSocket("**/api/live*", socket => {
      const serverSocket = socket.connectToServer();
      if (disconnected) return;
      disconnected = true;
      refuse = true;
      setTimeout(() => { void serverSocket.close({ code: 1000, reason: "Synthetic reconnect capture." }); }, 250);
    });
  }
  return { release() {} };
}

async function prepareState(page, state) {
  modalIdentity = undefined;
  const navButtons = page.getByRole("navigation", { name: "Main navigation" }).locator("button");
  if (["ongoing", "daily", "history", "archive"].includes(state)) {
    const positions = { ongoing: 0, daily: 1, history: 2, archive: 3 };
    await navButtons.nth(positions[state]).click();
    if (state === "daily") await waitForApiIdle(page, { requiredPaths: ["/api/daily"], timeoutMs: Math.min(15_000, remaining()) });
    else await waitForApiIdle(page, { timeoutMs: Math.min(15_000, remaining()) });
  } else if (state === "repository-menu") {
    await page.locator(".filter-button").click();
  } else if (state === "preferences-notice") {
    await navButtons.nth(1).click();
    await waitForApiIdle(page, { requiredPaths: ["/api/daily"], timeoutMs: Math.min(15_000, remaining()) });
    await page.getByRole("combobox", { name: "Copy format" }).selectOption("markdown");
  } else if (state.startsWith("search-")) {
    const mode = state.slice("search-".length);
    await page.route("**/api/search", route => {
      const count = mode === "limited" ? 50 : mode === "result" ? 1 : 0;
      const matches = Array.from({ length: count }, (_, i) => ({ sourceId: "example/worklog", change: "activity-timeline", path: "design.md", repositories: ["example/worklog"], archived: false, line: i, section: null, excerpt: "Synthetic local fixture result.", variant: "" }));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ matches, limitReached: mode === "limited", unavailable: mode === "unavailable" ? ["Synthetic source unavailable."] : [] }) });
    });
    await page.getByRole("textbox", { name: "Search OpenSpec documents" }).fill("synthetic capture query");
  } else if (state === "general-notice") {
    await openReaderFromSearch(page, false);
  } else if (state === "general-copy-toast" || state === "general-copy-fallback") {
    await navButtons.nth(0).click();
    await page.locator(".ticket-copy").first().click();
  } else if (state === "modal-coexistence") {
    await navButtons.nth(2).click();
    const resultLine = await openReaderFromSearch(page, true, "elapsed spans");
    const readerUrl = new URL(page.url());
    modalIdentity = {
      source: readerUrl.searchParams.get("source"),
      change: readerUrl.searchParams.get("change"),
      doc: readerUrl.searchParams.get("doc"),
      variant: readerUrl.searchParams.get("variant"),
      anchor: readerUrl.searchParams.get("anchor"),
      resultLine,
    };
    if (!modalIdentity.source || !modalIdentity.change || !modalIdentity.doc) throw new Error("Search did not select a complete reader identity.");
    if (modalIdentity.anchor !== `line-${resultLine}`) throw new Error("Reader route does not retain the selected search-result line.");
    await assertReaderAnchor(page, resultLine);
    await page.getByRole("button", { name: "Close document reader" }).click();
    await page.waitForURL(url => url.pathname === "/history" && !url.searchParams.has("doc"));
    await page.getByRole("button", { name: "Clear search" }).click();
    await page.locator(".timeline-row .row-label").first().click();
    await page.getByRole("dialog", { name: "Recorded work detail" }).waitFor({ state: "visible" });
    // Browser Back restores the real History document route. It does not navigate away from History
    // and baseline routeChanged does not dispose the independently opened detail state.
    await page.goBack();
    await page.waitForURL(url => url.pathname === "/history" && url.searchParams.get("source") === modalIdentity.source && url.searchParams.get("change") === modalIdentity.change && url.searchParams.get("doc") === modalIdentity.doc && url.searchParams.get("anchor") === modalIdentity.anchor);
  }
}

async function assertState(page, state) {
  if (state === "ongoing") await page.getByRole("heading", { name: "Ongoing board" }).waitFor({ state: "visible" });
  else if (state === "daily") {
    await page.locator(".daily-panel h2#daily-title").waitFor({ state: "visible" });
    await page.locator(".daily-panel .compact-empty[role=status]").filter({ hasText: /Reading/ }).waitFor({ state: "detached" });
  }
  else if (state === "history") await page.locator(".timeline-row").first().waitFor({ state: "visible" });
  else if (state === "archive") await page.locator(".archive-entry").first().waitFor({ state: "visible" });
  else if (state === "repository-menu") await page.locator(".filter-menu").waitFor({ state: "visible" });
  else if (state === "search-result") await page.locator(".search-result").first().waitFor({ state: "visible" });
  else if (state === "search-empty") await page.locator(".compact-empty").waitFor({ state: "visible" });
  else if (state === "search-limited") await page.getByText(/Showing the first 50 matches/).waitFor({ state: "visible" });
  else if (state === "search-unavailable") await page.locator(".search-panel details.source-notices").waitFor({ state: "visible" });
  else if (state === "startup-loading") await page.getByRole("heading", { name: "Opening your workspace" }).waitFor({ state: "visible" });
  else if (state === "startup-error") await page.getByRole("heading", { name: "Could not open your workspace" }).waitFor({ state: "visible" });
  else if (state === "startup-unauthorized") await page.getByRole("heading", { name: "Connect this browser to WorkLog" }).waitFor({ state: "visible" });
  else if (state === "general-notice") await page.locator(".message.error[role=alert]").filter({ hasText: "Synthetic document unavailable" }).waitFor({ state: "visible" });
  else if (state === "preferences-notice") await page.locator(".message[role=status]").filter({ hasText: "Preferences could not be saved" }).waitFor({ state: "visible" });
  else if (state === "ready-error") await page.locator(".message.error[role=alert]").filter({ hasText: "Synthetic timeline failure" }).waitFor({ state: "visible" });
  else if (state === "live-connecting") await page.locator(".live-indicator[data-state=connecting]").waitFor({ state: "visible" });
  else if (state === "live-reconnecting") await page.locator(".live-indicator[data-state=reconnecting]").waitFor({ state: "visible", timeout: 45_000 });
  else if (state === "live-paused") await page.locator(".live-status[data-state=paused]").waitFor({ state: "visible", timeout: 45_000 });
  else if (state === "general-copy-toast") await page.locator(".copy-toast[role=status]").waitFor({ state: "visible" });
  else if (state === "general-copy-fallback") await page.locator(".clipboard-fallback").waitFor({ state: "visible" });
  else if (state === "modal-coexistence") {
    const reader = page.getByRole("dialog", { name: "OpenSpec document reader" });
    const detail = page.getByRole("dialog", { name: "Recorded work detail" });
    await reader.waitFor({ state: "visible" });
    await detail.waitFor({ state: "visible" });
    const current = new URL(page.url());
    for (const key of ["source", "change", "doc", "variant", "anchor"]) {
      if (current.searchParams.get(key) !== modalIdentity?.[key]) throw new Error(`Reader ${key} no longer matches the selected document.`);
    }
    if (await reader.locator(".document-current strong").textContent() !== modalIdentity?.doc) throw new Error("Reader rendered a different document than the selected route.");
    await reader.locator(".reader-provenance").waitFor({ state: "visible" });
    if (!(await detail.locator("h2").textContent())?.trim()) throw new Error("History detail drawer has no selected activity item.");
    await assertReaderAnchor(page, modalIdentity.resultLine);
  }
}

async function openReaderFromSearch(page, waitForReader = true, query = "timeline") {
  await page.getByRole("textbox", { name: "Search OpenSpec documents" }).fill(query);
  const result = page.locator(".search-result").first();
  await result.waitFor({ state: "visible" });
  const lineLabel = await result.locator(".result-line").innerText();
  const match = lineLabel.match(/Line\s+(\d+)/);
  if (!match) throw new Error("Search result does not expose a source line.");
  const resultLine = Number(match[1]) - 1;
  await result.click();
  if (waitForReader) await page.getByRole("dialog", { name: "OpenSpec document reader" }).waitFor({ state: "visible" });
  return resultLine;
}

async function assertReaderAnchor(page, line) {
  if (!Number.isInteger(line) || line < 0) throw new Error("Search result has no valid line anchor.");
  const anchor = `line-${line}`;
  await page.waitForFunction(expected => {
    const route = new URL(location.href);
    const target = Array.from(document.querySelectorAll(".reader .markdown [data-start]"))
      .find(element => Number(element.getAttribute("data-start")) <= Number(expected.slice(5))
        && Number(element.getAttribute("data-end")) > Number(expected.slice(5)));
    return route.searchParams.get("anchor") === expected && !!target && document.activeElement === target;
  }, anchor, { timeout: Math.min(12_000, remaining()) });
  const unavailable = page.getByText("That section or task is unavailable or ambiguous. The current document is open.", { exact: true });
  if (await unavailable.count()) throw new Error("A valid search-result line unexpectedly produced the unavailable-anchor notice.");
}

async function authorize(page, info, state = "") {
  trackApiLifecycle(page);
  const health = await (await fetch(base + "/health")).json();
  const secret = await readFile(join(info.data, "dashboard.secret"));
  const signature = createHmac("sha256", secret).update("launch:" + health.instance).digest("hex");
  const response = await fetch(base + "/api/launch", { method: "POST", headers: { "X-WorkLog-Launch": signature } });
  const { token } = await response.json();
  page.setDefaultNavigationTimeout(Math.min(30_000, remaining()));
  await page.goto(base + "/ongoing#connect=" + token);
  if (!state.startsWith("startup-")) {
    await page.getByRole("heading", { name: "Ongoing board" }).waitFor({ state: "visible", timeout: Math.min(30_000, remaining()) });
    await waitForApiIdle(page, { requiredPaths: state === "ready-error" ? initialDataApis.filter(path => path !== "/api/ongoing/unlinked") : initialDataApis, timeoutMs: Math.min(20_000, remaining()) });
  }
}

async function setTheme(page, theme, state = "") {
  const tracker = trackApiLifecycle(page);
  const savedStates = tracker.count("/api/state", "PUT");
  const switchToLight = page.getByRole("button", { name: "Switch to light theme" });
  const switchToDark = page.getByRole("button", { name: "Switch to dark theme" });
  let changed = false;
  if (theme === "light" && await switchToLight.isVisible()) { await switchToLight.click(); changed = true; }
  else if (theme === "dark" && await switchToDark.isVisible()) { await switchToDark.click(); changed = true; }
  const actual = await page.locator("html").getAttribute("data-theme");
  if (actual !== theme) throw new Error(`Could not select ${theme} theme; rendered theme was ${actual}.`);
  if (shouldWaitForThemeSave(state, changed)) await waitForApiCount(page, "/api/state", savedStates + 1, { method: "PUT", timeoutMs: Math.min(15_000, remaining()) });
}

async function capture(page, root, state, theme, width) {
  await page.locator(".app-shell").waitFor({ state: "visible" });
  if (!state.startsWith("startup-")) await waitForApiIdle(page, { timeoutMs: Math.min(15_000, remaining()) });
  await redactLocalText(page);
  const path = join(root, `${state}-${theme}-${width}.png`);
  await page.screenshot({ path, animations: "disabled", fullPage: false });
  const inspection = await collectStyleEvidence(page);
  const captureKey = `${state}/${theme}/${width}`;
  for (const selector of inspection.selectorInventory) {
    manifest.selectorInventoryProvenance[selector] ??= [];
    manifest.selectorInventoryProvenance[selector].push(captureKey);
  }
  const readiness = await collectReadiness(page, state);
  manifest.states.push({ state, theme, width, height: manifest.viewportHeight, file: relative(repo, path).replaceAll("\\", "/"), sha256: await hash(path), computedStyles: inspection.computedStyles, selectorConsumerMap: inspection.selectorConsumers, readiness });
}

async function collectReadiness(page, state) {
  const tracker = trackApiLifecycle(page);
  const api = tracker.snapshot();
  const dom = await page.evaluate(() => {
    const text = selector => document.querySelector(selector)?.textContent?.trim() ?? null;
    const list = (selector, attribute) => [...document.querySelectorAll(selector)].map(element => attribute ? element.getAttribute(attribute) : element.textContent?.trim()).filter(Boolean);
    return {
      route: location.pathname,
      overview: [...document.querySelectorAll(".stats-grid .stat-card")].map(card => ({ label: card.querySelector(":scope > span")?.textContent?.trim() ?? null, value: card.querySelector("strong")?.textContent?.trim() ?? null })),
      board: [...document.querySelectorAll(".board-column")].map(column => ({ stage: column.getAttribute("data-stage"), count: column.querySelector(".badge")?.textContent?.trim() ?? null, cards: listWithin(column, ".board-card", "data-card-key") })),
      reviews: { total: text(".review-total"), groups: [...document.querySelectorAll(".review-group")].map(group => group.querySelector(".result-title")?.textContent?.trim() ?? "") },
      daily: { day: text("[data-testid=daily-day]"), yesterday: list("[data-testid=daily-line]", "data-item-id"), today: list("[data-testid=daily-today-line]", "data-card-key"), reading: [...document.querySelectorAll(".daily-panel [role=status]")].map(item => item.textContent?.trim()).filter(value => /Reading/.test(value ?? "")) },
      history: { rows: [...document.querySelectorAll(".timeline-row .row-label strong")].map(item => item.textContent?.trim() ?? "") },
      archive: list(".archive-entry [data-testid=archive-name]", null),
      visibleLoading: [...document.querySelectorAll(".compact-empty[role=status]")].map(item => item.textContent?.trim()).filter(value => /Reading/.test(value ?? "")),
    };
    function listWithin(parent, selector, attribute) { return [...parent.querySelectorAll(selector)].map(element => element.getAttribute(attribute)).filter(Boolean); }
  });
  const expectedPaths = state.startsWith("startup-") ? [] : state === "ready-error" ? initialDataApis.filter(path => path !== "/api/ongoing/unlinked") : initialDataApis;
  return { expectedApis: expectedPaths, observedApis: api.completed.map(item => item.request), responses: api.statuses, failures: api.failures.map(item => ({ ...item, error: scrub(item.error) })), dom };
}

async function collectStyleEvidence(page) {
  return page.evaluate(() => {
    const computedStyles = {};
    for (const selector of [".app-shell", ".sidebar", ".sidebar-label", ".sidebar-label.task-outline-label", ".nav-count", ".repo-link", ".workspace", ".topbar", ".breadcrumb", ".topbar-right", ".page-heading", ".filter-wrapper", ".filter-button", ".search-bar", ".search-panel", ".search-result", ".source-notices", ".message", ".live-indicator", ".live-status", ".copy-toast", ".clipboard-fallback", ".reader-backdrop", ".reader", ".reader-header", ".reader-meta", ".reader-body", ".document-navigation", ".document-scroll", ".source-text", ".markdown", ".review-note", ".activity-detail", ".detail-backdrop", ".observation-list", ".ticket-links", ".ticket-link", ".ticket-ref", ".daily-panel", ".daily-list", ".timeline-row", ".archive-entry", ".board-card", ".stat-card", ".page-footer"]) {
      const element = document.querySelector(selector);
      if (!element) { computedStyles[selector] = null; continue; }
      const style = getComputedStyle(element);
      computedStyles[selector] = Object.fromEntries(["display", "position", "width", "height", "margin-left", "padding", "gap", "color", "background-color", "font-size", "font-weight", "line-height", "border-radius", "border-color", "border-top-color", "z-index", "overflow", "flex-direction", "align-items", "justify-content", "box-shadow", "white-space", "text-align", "grid-template-columns", "opacity"].map(property => [property, style.getPropertyValue(property)]));
    }
    const selectorInventory = [];
    const selectorConsumers = {};
    const visit = rules => {
      for (const rule of rules) {
        if (typeof rule.selectorText === "string") {
          const selector = rule.selectorText;
          selectorInventory.push(selector);
          try { selectorConsumers[selector] = document.querySelectorAll(selector).length; }
          catch { selectorConsumers[selector] = null; }
        } else if (rule.cssRules) visit(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try { visit(sheet.cssRules); } catch { selectorInventory.push(`[inaccessible stylesheet] ${sheet.href ?? "inline"}`); }
    }
    return { computedStyles, selectorConsumers, selectorInventory: [...new Set(selectorInventory)].sort() };
  });
}

function finalizeSelectorEvidence() {
  manifest.selectorInventory = Object.keys(manifest.selectorInventoryProvenance).sort();
  for (const captures of Object.values(manifest.selectorInventoryProvenance)) captures.sort();
  for (const state of manifest.states) {
    state.selectorConsumers = manifest.selectorInventory.map(selector => Object.hasOwn(state.selectorConsumerMap, selector) ? state.selectorConsumerMap[selector] : null);
    delete state.selectorConsumerMap;
  }
}

async function redactLocalText(page) {
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      node.nodeValue = (node.nodeValue ?? "")
        .replace(/\b[A-Z]:[\\/][^\s<>"']+/gi, "<local-path>")
        .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<local-host>");
    }
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 200; attempt++) {
    remaining();
    if (server.exitCode !== null || server.signalCode !== null) throw new Error("Owned baseline server exited before readiness.");
    try { if ((await fetch(base + "/health")).ok) return; } catch { /* bounded startup retry */ }
    await new Promise(done => setTimeout(done, 100));
  }
  throw new Error("Owned baseline server did not become ready in 20 seconds.");
}

function remaining() { const value = deadline - Date.now(); if (value <= 0) throw new Error("Capture exceeded its 25-minute deadline."); return Math.max(1000, value); }
async function stopOwnedServer() {
  if (!server) return;
  if (server.exitCode !== null || server.signalCode !== null) { serverTermination = { exitCode: server.exitCode, signalCode: server.signalCode }; return; }
  const owned = server, exited = new Promise(done => owned.once("exit", done));
  owned.kill();
  await Promise.race([exited, new Promise(done => setTimeout(done, 3000))]);
  if (owned.exitCode === null && owned.signalCode === null) { owned.kill("SIGKILL"); await Promise.race([exited, new Promise(done => setTimeout(done, 2000))]); }
  if (owned.exitCode === null && owned.signalCode === null) throw new Error("Owned baseline server did not confirm exit after bounded termination.");
  serverTermination = { exitCode: owned.exitCode, signalCode: owned.signalCode };
  server = undefined;
}
async function removeFixtureSafely() {
  if (fixtureRoot) await removeOwnedFixture(repo, fixtureRoot, fixtureOwnerCaptureId);
}
async function hash(path) { return createHash("sha256").update(await readFile(path)).digest("hex").toUpperCase(); }
async function collectFailureDiagnostics() {
  const browser = { phase, pageErrors: [...pageErrors].map(scrub), failedRequests: failedRequests.map(item => ({ method: scrub(item.method), url: scrub(item.url), error: scrub(item.error) })) };
  if (!activePage) return browser;
  try { browser.url = scrub(activePage.url()); } catch { browser.url = ""; }
  try { browser.title = scrub(await activePage.title()); } catch { browser.title = ""; }
  try { browser.bodyText = scrub((await activePage.locator("body").innerText({ timeout: 1000 })).slice(0, 2000)); } catch { browser.bodyText = ""; }
  return browser;
}
function scrub(text) { return text.replace(/#connect=[a-f0-9]+/gi, "#connect=[redacted]").replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<local-host>").replace(/[A-Z]:[\\/][^\s\r\n]+/gi, "<local-path>").replace(/(authorization|cookie|set-cookie|password|token|secret)\s*[:=]\s*[^\s;,&]+/gi, "$1=[redacted]"); }

function parseArguments(args) {
  const id = args[0] ?? "";
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(id)) throw new Error("Usage: capture-shell.mjs <new-capture-id> [--subject final --dll <repo-relative-path> --sha256 <expected-hash>].");
  let mode = "baseline", dll = "", hashValue = "", fixtureSeedId = "", caseSelection = "";
  for (let index = 1; index < args.length; index += 2) {
    const key = args[index], value = args[index + 1];
    if (!value) throw new Error("Capture option requires a value.");
    if (key === "--subject" && value === "final") mode = value;
    else if (key === "--dll" && !dll) dll = value;
    else if (key === "--sha256" && !hashValue) hashValue = value.toUpperCase();
    else if (key === "--fixture-seed" && !fixtureSeedId && /^[a-z0-9][a-z0-9-]{0,31}$/.test(value)) fixtureSeedId = value;
    else if (key === "--cases" && !caseSelection) caseSelection = value;
    else throw new Error(`Unknown or duplicate capture option ${key}.`);
  }
  if (mode === "baseline") {
    if (dll || hashValue) throw new Error("Baseline subject is immutable; custom DLL/hash options require --subject final.");
    return { captureId: id, subject: "artifacts/shell-baseline/app/worklog.dll", expectedHash: "76F6C89D8213A66BC6EEE19E7D77B5D3A40174EE58EFF65FD6F710D3A419612F", fixtureSeedId, caseSelection };
  }
  if (!dll || !/^[0-9A-F]{64}$/.test(hashValue)) throw new Error("Final capture requires --dll and a 64-digit --sha256.");
  if (!dll.replaceAll("\\", "/").startsWith("artifacts/")) throw new Error("Final DLL must be inside repository artifacts/.");
  if (extname(dll).toLowerCase() !== ".dll") throw new Error("Final subject must be a Release DLL.");
  if (dll.replaceAll("\\", "/") === "artifacts/shell-baseline/app/worklog.dll") throw new Error("The final subject cannot be the pinned baseline DLL.");
  return { captureId: id, subject: dll.replaceAll("\\", "/"), expectedHash: hashValue, fixtureSeedId, caseSelection };
}

function parseCaseSelection(value) {
  if (!value) return null;
  const items = value.split(",").map(item => {
    const [state, theme, rawWidth, extra] = item.split("/");
    const width = Number(rawWidth);
    const validWidth = state === "breakpoint" ? transitionWidths.includes(width) : dimensions.includes(width);
    if (extra || !validWidth || !themes.includes(theme) || (state !== "breakpoint" && !required.includes(state))) throw new Error(`Invalid diagnostic capture case: ${item}.`);
    return { state, theme, width };
  });
  const keys = items.map(item => `${item.state}/${item.theme}/${item.width}`);
  if (new Set(keys).size !== keys.length) throw new Error("Diagnostic capture cases must be unique.");
  return items;
}

function samePath(left, right) { const a = resolve(left), b = resolve(right); return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b; }
