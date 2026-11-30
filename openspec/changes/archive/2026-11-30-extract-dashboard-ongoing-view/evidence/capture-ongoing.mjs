// Repeatable baseline/final screenshot capture for the Ongoing and dependent Daily views.
// Run from the repository root with DOTNET_ROOT, CAPTURE_APP, CAPTURE_APP_SHA256 and a new OUTPUT_DIR set.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { appendFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { join, resolve } from "node:path";

const repo = resolve(process.env.REPO_ROOT ?? process.cwd());
const changeRoot = join(repo, "openspec/changes/extract-dashboard-ongoing-view");
const outputValue = process.env.OUTPUT_DIR;
if (!outputValue) throw new Error("OUTPUT_DIR must name a new, empty capture directory.");
const output = resolve(outputValue);
const evidence = join(changeRoot, "evidence/capture-baseline");
if (output.toLowerCase() === join(changeRoot, "screenshots/baseline").toLowerCase())
  throw new Error("OUTPUT_DIR cannot target the original baseline screenshot directory.");
const sdkRoot = process.env.DOTNET_ROOT;
if (!sdkRoot) throw new Error("DOTNET_ROOT must name the SDK used to build this checkout.");
const dotnet = join(sdkRoot, "dotnet.exe");
const require = createRequire(join(repo, "dashboard/package.json"));
const { chromium } = require("@playwright/test");
const smoke = join(repo, "tools/WorkLog.Smoke/bin/Release/net10.0/WorkLog.Smoke.dll");
const appValue = process.env.CAPTURE_APP;
const expectedAppHash = process.env.CAPTURE_APP_SHA256?.toUpperCase();
if (!appValue || !expectedAppHash || !/^[A-F0-9]{64}$/.test(expectedAppHash))
  throw new Error("CAPTURE_APP and its 64-character CAPTURE_APP_SHA256 are required.");
const app = resolve(appValue);
const seederProject = join(evidence, "DashboardCaptureSeed.csproj");
const seederDll = join(evidence, "bin/Release/net10.0/DashboardCaptureSeed.dll");
const fixtureRoot = join(repo, "artifacts/dashboard-e2e", "ongoing-capture-" + randomUUID());
const logsRoot = join(repo, "artifacts/ongoing-capture");
const launcherLog = join(fixtureRoot, "editor-launches.log");
const childEnv = { ...process.env, WORKLOG_DASHBOARD_TEST_LAUNCH_LOG: launcherLog };
const testPort = Number(process.env.CAPTURE_PORT ?? 47964);
if (!Number.isInteger(testPort) || testPort < 1 || testPort > 65535 || testPort === 47831 || testPort === 47942)
  throw new Error("CAPTURE_PORT must be a free isolated port other than 47831 and 47942.");
const base = `http://127.0.0.1:${testPort}`;
let child;
let browser;
let stdout;
let stderr;

