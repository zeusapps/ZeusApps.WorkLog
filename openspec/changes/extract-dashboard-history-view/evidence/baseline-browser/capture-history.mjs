// Repeatable local visual capture for the History extraction. Set REPO_ROOT to either
// the detached baseline checkout or the current checkout after its Release build.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { mkdir, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

const repo = resolve(process.env.REPO_ROOT ?? process.cwd());
const output = resolve(process.env.OUTPUT_DIR ?? join(repo, "artifacts/history-dashboard-captures"));
const sdkRoot = process.env.DOTNET_ROOT;
if (!sdkRoot) throw new Error("DOTNET_ROOT must name the SDK used to build this checkout.");
const dotnet = join(sdkRoot, "dotnet.exe");
const require = createRequire(join(repo, "dashboard/package.json"));
const { chromium } = require("@playwright/test");
const smoke = join(repo, "tools/WorkLog.Smoke/bin/Release/net10.0/WorkLog.Smoke.dll");
const app = join(repo, "src/WorkLog/bin/Release/net10.0/worklog.dll");
const fixtureRoot = join(repo, "artifacts/dashboard-e2e", "history-capture-" + randomUUID());
if (!process.env.CAPTURE_SOURCE) throw new Error("CAPTURE_SOURCE must identify the baseline or current capture matrix.");
const launchLog = join(fixtureRoot, "editor-launches.log");
const childEnv = { ...process.env, WORKLOG_DASHBOARD_TEST_LAUNCH_LOG: launchLog };
const testPort = await freePort();
const base = `http://127.0.0.1:${testPort}`;
let child;
let browser;

