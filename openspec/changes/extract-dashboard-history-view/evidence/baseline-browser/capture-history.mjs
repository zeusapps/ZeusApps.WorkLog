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
      await page.clock.install({ time: captureTime });
      await authorize(page, info, base);
      await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
      await page.getByRole("button", { name: "All repositories", exact: true }).click();
      await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Work history" }).click();
      await page.getByRole("heading", { name: "Work over time" }).waitFor({ timeout: 30000 });
      await setTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      const capture = async (state) => {
        await assertTheme(page, theme);
        const path = join(output, `baseline-v3-history-${state}-${theme}-${width}.png`);
        await page.screenshot({ path, fullPage: true, animations: "disabled" });
        console.log(`captured ${state}/${theme}/${width}`);
      };

      await resetHistory(page, theme);
      await capture("default");

      await resetHistory(page, theme);
      const day = page.locator(".daily-item").first();
      if (await day.count()) await day.click();
      await page.getByText("Back to", { exact: false }).waitFor({ timeout: 10000 });
      await capture("focused-day");

      await resetHistory(page, theme);
      await page.getByRole("textbox", { name: "Ticket filter" }).fill("DEP-12");
      await page.getByRole("textbox", { name: "Ticket filter" }).press("Enter");
      await page.getByText("Showing work items with an observation for ticket", { exact: false }).waitFor({ timeout: 15000 });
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
        const counter = document.querySelector(".search-panel .section-heading .muted")?.textContent ?? "";
        const rows = document.querySelectorAll(".search-result-row");
        return !counter.includes("Searching") && counter.includes(`${expectedCount} matches`) && rows.length === expectedCount;
      }, searchResults.matches.length, { timeout: 20000 });
      await page.locator(".search-result-row .result-path").filter({ hasText: "design.md" }).first().waitFor({ state: "visible" });
      await capture("shared-search");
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
  const ticket = page.getByRole("textbox", { name: "Ticket filter" });
  if (await ticket.inputValue()) await page.getByRole("button", { name: "Clear ticket filter" }).click();
  const reset = page.getByRole("button", { name: "Last 30 days", exact: true });
  if (await reset.count()) await reset.click();
  await page.getByRole("heading", { name: "Work over time" }).waitFor({ timeout: 20000 });
  await assertTheme(page, expectedTheme);
}