try {
  await mkdir(output, { recursive: true });
  if ((await readdir(output)).length) throw new Error("OUTPUT_DIR must be empty; choose a new directory to preserve prior screenshots.");
  await mkdir(logsRoot, { recursive: true });
  await writeFile(join(logsRoot, "capture-app-identity.log"), "");
  await assertSelectedApp("before-seeder-build");
  const seederBuild = spawnSync(dotnet, ["build", seederProject, "--configuration", "Release", "-p:NuGetAudit=false"], {
    cwd: repo, encoding: "utf8", windowsHide: true, timeout: 120000,
  });
  if (seederBuild.status !== 0) {
    await writeFile(join(logsRoot, "capture-seeder-build.raw.log"), seederBuild.stdout + seederBuild.stderr);
    throw new Error("Capture fixture seeder build failed; inspect artifacts/ongoing-capture/capture-seeder-build.raw.log.");
  }
  await assertSelectedApp("after-seeder-build");
  const fixture = spawnSync(dotnet, [smoke, "--dashboard-fixture", fixtureRoot], {
    cwd: repo, encoding: "utf8", windowsHide: true, env: childEnv,
  });
  if (fixture.status !== 0) throw new Error("Isolated fixture generation failed; inspect the bounded raw fixture log in artifacts.");
  const info = JSON.parse(await readFile(join(fixtureRoot, "fixture.json"), "utf8"));
  const captureTime = new Date();
  child = spawn(dotnet, [app, "dashboard", "--no-open", "--port", String(testPort), "--data-dir", info.data, "--repository", info.repo], {
    cwd: repo, env: childEnv, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  });
  stdout = createWriteStream(join(logsRoot, "capture-dashboard.stdout.log"), { flags: "w" });
  stderr = createWriteStream(join(logsRoot, "capture-dashboard.stderr.log"), { flags: "w" });
  child.stdout.on("data", (chunk) => stdout.write(chunk.toString().replace(/#connect=[a-f0-9]+/g, "#connect=[redacted]")));
  child.stderr.on("data", (chunk) => stderr.write(chunk.toString().replace(/#connect=[a-f0-9]+/g, "#connect=[redacted]")));
  await waitForServer(child, base);
  browser = await chromium.launch({ channel: process.env.WORKLOG_BROWSER_CHANNEL ?? "msedge", headless: true });

  await seedDaily(info.data, captureTime);
  for (const width of [1440, 600]) {
    for (const theme of ["dark", "light"]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.clock.setFixedTime(captureTime);
      await authorize(page, info, base, "/ongoing");
      await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
      await selectAllRepositories(page);
      await waitForLive(page);
      await setTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      await waitForOngoing(page);

      await resetOngoing(page, theme);
      await captureElement(page, "board-default", ".board-section", theme, width, (state) => {
        if (!state.kinds.includes("change") || !state.kinds.includes("ticket") || !state.kinds.includes("adhoc"))
          throw new Error("Default board does not contain all three card kinds.");
        if (state.repositoryColors < 2) throw new Error("Default board does not show multiple repository colors.");
      });

      for (const scope of ["active", "archived", "all"]) {
        await resetOngoing(page, theme);
        const review = page.locator(".review-inbox");
        const button = review.getByRole("button", { name: scope[0].toUpperCase() + scope.slice(1), exact: true });
        await button.click();
        await page.waitForFunction((value) => {
          const selected = [...document.querySelectorAll(".review-inbox .scope-switch button")]
            .find((element) => element.textContent?.trim().toLowerCase() === value);
          return selected?.getAttribute("aria-pressed") === "true";
        }, scope, { timeout: 10000 });
        await captureElement(page, `inbox-${scope}`, ".review-inbox", theme, width, (state) => {
          if (!state.hasInboxHeading) throw new Error(`Review inbox heading missing for ${scope}.`);
          if (scope === "active" && !state.scopeLabel.includes("active")) throw new Error("Active inbox scope is not shown.");
          if (scope === "archived" && !state.scopeLabel.includes("archived")) throw new Error("Archived inbox scope is not shown.");
          if (scope === "all" && !state.scopeLabel.includes("all")) throw new Error("All inbox scope is not shown.");
        });
      }

      await resetOngoing(page, theme);
      await page.getByRole("searchbox", { name: "Filter board cards" }).fill("BRD-71");
      await page.waitForFunction(() => {
        const active = document.querySelector(".board-filter-active")?.textContent ?? "";
        const cards = [...document.querySelectorAll(".board-card")].filter((card) => getComputedStyle(card).display !== "none");
        return active.includes("BRD-71") && cards.length > 0 && cards.every((card) => card.textContent?.includes("BRD-71"));
      }, null, { timeout: 15000 });
      await captureElement(page, "board-filtered", ".board-section", theme, width, (state) => {
        if (!state.filterLabel.includes("BRD-71") || state.visibleCards < 1) throw new Error("Filtered board did not settle on BRD-71.");
      });

      await resetOngoing(page, theme);
      const adhoc = page.locator('.board-card[data-kind="adhoc"]').first();
      await adhoc.waitFor({ state: "visible", timeout: 15000 });
      await adhoc.locator(".adhoc-title").click();
      await adhoc.locator(".adhoc-details").waitFor({ state: "visible", timeout: 10000 });
      await captureElement(page, "board-expanded-adhoc", '.board-card[data-kind="adhoc"]', theme, width, (state) => {
        if (!state.expandedAdhoc) throw new Error("Ad-hoc details were not expanded.");
      });

      await resetOngoing(page, theme);
      await page.getByRole("searchbox", { name: "Filter board cards" }).fill("capture-empty-filter-9182");
      await page.waitForFunction(() => document.querySelectorAll(".board-card").length === 0
        && [...document.querySelectorAll(".board-column-empty")].length === 3
        && [...document.querySelectorAll(".board-column-empty")].every((element) => element.textContent?.includes("No matching cards")), null, { timeout: 15000 });
      await captureElement(page, "board-empty-filter", ".board-section", theme, width, (state) => {
        if (state.visibleCards !== 0 || state.emptyColumns !== 3) throw new Error("Filtered empty board did not settle.");
      });

      await resetOngoing(page, theme);
      await page.locator(".sidebar nav button").nth(1).click();
      await page.getByRole("heading", { name: "Today", exact: true }).waitFor({ state: "visible", timeout: 20000 });
      await page.getByRole("heading", { name: "Blockers", exact: true }).waitFor({ state: "visible", timeout: 20000 });
      await page.locator("[data-testid='daily-today-line']").filter({ hasText: "BRD-71" }).waitFor({ state: "visible", timeout: 20000 });
      await page.getByTestId("daily-blocker").getByText("Need a final review of the board states.", { exact: true }).waitFor({ state: "visible", timeout: 20000 });
      await captureElement(page, "daily-today-blockers", "daily-view", theme, width, (state) => {
        if (!state.hasToday || !state.hasBlockers || !state.hasSeededDigest || !state.hasSeededTicket)
          throw new Error("Daily Today/blockers capture is missing its seeded BRD-71 digest.");
      });
      await page.close();
      console.log(`captured theme=${theme} width=${width} states=board-default,inbox-active,inbox-archived,inbox-all,board-filtered,board-expanded-adhoc,board-empty-filter,daily-today-blockers`);
    }
  }

  await seedTruncation(info.data, captureTime);
  for (const width of [1440, 600]) {
    for (const theme of ["dark", "light"]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.clock.setFixedTime(captureTime);
      await authorize(page, info, base, "/ongoing");
      await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
      await selectAllRepositories(page);
      await waitForLive(page);
      await setTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      await waitForOngoing(page);
      await page.getByRole("searchbox", { name: "Filter board cards" }).fill("capture-empty-filter-9182");
      await page.locator("[data-testid='board-truncated']").waitFor({ state: "visible", timeout: 20000 });
      await page.waitForFunction(() => document.querySelectorAll(".board-card").length === 0
        && document.querySelector("[data-testid='board-truncated']")?.textContent?.includes("More unlinked work"), null, { timeout: 20000 });
      await captureElement(page, "board-truncated-filtered", ".board-section", theme, width, (state) => {
        if (!state.hasTruncatedNotice || state.visibleCards !== 0) throw new Error("Truncated empty-board state was not captured.");
      });
      await page.close();
      console.log(`captured theme=${theme} width=${width} state=board-truncated-filtered`);
    }
  }
  await assertSelectedApp("after-capture");
} catch (error) {
  await writeFile(join(logsRoot, "capture-harness.failure.raw.log"), error instanceof Error ? error.stack ?? error.message : String(error)).catch(() => {});
  throw error;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (child && child.exitCode === null) {
    child.kill();
    await Promise.race([
      new Promise((done) => child.once("exit", done)),
      new Promise((done) => setTimeout(done, 10000)),
    ]);
  }
  stdout?.end();
  stderr?.end();
  if (!child || child.exitCode !== null) await rm(fixtureRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
}

async function seedDaily(data, instant) {
  runSmokeSeed(["--dashboard-log", fixtureRoot, "example/board-demo", "in_progress", "-", "BRD-71", instant.toISOString(), "Prepared the daily acceptance notes."], "daily-entry");
  runSmokeSeed(["--dashboard-digest-structured", fixtureRoot, "example/board-demo", "BRD-71", "Prepared the daily acceptance notes.", "", "Need a final review of the board states."], "daily-digest");
}

async function seedTruncation(data, instant) {
  const result = spawnSync(dotnet, [seederDll, data, instant.toISOString()], {
    cwd: repo, encoding: "utf8", windowsHide: true, timeout: 120000,
  });
  await writeFile(join(logsRoot, "capture-seed-truncate.raw.log"), `status=${result.status}; error=${result.error?.code ?? "none"}; stdout=${result.stdout.trim()}; stderr=${result.stderr.trim()}`);
  if (result.status !== 0 || !result.stdout.includes("201-unlinked-fixture-entries-seeded")) {
    throw new Error("Truncation capture fixture seed failed; inspect artifacts/ongoing-capture/capture-seed-truncate.raw.log.");
  }
}

function runSmokeSeed(args, label) {
  const result = spawnSync(dotnet, [smoke, ...args], {
    cwd: repo, encoding: "utf8", windowsHide: true, timeout: 120000,
  });
  if (result.status !== 0) {
    writeFile(join(logsRoot, `capture-seed-${label}.raw.log`), result.stdout + result.stderr).catch(() => {});
    throw new Error(`Daily fixture seed failed (${label}); inspect its ignored raw log in artifacts/ongoing-capture.`);
  }
}

async function assertSelectedApp(phase) {
  const actual = createHash("sha256").update(await readFile(app)).digest("hex").toUpperCase();
  await appendFile(join(logsRoot, "capture-app-identity.log"), `${phase} ${actual}\n`);
  if (actual !== expectedAppHash) throw new Error(`Selected prebuilt dashboard identity changed at ${phase}.`);
}

async function captureElement(page, state, selector, theme, width, assertState) {
  const element = page.locator(selector);
  await element.waitFor({ state: "visible", timeout: 20000 });
  for (let attempt = 0; attempt < 2; attempt++) {
    const before = await captureSnapshot(page, selector);
    assertState(before);
    await page.waitForFunction(({ selector, bounds }) => {
      const node = document.querySelector(selector);
      if (!node) return false;
      const rect = node.getBoundingClientRect();
      const current = JSON.stringify([document.documentElement.scrollHeight, rect.x, rect.y, rect.width, rect.height]);
      const previous = window.__ongoingCaptureBounds;
      window.__ongoingCaptureBounds = previous?.value === current ? { value: current, stable: previous.stable + 1 } : { value: current, stable: 0 };
      return current === bounds && window.__ongoingCaptureBounds.stable >= 3;
    }, { selector, bounds: before.bounds }, { timeout: 20000 });
    const path = join(output, `ongoing-${state}-${theme}-${width}.png`);
    const rect = await element.boundingBox();
    if (!rect) throw new Error(`Capture target has no visible bounds: ${state}.`);
    if (state === "board-default" && rect.height > 900) {
      const originalStyle = await element.getAttribute("style");
      try {
        await element.evaluate((node) => { node.style.height = "900px"; node.style.maxHeight = "900px"; node.style.overflow = "hidden"; });
        await element.screenshot({ path, animations: "disabled" });
      } finally {
        await element.evaluate((node, style) => style === null ? node.removeAttribute("style") : node.setAttribute("style", style), originalStyle);
      }
    } else {
      await element.screenshot({ path, animations: "disabled" });
    }
    const after = await captureSnapshot(page, selector);
    assertState(after);
    if (before.bounds === after.bounds) return;
  }
  throw new Error(`Capture state kept changing during screenshot: ${state}/${theme}/${width}.`);
}

async function captureSnapshot(page, selector) {
  return page.evaluate((target) => {
    const host = document.querySelector(target);
    const rect = host?.getBoundingClientRect();
    const cards = [...document.querySelectorAll(".board-card")].filter((node) => getComputedStyle(node).display !== "none");
    const inbox = document.querySelector(".review-inbox");
    const daily = document.querySelector("daily-view");
    return {
      bounds: JSON.stringify([document.documentElement.scrollHeight, rect?.x, rect?.y, rect?.width, rect?.height]),
      kinds: [...new Set(cards.map((node) => node.getAttribute("data-kind")))],
      visibleCards: cards.length,
      repositoryColors: new Set([...document.querySelectorAll(".board-card[data-repository-color]")].map((node) => node.getAttribute("data-repository-color"))).size,
      hasInboxHeading: !!inbox?.querySelector("h2#review-inbox-title"),
      scopeLabel: (inbox?.querySelector(".inbox-controls")?.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase(),
      filterLabel: document.querySelector(".board-filter-active")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      emptyColumns: document.querySelectorAll(".board-column-empty").length,
      expandedAdhoc: !!document.querySelector('.board-card[data-kind="adhoc"] .adhoc-details'),
      hasTruncatedNotice: !!document.querySelector("[data-testid='board-truncated']"),
      hasToday: !!daily?.querySelector("[data-testid='daily-today']"),
      hasBlockers: !!daily?.querySelector("[data-testid='daily-blockers']"),
      hasSeededDigest: [...(daily?.querySelectorAll("*") ?? [])].some((node) => node.textContent?.trim() === "Need a final review of the board states."),
      hasSeededTicket: (daily?.textContent ?? "").includes("BRD-71"),
    };
  }, selector);
}

async function freePort() {
  const socket = createServer();
  await new Promise((done, fail) => socket.once("error", fail).listen(0, "127.0.0.1", done));
  const address = socket.address();
  if (!address || typeof address === "string") throw new Error("Could not select a free isolated port.");
  await new Promise((done, fail) => socket.close((error) => error ? fail(error) : done()));
  return address.port;
}

async function waitForServer(process, url) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (process.exitCode !== null) throw new Error("Isolated dashboard exited during startup.");
    try { if ((await fetch(url + "/health")).ok) return; } catch { /* startup pending */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error("Isolated dashboard did not become ready within 15 seconds.");
}

async function authorize(page, fixture, url, route) {
  const health = await (await fetch(url + "/health")).json();
  const secret = await readFile(join(fixture.data, "dashboard.secret"));
  const response = await fetch(url + "/api/launch", {
    method: "POST",
    headers: { "X-WorkLog-Launch": createHmac("sha256", secret).update("launch:" + health.instance).digest("hex") },
  });
  if (!response.ok) throw new Error("Isolated browser authorization failed.");
  const { token } = await response.json();
  await page.goto(url + route + "#connect=" + token);
}

async function setTheme(page, wanted) {
  const current = await page.locator("html").getAttribute("data-theme");
  if (current !== wanted) {
    const response = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/state" && r.request().method() === "PUT", { timeout: 10000 });
    await page.getByRole("button", { name: current === "dark" ? "Switch to light theme" : "Switch to dark theme", exact: true }).click();
    await response;
  }
  await page.waitForFunction((value) => document.documentElement.dataset.theme === value, wanted, { timeout: 5000 });
}

async function selectAllRepositories(page) {
  const button = page.locator(".sidebar .repo-link").first();
  await button.waitFor({ state: "attached", timeout: 20000 });
  if (!(await button.evaluate((node) => node.classList.contains("chosen")))) {
    await button.click();
    await page.waitForFunction(() => [...document.querySelectorAll(".repo-link")].some((node) => node.textContent?.trim().startsWith("All repositories") && node.classList.contains("chosen")), null, { timeout: 10000 });
  }
}

async function waitForLive(page) {
  await page.getByRole("img", { name: /Local journal: Live/ }).waitFor({ state: "visible", timeout: 30000 });
}

async function waitForOngoing(page) {
  await page.locator(".board-section").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => {
    const total = document.querySelector(".board-filter-active")?.textContent ?? "";
    const counts = [...document.querySelectorAll("[data-testid^='board-count-']")];
    const inbox = document.querySelector(".review-inbox");
    return counts.length === 3 && !!inbox && document.querySelector(".live-indicator")?.getAttribute("data-state") === "live" && total.length >= 0;
  }, null, { timeout: 20000 });
}

async function resetOngoing(page, theme) {
  await page.goto(new URL("/ongoing", page.url()).toString());
  await waitForLive(page);
  await waitForOngoing(page);
  await selectAllRepositories(page);
  const filter = page.getByRole("searchbox", { name: "Filter board cards" });
  if (await filter.inputValue()) await filter.fill("");
  const active = page.locator(".review-inbox .scope-switch button").filter({ hasText: /^Active$/ });
  if (await active.getAttribute("aria-pressed") !== "true") await active.click();
  if (await page.locator("html").getAttribute("data-theme") !== theme) await setTheme(page, theme);
  await page.waitForFunction((expected) => document.documentElement.dataset.theme === expected, theme, { timeout: 10000 });
  await page.locator("[data-testid='board-truncated']").waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
  await waitForBoardStable(page);
}

async function waitForBoardStable(page) {
  await page.waitForFunction(() => {
    const nodes = [...document.querySelectorAll(".board-card")];
    const state = JSON.stringify([document.documentElement.scrollHeight, nodes.length, ...nodes.map((node) => node.getAttribute("data-card-key"))]);
    const previous = window.__ongoingBoardReady;
    window.__ongoingBoardReady = previous?.value === state ? { value: state, stable: previous.stable + 1 } : { value: state, stable: 0 };
    return window.__ongoingBoardReady.stable >= 2;
  }, null, { timeout: 15000 });
}