try {
  await mkdir(output, { recursive: true });
  const fixture = spawnSync(dotnet, [smoke, "--dashboard-fixture", fixtureRoot], {
    cwd: repo, encoding: "utf8", windowsHide: true, env: childEnv,
  });
  if (fixture.status !== 0) throw new Error("Isolated fixture generation failed.");
  const info = JSON.parse(await readFile(join(fixtureRoot, "fixture.json"), "utf8"));
  // The smoke fixture records observations relative to the instant it is made.
  // Freeze every browser page to one instant just after fixture generation.
  const captureTime = new Date();
  child = spawn(dotnet, [app, "dashboard", "--no-open", "--port", String(testPort), "--data-dir", info.data, "--repository", info.repo], {
    cwd: repo, env: childEnv, windowsHide: true, stdio: "ignore",
  });
  await waitForServer(child, base);
  browser = await chromium.launch({ channel: "msedge", headless: true });
  for (const width of [1440, 600]) {
    for (const theme of ["dark", "light"]) {
      // Enter History at desktop width so the repository and primary navigation
      // controls are available, then capture the same state at the target width.
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.clock.setFixedTime(captureTime);
      await authorize(page, info, base);
      await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
      await selectAllRepositories(page);
      await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Work history" }).click();
      await page.getByRole("heading", { name: "Work over time" }).waitFor({ timeout: 30000 });
      await waitForLive(page);
      await setTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      const capture = async (state, expectedMatches) => {
        const path = join(output, `history-${state}-${theme}-${width}.png`);
        for (let attempt = 0; attempt < 2; attempt++) {
          const ready = await waitForHistoryReady(page, state, expectedMatches);
          await assertTheme(page, theme);
          if (state === "shared-search") await assertSearchCount(page, expectedMatches);
          const before = await captureSnapshot(page, state);
          if (!snapshotReady(before, state, expectedMatches) || (state !== "shared-search" && before.bounds !== ready.bounds)) continue;
          await page.screenshot({ path, fullPage: true, animations: "disabled" });
          const after = await captureSnapshot(page, state);
          if (snapshotReady(after, state, expectedMatches) && before.bounds === after.bounds) {
            console.log(`captured ${state}/${theme}/${width}`);
            return;
          }
        }
        throw new Error(`Capture state kept changing before or during screenshot: ${state}/${theme}/${width}.`);
      };

      await resetHistory(page, theme);
      await capture("default");

      await resetHistory(page, theme);
      const day = page.locator(".daily-item").first();
      if (!(await day.count())) throw new Error("The all-repositories fixture has no activity date to focus.");
      await day.click();
      await page.getByText("Back to", { exact: false }).waitFor({ timeout: 10000 });
      await capture("focused-day");

      await resetHistory(page, theme);
      await page.getByRole("textbox", { name: "Ticket filter" }).fill("DEP-12");
      await page.getByRole("textbox", { name: "Ticket filter" }).press("Enter");
      await page.getByText("Showing work items with an observation for ticket", { exact: false }).waitFor({ timeout: 15000 });
      await waitForHistoryReady(page, "ticket-filter");
      const ticketCount = Number((await page.locator(".history-stats .stat-card").first().locator("strong").textContent())?.trim());
      if (!Number.isInteger(ticketCount) || ticketCount < 1) throw new Error("DEP-12 did not match any work in the all-repositories fixture.");
      console.log(`fixture DEP-12 work items across all repositories: ${ticketCount}`);
      await capture("ticket-filter");

      await resetHistory(page, theme);
      const searchResponsePromise = page.waitForResponse((response) => {
        const request = response.request();
        return new URL(response.url()).pathname === "/api/search" && request.method() === "POST";
      }, { timeout: 20000 });
      await page.getByRole("textbox", { name: "Search OpenSpec documents" }).fill("design");
      const searchResponse = await searchResponsePromise;
      if (!searchResponse.ok()) throw new Error(`Search API returned HTTP ${searchResponse.status()}.`);
      const searchResults = await searchResponse.json();
      const expectedMatch = searchResults.matches?.some((match) => match.change === "activity-timeline" && match.path === "design.md");
      if (!expectedMatch) throw new Error("Search API completed without the expected activity-timeline/design.md fixture match.");
      await page.getByRole("heading", { name: "Search results" }).waitFor({ timeout: 20000 });
      await page.waitForFunction((expectedCount) => {
        const counter = (document.querySelector(".search-panel .section-heading .muted")?.textContent ?? "").replace(/\s+/g, " ").trim();
        const rows = document.querySelectorAll(".search-result-row");
        return counter === `${expectedCount} matches` && rows.length === expectedCount;
      }, searchResults.matches.length, { timeout: 20000 });
      await page.locator(".search-result-row .result-path").filter({ hasText: "design.md" }).first().waitFor({ state: "visible" });
      await capture("shared-search", searchResults.matches.length);
      await page.close();
    }
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (child && child.exitCode === null) {
    child.kill();
    await Promise.race([
      new Promise((done) => child.once("exit", done)),
      new Promise((done) => setTimeout(done, 10000)),
    ]);
  }
  if (!child || child.exitCode !== null) await rm(fixtureRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
}

async function freePort() {
  const socket = createServer();
  await new Promise((done, fail) => socket.once("error", fail).listen(0, "127.0.0.1", done));
  const address = socket.address();
  if (!address || typeof address === "string") throw new Error("Could not choose an isolated dashboard port.");
  await new Promise((done, fail) => socket.close((error) => error ? fail(error) : done()));
  return address.port;
}

async function waitForServer(process, url) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (process.exitCode !== null) throw new Error("Isolated dashboard exited during startup.");
    try { if ((await fetch(url + "/health")).ok) return; } catch { /* wait for startup */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error("Isolated dashboard did not become ready within 15 seconds.");
}

async function authorize(page, fixture, url) {
  const health = await (await fetch(url + "/health")).json();
  const secret = await readFile(join(fixture.data, "dashboard.secret"));
  const response = await fetch(url + "/api/launch", {
    method: "POST",
    headers: { "X-WorkLog-Launch": createHmac("sha256", secret).update("launch:" + health.instance).digest("hex") },
  });
  if (!response.ok) throw new Error("Isolated browser authorization failed.");
  const { token } = await response.json();
  await page.goto(url + "/history#" + "connect=" + token);
}

async function setTheme(page, wanted) {
  const current = await page.locator("html").getAttribute("data-theme");
  if (current !== wanted) {
    const label = current === "dark" ? "Switch to light theme" : "Switch to dark theme";
    await page.getByRole("button", { name: label, exact: true }).click();
    // Theme preference persistence is debounced by 350 ms; allow it to reach
    // the fixture server before resetHistory reloads the page.
    await page.waitForTimeout(500);
  }
  await assertTheme(page, wanted);
}

async function assertTheme(page, wanted) {
  await page.waitForFunction((expected) => document.documentElement.dataset.theme === expected, wanted, { timeout: 5000 });
  const actual = await page.locator("html").getAttribute("data-theme");
  if (actual !== wanted) throw new Error(`Theme assertion failed: expected ${wanted}, got ${actual}.`);
}

async function resetHistory(page, expectedTheme) {
  await page.goto(new URL("/history", page.url()).toString());
  await selectAllRepositories(page);
  const ticket = page.getByRole("textbox", { name: "Ticket filter" });
  if (await ticket.inputValue()) await page.getByRole("button", { name: "Clear ticket filter" }).click();
  const reset = page.getByRole("button", { name: "Last 30 days", exact: true });
  if (await reset.count()) await reset.click();
  await page.getByRole("heading", { name: "Work over time" }).waitFor({ timeout: 20000 });
  await waitForLive(page);
  await waitForHistoryReady(page, "default");
  await assertTheme(page, expectedTheme);
}

async function selectAllRepositories(page) {
  const all = page.locator(".sidebar .repo-link").first();
  await all.waitFor({ state: "attached", timeout: 20000 });
  const chosen = await all.evaluate((button) => button.classList.contains("chosen"));
  if (!chosen) {
    if (await all.isVisible()) {
      await all.click();
    } else {
      const viewport = page.viewportSize();
      await page.setViewportSize({ width: 1440, height: viewport?.height ?? 900 });
      await all.click();
      if (viewport) await page.setViewportSize(viewport);
    }
  }
  await page.waitForFunction(() => {
    const allButton = [...document.querySelectorAll(".repo-link")].find((button) => button.textContent?.trim().startsWith("All repositories"));
    return !!allButton?.classList.contains("chosen");
  }, null, { timeout: 10000 });
}

async function waitForLive(page) {
  await page.getByRole("img", { name: /Local journal: Live/ }).waitFor({ state: "visible", timeout: 30000 });
}

async function waitForHistoryReady(page, wanted, expectedMatches, attempt = 0) {
  if (wanted === "shared-search") {
    await page.waitForFunction((expectedCount) => {
      const panel = document.querySelector(".search-panel");
      const rows = document.querySelectorAll(".search-result-row");
      const counter = (panel?.querySelector(".section-heading .muted")?.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!panel || counter !== `${expectedCount} matches` || rows.length !== expectedCount) return false;
      const bounds = JSON.stringify([document.documentElement.scrollHeight, document.body.scrollHeight, panel.getBoundingClientRect().toJSON(), counter, rows.length]);
      const previous = window.__historyCaptureBounds;
      window.__historyCaptureBounds = previous?.bounds === bounds ? { bounds, stable: previous.stable + 1 } : { bounds, stable: 0 };
      return window.__historyCaptureBounds.stable >= 4;
    }, expectedMatches, { timeout: 30000 });
    const actual = await page.evaluate(() => ({
      searchMatches: document.querySelectorAll(".search-result-row").length,
      counter: (document.querySelector(".search-panel .section-heading .muted")?.textContent ?? "").replace(/\s+/g, " ").trim(),
      height: document.documentElement.scrollHeight,
    }));
    if (actual.counter !== `${expectedMatches} matches` || actual.searchMatches !== expectedMatches) {
      if (attempt < 1) return waitForHistoryReady(page, wanted, expectedMatches, attempt + 1);
      throw new Error(`Search did not remain settled after bounds stabilized: ${JSON.stringify(actual)}`);
    }
    console.log(`ready shared-search ${JSON.stringify(actual)}`);
    return actual;
  }
  try { await page.waitForFunction((state) => {
    const stats = document.querySelector(".history-stats");
    const timeline = document.querySelector(".timeline-panel");
    const daily = document.querySelector(".daily-panel");
    const insights = document.querySelector(".insights-grid");
    const footer = timeline?.querySelector(".panel-footnote");
    const all = [...document.querySelectorAll(".repo-link")].find((button) => button.textContent?.trim().startsWith("All repositories"));
    const repositories = document.querySelectorAll(".repo-link").length - 1;
    const range = document.querySelector(".history-controls .range-fields .segmented button[aria-pressed='true']")?.textContent?.trim();
    const count = Number(stats?.querySelector(".stat-card strong")?.textContent?.trim());
    const filter = document.querySelector(".ticket-filter-active");
    const focus = document.querySelector(".history-controls .range-focus:not(.ticket-filter-active)");
    if (stats?.getAttribute("aria-busy") !== "false" || !timeline || !daily || !insights || !footer || !all?.classList.contains("chosen") || repositories !== 9) return false;
    if (state !== "focused-day" && range !== "Last 30 days") return false;
    if (insights.querySelectorAll(".insight-panel").length !== 3 || !footer.textContent?.includes("work items")) return false;
    if (state === "default" && (filter || focus || count !== 74)) return false;
    if (state === "focused-day" && (!focus || filter)) return false;
    if (state === "ticket-filter" && (!filter?.textContent?.includes("DEP-12") || !Number.isInteger(count) || count < 1 || focus)) return false;
    const rect = (element) => {
      const value = element.getBoundingClientRect();
      return [value.x, value.y, value.width, value.height].map((part) => Math.round(part * 100) / 100);
    };
    const bounds = JSON.stringify([document.documentElement.scrollHeight, document.body.scrollHeight, rect(document.querySelector("main")), rect(stats), rect(daily), rect(insights), rect(footer)]);
    const previous = window.__historyCaptureBounds;
    window.__historyCaptureBounds = previous?.bounds === bounds ? { bounds, stable: previous.stable + 1 } : { bounds, stable: 0 };
    return window.__historyCaptureBounds.stable >= 4;
  }, wanted, { timeout: 30000 }); } catch (error) {
    const diagnostic = await page.evaluate(() => ({ busy: document.querySelector(".history-stats")?.getAttribute("aria-busy"), daily: !!document.querySelector(".daily-panel"), insights: document.querySelectorAll(".insights-grid .insight-panel").length, footer: !!document.querySelector(".timeline-panel .panel-footnote"), all: [...document.querySelectorAll(".repo-link")].find((button) => button.textContent?.trim().startsWith("All repositories"))?.classList.contains("chosen"), items: document.querySelector(".history-stats .stat-card strong")?.textContent?.trim(), focused: !!document.querySelector(".history-controls .range-focus:not(.ticket-filter-active)"), ticket: document.querySelector(".ticket-filter-active strong")?.textContent?.trim() ?? null, range: document.querySelector(".history-controls .range-fields .segmented button[aria-pressed='true']")?.textContent?.trim(), search: document.querySelectorAll(".search-result-row").length, bounds: window.__historyCaptureBounds }));
    throw new Error(`History readiness timed out for ${wanted}: ${JSON.stringify(diagnostic)}; ${error.message}`);
  }
  const actual = await page.evaluate(() => ({
    repositories: document.querySelectorAll(".repo-link").length - 1,
    allSelected: [...document.querySelectorAll(".repo-link")].find((button) => button.textContent?.trim().startsWith("All repositories"))?.classList.contains("chosen") ?? false,
    workItems: document.querySelector(".history-stats .stat-card strong")?.textContent?.trim(),
    ticket: document.querySelector(".ticket-filter-active strong")?.textContent?.trim() ?? null,
    focused: !!document.querySelector(".history-controls .range-focus:not(.ticket-filter-active)"),
    busy: document.querySelector(".history-stats")?.getAttribute("aria-busy"),
    range: document.querySelector(".history-controls .segmented button[aria-pressed='true']")?.textContent?.trim(),
    insightPanels: document.querySelectorAll(".insights-grid .insight-panel").length,
    footer: !!document.querySelector(".timeline-panel .panel-footnote"),
    height: document.documentElement.scrollHeight,
    bounds: JSON.stringify([document.documentElement.scrollHeight, ...["main", ".history-stats", ".daily-panel", ".insights-grid", ".timeline-panel .panel-footnote"].map((selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height].map((part) => Math.round(part * 100) / 100);
    })]),
  }));
  if (!snapshotReady(actual, wanted, expectedMatches)) {
    if (attempt < 1) return waitForHistoryReady(page, wanted, expectedMatches, attempt + 1);
    throw new Error(`History state changed after stable bounds: ${JSON.stringify(actual)}`);
  }
  console.log(`ready ${wanted} ${JSON.stringify(actual)}`);
  return actual;
}

async function captureSnapshot(page, state) {
  return page.evaluate((wanted) => {
    const elements = wanted === "shared-search"
      ? ["main", ".search-panel"]
      : ["main", ".history-stats", ".daily-panel", ".insights-grid", ".timeline-panel .panel-footnote"];
    const rect = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const value = element.getBoundingClientRect();
      return [value.x, value.y, value.width, value.height].map((part) => Math.round(part * 100) / 100);
    };
    const stats = document.querySelector(".history-stats");
    const all = [...document.querySelectorAll(".repo-link")].find((button) => button.textContent?.trim().startsWith("All repositories"));
    return {
      busy: stats?.getAttribute("aria-busy"),
      workItems: stats?.querySelector(".stat-card strong")?.textContent?.trim(),
      repositories: document.querySelectorAll(".repo-link").length - 1,
      allSelected: !!all?.classList.contains("chosen"),
      range: document.querySelector(".history-controls .segmented button[aria-pressed='true']")?.textContent?.trim(),
      ticket: document.querySelector(".ticket-filter-active strong")?.textContent?.trim() ?? null,
      focused: !!document.querySelector(".history-controls .range-focus:not(.ticket-filter-active)"),
      insightPanels: document.querySelectorAll(".insights-grid .insight-panel").length,
      footer: !!document.querySelector(".timeline-panel .panel-footnote"),
      searchCounter: (document.querySelector(".search-panel .section-heading .muted")?.textContent ?? "").replace(/\s+/g, " ").trim(),
      searchMatches: document.querySelectorAll(".search-result-row").length,
      height: document.documentElement.scrollHeight,
      bounds: JSON.stringify([document.documentElement.scrollHeight, ...elements.map(rect)]),
    };
  }, state);
}

function snapshotReady(snapshot, state, expectedMatches) {
  if (state === "shared-search") return snapshot.searchCounter === `${expectedMatches} matches` && snapshot.searchMatches === expectedMatches;
  const count = Number(snapshot.workItems);
  if (snapshot.busy !== "false" || !snapshot.allSelected || snapshot.repositories !== 9 || (state !== "focused-day" && snapshot.range !== "Last 30 days")
    || snapshot.insightPanels !== 3 || !snapshot.footer) return false;
  if (state === "default") return count === 74 && !snapshot.ticket && !snapshot.focused;
  if (state === "focused-day") return count === 2 && !snapshot.ticket && snapshot.focused;
  if (state === "ticket-filter") return count === 2 && snapshot.ticket === "DEP-12" && !snapshot.focused;
  return false;
}

async function assertSearchCount(page, expectedCount) {
  const actual = await page.evaluate(() => ({
    counter: (document.querySelector(".search-panel .section-heading .muted")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    rows: document.querySelectorAll(".search-result-row").length,
  }));
  if (actual.counter !== `${expectedCount} matches` || actual.rows !== expectedCount) throw new Error(`Search changed before screenshot: ${JSON.stringify(actual)}`);
}
