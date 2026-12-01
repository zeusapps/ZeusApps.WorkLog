// Repeatable synthetic captures for baseline and final reader/chooser/detail visuals.
// Invoke from the repository root with a positional capture ID or CAPTURE_ID set.
// An optional positional subject/hash pair overrides CAPTURE_SUBJECT and CAPTURE_EXPECTED_SHA256.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { setDefaultResultOrder } from "node:dns";
import { lookup } from "node:dns/promises";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { realpath } from "node:fs/promises";
import { prepareCaptureOutputs } from "./capture-reader-paths.mjs";

const repo = await realpath(resolve(process.cwd()));
setDefaultResultOrder("ipv4first");
const changeRoot = join(repo, "openspec/changes/extract-dashboard-reader");
if (process.argv.length > 5) {
  console.error("Usage: capture-reader.mjs <capture-id> [subject [expected-sha256]].");
  process.exit(2);
}
const captureId = process.argv[2] ?? process.env.CAPTURE_ID ?? "";
if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(captureId)) {
  console.error("CAPTURE_ID is required and must be a short lowercase identifier.");
  process.exit(2);
}

const defaultSubject = "artifacts/reader-baseline/app/worklog.dll";
const defaultHash = "AE5883178311CC8C80786F81EBA6A2275A57D7EBB7FEA59523E8A1D9988C8EE4";
const subjectArgument = process.argv[3];
const hashArgument = process.argv[4];
if (subjectArgument !== undefined && hashArgument === undefined && process.env.CAPTURE_EXPECTED_SHA256 === undefined) {
  console.error("A positional subject requires an expected SHA-256 argument or CAPTURE_EXPECTED_SHA256.");
  process.exit(2);
}
const subject = subjectArgument ?? process.env.CAPTURE_SUBJECT ?? defaultSubject;
const expectedHash = (hashArgument ?? process.env.CAPTURE_EXPECTED_SHA256 ?? defaultHash).toUpperCase();
if (isAbsolute(subject)) {
  console.error("CAPTURE_SUBJECT must be repository-relative.");
  process.exit(2);
}
if (!/^[A-F0-9]{64}$/.test(expectedHash)) {
  console.error("CAPTURE_EXPECTED_SHA256 must be a SHA-256 digest.");
  process.exit(2);
}
const app = resolve(repo, subject);
const appRelative = relative(repo, app);
if (!appRelative || appRelative === ".." || appRelative.startsWith(`..${sep}`) || isAbsolute(appRelative)) {
  console.error("CAPTURE_SUBJECT must resolve inside the repository.");
  process.exit(2);
}
const appLabel = appRelative.split(sep).join("/");

const screenshotRoot = join(changeRoot, "screenshots", captureId);
const evidenceRoot = join(changeRoot, "evidence", captureId);
const smoke = join(repo, "tools/WorkLog.Smoke/bin/Release/net10.0/WorkLog.Smoke.dll");
const require = createRequire(join(repo, "dashboard/package.json"));
const { chromium } = require("@playwright/test");
const port = 47963;
const loopback = await lookup("localhost", { family: 4 });
const base = `http://${loopback.address}:${port}`;
const dimensions = [1440, 1100, 850, 600, 390];
const themes = ["dark", "light"];
const states = [
  "rendered", "source", "active", "archived", "source-reference", "navigation", "chooser",
  "reviews", "changed-removed", "incomplete-comparison", "copy-fallback", "detail-paging",
];
const manifest = {
  format: 1,
  captureId,
  subject: appLabel,
  expectedSha256: expectedHash,
  evidenceSource: "immutable application executable with synthetic fixture data",
  viewportHeight: 960,
  states: [],
};
let browser;
let child;
let hardDeadline;
let deadlineAt;
let phase = "preflight";
let outputsPrepared = false;
let serverStdout = "";
let serverStderr = "";

try {
  await prepareEmptyOutputs();
  outputsPrepared = true;
  const resolvedApp = await realpath(app);
  const resolvedAppRelative = relative(repo, resolvedApp);
  if (!resolvedAppRelative || resolvedAppRelative === ".." || resolvedAppRelative.startsWith(`..${sep}`) || isAbsolute(resolvedAppRelative))
    throw new Error("CAPTURE_SUBJECT resolves outside the repository.");
  const actualHash = await fileHash(resolvedApp);
  if (actualHash !== expectedHash) throw new Error("CAPTURE_SUBJECT hash did not match CAPTURE_EXPECTED_SHA256.");
  deadlineAt = Date.now() + 12 * 60_000;
  hardDeadline = setTimeout(() => {
    child?.kill();
    void browser?.close();
  }, 12 * 60_000);
  browser = await chromium.launch({ channel: process.env.WORKLOG_BROWSER_CHANNEL ?? "msedge", headless: true, timeout: 20_000 });

  for (const theme of themes) {
    for (const width of dimensions) await capturePair(theme, width);
  }

  manifest.states.sort((a, b) => a.state.localeCompare(b.state) || a.theme.localeCompare(b.theme) || a.width - b.width);
  const missing = [];
  for (const state of states) for (const theme of themes) for (const width of dimensions) {
    if (!manifest.states.some((entry) => entry.state === state && entry.theme === theme && entry.width === width)) missing.push(`${state}/${theme}/${width}`);
  }
  if (missing.length) throw new Error("Capture matrix incomplete; missing " + missing.length + " state/theme/width entries.");
  await writeFile(join(evidenceRoot, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Captured ${manifest.states.length} screenshots for ${captureId}.`);
} catch (error) {
  const errorMessage = error instanceof Error ? error.message : "Unknown capture error.";
  const details = [errorMessage, serverStdout, serverStderr].map(scrub).filter(Boolean).join("\n");
  if (outputsPrepared) await writeFile(join(evidenceRoot, "capture-failure.txt"), `Capture failed during ${phase}.\n${details}\n`);
  console.error(`Capture failed during ${phase}; see evidence/${captureId}/capture-failure.txt.`);
  process.exitCode = 1;
} finally {
  if (hardDeadline) clearTimeout(hardDeadline);
  if (browser) await Promise.race([browser.close().catch(() => {}), new Promise((done) => setTimeout(done, 5000))]);
  await stopServer();
}

async function prepareEmptyOutputs() {
  await prepareCaptureOutputs(repo, changeRoot, captureId);
}

async function capturePair(theme, width) {
  phase = `fixture-${theme}-${width}`;
  const fixtureRoot = join(repo, "artifacts/reader-baseline", `${captureId}-${theme}-${width}-${randomUUID()}`);
  const seeded = spawnSync("dotnet", [smoke, "--dashboard-fixture", fixtureRoot], {
    cwd: repo, encoding: "utf8", windowsHide: true, timeout: Math.min(120_000, remainingMs()),
  });
  if (seeded.status !== 0) throw new Error("Synthetic fixture generation failed (exit " + seeded.status + ").");
  const info = JSON.parse(await readFile(join(fixtureRoot, "fixture.json"), "utf8"));
  await seedReaderCases(info);
  serverStdout = "";
  serverStderr = "";
  child = spawn("dotnet", [app, "dashboard", "--no-open", "--port", String(port), "--data-dir", info.data, "--repository", info.repo], {
    cwd: repo,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, WORKLOG_DASHBOARD_TEST_LAUNCH_LOG: join(fixtureRoot, "editor-launches.log") },
  });
  child.stdout.on("data", (chunk) => { serverStdout += scrub(chunk.toString()); });
  child.stderr.on("data", (chunk) => { serverStderr += scrub(chunk.toString()); });
  let page;
  try {
    await waitForServer(child);
    page = await browser.newPage({ viewport: { width, height: manifest.viewportHeight } });
    page.setDefaultTimeout(12_000);
    await page.clock.setFixedTime(new Date("2026-11-30T12:00:00Z"));
    await authorize(page, info);
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
    await selectTheme(page, theme);
    await page.setViewportSize({ width, height: manifest.viewportHeight });

    phase = `states-${theme}-${width}`;
    await openCase(page, "reader-baseline", "design.md");
    const identity = await assertOriginalReader(page);
    await capture(page, "rendered", theme, width, ".reader", identity);
    await page.getByRole("button", { name: "Source", exact: true }).click();
    const sourceText = page.locator(".source-text");
    await sourceText.waitFor({ state: "visible" });
    assert((await sourceText.textContent())?.includes("Original passage retained for comparison."), "Source view did not contain the original document text.");
    await capture(page, "source", theme, width, ".reader", identity);
    await page.getByRole("button", { name: "Read", exact: true }).click();
    await page.locator(".markdown").waitFor({ state: "visible" });
    const activeBadge = page.locator(".reader-provenance .badge");
    await activeBadge.waitFor({ state: "visible" });
    assert((await activeBadge.textContent())?.trim() === "Active", "Active reader provenance was not shown.");
    await capture(page, "active", theme, width, ".reader", identity);

    await page.getByRole("button", { name: "Close document reader" }).click();
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Ongoing work" }).click();
    const sourceCard = page.locator(".change-card").filter({ has: page.getByRole("button", { name: "Activity timeline", exact: true }) }).first();
    await sourceCard.getByRole("button", { name: /^Design/ }).first().click();
    const chooser = page.getByRole("region", { name: "Choose document source" });
    await chooser.waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelectorAll(".copy-choice .work-list-item").length > 1, null, { timeout: 12_000 });
    const copyRows = chooser.locator(".work-list-item");
    const primaryCopyIndices = await copyRows.evaluateAll((rows, expectedPath) => {
      const normalize = (value) => value.replace(/[\\/]+/g, "\\").replace(/\\+$/, "").toLowerCase();
      return rows.flatMap((row, index) => normalize(row.querySelector("span")?.textContent?.trim() ?? "") === normalize(expectedPath) ? [index] : []);
    }, info.repo);
    assert(primaryCopyIndices.length === 1, "Expected one source copy from the synthetic primary repository.");
    await capture(page, "chooser", theme, width, ".copy-choice", null);
    await copyRows.nth(primaryCopyIndices[0]).click();
    await page.getByRole("dialog", { name: "OpenSpec document reader" }).waitFor();
    await page.waitForURL((url) => Boolean(url.searchParams.get("source")) && url.searchParams.get("doc") === "design.md", { timeout: 12_000 });
    const activityHeading = readerHeading(page, "Activity timeline");
    await activityHeading.waitFor({ state: "visible", timeout: 12_000 });
    assert((await activityHeading.textContent())?.trim() === "Activity timeline", "Source copy reader did not show the expected Activity timeline document.");
    if (width <= 850) {
      await page.getByRole("button", { name: /Documents/ }).click();
      await page.locator(".mobile-document-selector-panel").waitFor({ state: "visible" });
      await capture(page, "navigation", theme, width, ".mobile-document-selector-panel", await currentIdentity(page));
      await page.getByRole("button", { name: /Documents/ }).click();
    } else {
      await page.locator(".document-picker-desktop").waitFor({ state: "visible" });
      await capture(page, "navigation", theme, width, ".document-navigation", await currentIdentity(page));
    }

    await openCase(page, "reader-baseline", "design.md");
    const sourceIdentity = await currentIdentity(page);
    const referenceLink = page.locator(".markdown a").filter({ hasText: "Reference specifications" });
    await referenceLink.waitFor({ state: "visible" });
    await referenceLink.click();
    await page.waitForURL((url) => url.searchParams.get("change") === "@source" && url.searchParams.get("source") === sourceIdentity.source, { timeout: 12_000 });
    await page.getByRole("dialog", { name: "OpenSpec document reader" }).waitFor();
    await page.locator(".source-document-context").waitFor({ state: "visible" });
    const referenceHeading = readerHeading(page, "Synthetic reference guide");
    await referenceHeading.waitFor({ state: "visible", timeout: 12_000 });
    assert((await referenceHeading.textContent())?.trim() === "Synthetic reference guide", "Source-reference document content did not load.");
    await capture(page, "source-reference", theme, width, ".reader", await currentIdentity(page));

    await openCase(page, "reader-baseline", "design.md");
    const reviewNote = page.locator(".review-note").getByText("Synthetic review note.");
    await reviewNote.waitFor({ state: "visible" });
    await capture(page, "reviews", theme, width, ".reader", await currentIdentity(page));

    await openCase(page, "reader-baseline", "design.md");
    await assertOriginalReader(page);
    const editedReader = "# Reader baseline\n\n## Context\n\nA revised passage replaces the original.\n\n## Decision\n\nThe earlier passage was removed after the read.\n\n## Review\n\n";
    await writeFile(join(info.repo, "openspec/changes/reader-baseline/design.md"), editedReader);
    await page.getByRole("button", { name: "Refresh document" }).click();
    const readBanner = page.locator(".read-banner");
    await readBanner.getByText("Changed since last read", { exact: true }).waitFor({ state: "visible" });
    await page.locator(".changed-since-read").getByText("A revised passage replaces the original.").waitFor({ state: "visible" });
    await page.locator(".removed-since-read").filter({ hasText: "A passage removed after the read." }).waitFor({ state: "visible" });
    await capture(page, "changed-removed", theme, width, ".reader", await currentIdentity(page));

    await openCase(page, "reader-large", "design.md");
    assert((await page.locator(".read-banner").count()) === 0, "Large comparison did not begin from an unread baseline.");
    const editedLarge = "# Large comparison updated\n\n" + Array.from({ length: 2200 }, (_, i) => `Current line ${i}.`).join("\n") + "\n";
    await writeFile(join(info.repo, "openspec/changes/reader-large/design.md"), editedLarge);
    await page.getByRole("button", { name: "Refresh document" }).click();
    await page.locator(".read-banner").getByText("Comparison is incomplete", { exact: false }).waitFor({ state: "visible" });
    await page.locator(".changed-since-read").waitFor({ state: "visible" });
    await capture(page, "incomplete-comparison", theme, width, ".reader", await currentIdentity(page));

    await openCase(page, "reader-baseline", "design.md");
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("synthetic clipboard unavailable"); } } });
    });
    await page.getByRole("button", { name: /Copy link/ }).first().click();
    const fallback = page.getByRole("textbox", { name: "Link for manual copying" });
    await fallback.waitFor();
    const copiedLink = await fallback.inputValue();
    assert(!copiedLink.includes("connect="), "Manual copy fallback leaked a connect token.");
    const fallbackHost = new URL(copiedLink).hostname;
    await fallback.evaluate((input, host) => {
      input.value = input.value.replace(host, "<local-host>");
    }, fallbackHost);
    await capture(page, "copy-fallback", theme, width, ".clipboard-fallback", await currentIdentity(page));
    await page.locator(".clipboard-fallback .text-button").click();

    await openArchived(page);
    const provenance = page.locator(".reader-provenance .badge");
    await provenance.waitFor({ state: "visible" });
    assert((await provenance.textContent())?.trim() === "Archived", "Archived reader provenance was not shown.");
    await page.getByText("Synthetic archived passage.", { exact: true }).waitFor({ state: "visible" });
    assert(await page.getByRole("button", { name: "Save comment" }).count() === 0, "Archived reader exposed a write action.");
    await capture(page, "archived", theme, width, ".reader", await currentIdentity(page));

    await openDetail(page);
    const details = page.locator(".activity-detail");
    await details.waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelectorAll(".activity-detail .observation").length === 100, null, { timeout: 12_000 });
    const more = page.getByRole("button", { name: "Load more observations" });
    await more.click();
    await page.waitForFunction(() => document.querySelectorAll(".activity-detail .observation").length === 125, null, { timeout: 12_000 });
    await capture(page, "detail-paging", theme, width, ".activity-detail", null);
    await page.close();
    console.log(`Captured ${theme} ${width}px pair.`);
  } finally {
    if (page) await page.close().catch(() => {});
    await stopServer();
  }
}

async function seedReaderCases(info) {
  const docs = {
    "proposal.md": "# Reader baseline\n\nSynthetic proposal for visual captures.\n",
    "design.md": "# Reader baseline\n\n## Context\n\nOriginal passage retained for comparison.\n\n[Reference specifications](../../specs/reference-guide.md)\n\n## Decision\n\nA passage removed after the read.\n\n## Review\n\n<!-- REVIEW: id=baseline-note\nTarget: preceding passage\nQuote: Original passage retained for comparison.\nComment:\nSynthetic review note.\n-->\n",
    "tasks.md": "# Tasks\n\n- [ ] 1.1 Capture the reader.\n- [ ] 1.2 Keep the source visible.\n",
  };
  await writeChange(info.repo, "reader-baseline", docs);
  await writeChange(info.repo, "reader-large", { "design.md": "# Large comparison\n\n" + Array.from({ length: 2200 }, (_, i) => `Baseline line ${i}.`).join("\n") + "\n" });
  await writeChange(info.repo, "archive/2026-11-29-reader-archived", { "design.md": "# Archived reader\n\nSynthetic archived passage.\n" });
  const reference = join(info.repo, "openspec/specs/reference-guide.md");
  await mkdir(dirname(reference), { recursive: true });
  await writeFile(reference, "# Synthetic reference guide\n\nReference content exists only to exercise the reader source-reference route.\n");
}

async function writeChange(root, name, files) {
  const directory = join(root, "openspec/changes", name);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, ".openspec.yaml"), "schema: spec-driven\ncreated: 2026-11-30\n");
  for (const [file, contents] of Object.entries(files)) {
    const target = join(directory, file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, contents);
  }
}

async function authorize(page, info) {
  const health = await (await fetch(base + "/health")).json();
  const secret = await readFile(join(info.data, "dashboard.secret"));
  const launch = await fetch(base + "/api/launch", {
    method: "POST",
    headers: { "X-WorkLog-Launch": createHmac("sha256", secret).update("launch:" + health.instance).digest("hex") },
  });
  if (!launch.ok) throw new Error("Synthetic dashboard authorization failed.");
  const { token } = await launch.json();
  await page.goto(base + "/ongoing#connect=" + token);
  await page.getByRole("heading", { name: "Ongoing board" }).waitFor();
  const repositoryFilter = page.locator(".filter-wrapper");
  await repositoryFilter.locator(".filter-button").click();
  await repositoryFilter.locator(".filter-menu").getByRole("button", { name: "All repositories", exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll(".change-card").length > 0);
}

async function selectTheme(page, theme) {
  const current = await page.locator("html").getAttribute("data-theme");
  if (current !== theme) await page.getByRole("button", { name: current === "dark" ? "Switch to light theme" : "Switch to dark theme" }).click();
  await page.waitForFunction((value) => document.documentElement.dataset.theme === value, theme);
}

async function openCase(page, name, path) {
  if (await page.getByRole("dialog", { name: "OpenSpec document reader" }).count()) await page.getByRole("button", { name: "Close document reader" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Ongoing work" }).click();
  const card = page.locator(".change-card").filter({ has: page.getByRole("button", { name: new RegExp(name.replaceAll("-", " "), "i") }) }).first();
  await card.waitFor({ state: "visible" });
  await card.getByRole("button", { name: new RegExp(path.replace(".md", ""), "i") }).first().click();
  const chooser = page.getByRole("region", { name: "Choose document source" });
  assert(await chooser.count() === 0, "Synthetic reader case should have one explicit source.");
  await page.waitForURL((url) => url.searchParams.get("change") === name && url.searchParams.get("doc") === path && Boolean(url.searchParams.get("source")), { timeout: 12_000 });
  await page.getByRole("dialog", { name: "OpenSpec document reader" }).waitFor();
  await page.locator(".reader-body").waitFor();
  await page.getByRole("button", { name: "Read", exact: true }).click();
  const expectedHeading = name === "reader-baseline" ? "Reader baseline" : "Large comparison";
  const heading = readerHeading(page, expectedHeading);
  await heading.waitFor({ state: "visible", timeout: 12_000 });
  assert((await heading.textContent())?.trim() === expectedHeading, "Expected synthetic document content did not load.");
}

async function assertOriginalReader(page) {
  const heading = page.locator(".reader .markdown h1");
  await heading.waitFor({ state: "visible" });
  assert((await heading.textContent())?.trim() === "Reader baseline", "Unexpected original document heading.");
  const originalPassage = page.getByText("Original passage retained for comparison.", { exact: true });
  await originalPassage.waitFor({ state: "visible" });
  assert((await originalPassage.textContent())?.trim() === "Original passage retained for comparison.", "Original synthetic passage content was incorrect.");
  assert(await page.locator(".read-banner").count() === 0, "Original document unexpectedly shows a changed-since-read banner.");
  assert(await page.locator(".removed-since-read").count() === 0, "Original document unexpectedly shows a removed passage.");
  return currentIdentity(page);
}

function readerHeading(page, expectedHeading) {
  return page.locator(".reader .markdown").getByRole("heading", { level: 1, name: expectedHeading, exact: true });
}

async function currentIdentity(page) {
  const query = new URL(page.url()).searchParams;
  const identity = { source: query.get("source"), change: query.get("change"), path: query.get("doc") };
  assert(identity.source && identity.change && identity.path, "Reader URL is missing source-qualified document identity.");
  return identity;
}

async function openArchived(page) {
  await page.getByRole("button", { name: "Close document reader" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Archive" }).click();
  const item = page.locator(".archive-entry").filter({ hasText: "reader-archived" }).first();
  await item.waitFor({ state: "visible" });
  await item.getByRole("button", { name: /Design/ }).click();
  await page.waitForURL((url) => url.searchParams.get("doc") === "design.md" && Boolean(url.searchParams.get("source")) && Boolean(url.searchParams.get("change")), { timeout: 12_000 });
  await page.getByRole("dialog", { name: "OpenSpec document reader" }).waitFor();
  const archivedHeading = readerHeading(page, "Archived reader");
  await archivedHeading.waitFor({ state: "visible", timeout: 12_000 });
  assert((await archivedHeading.textContent())?.trim() === "Archived reader", "Archived reader document content did not load.");
}

async function openDetail(page) {
  await page.getByRole("button", { name: "Close document reader" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Work history" }).click();
  await page.getByRole("heading", { name: "Work over time" }).waitFor();
  const row = page.locator(".timeline-row").filter({ hasText: "WL-190" }).first();
  await row.waitFor({ state: "visible" });
  await row.locator(".row-label").click();
  await page.locator(".activity-detail").waitFor({ state: "visible" });
}

async function capture(page, state, theme, width, selector, identity) {
  const element = page.locator(selector).first();
  await element.waitFor({ state: "visible" });
  const redacted = await element.evaluate((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    let replacements = 0;
    while (node) {
      const before = node.nodeValue ?? "";
      const after = before
        .replace(/\b[A-Z]:[\\/][^\s<>"']+/gi, "<local-path>")
        .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<local-host>");
      if (before !== after) {
        node.nodeValue = after;
        replacements++;
      }
      node = walker.nextNode();
    }
    return replacements;
  });
  const filename = `${state}-${theme}-${width}.png`;
  const path = join(screenshotRoot, filename);
  await element.screenshot({ path, animations: "disabled" });
  manifest.states.push({
    state,
    theme,
    width,
    file: filename,
    evidence: "synthetic-fixture-fed application",
    documentIdentity: identity,
    redactions: redacted ? ["local paths or hosts in visible text"] : [],
    sha256: await fileHash(path),
  });
}

async function waitForServer(server) {
  for (let attempt = 0; attempt < 300; attempt++) {
    remainingMs();
    if (server.exitCode !== null || server.signalCode !== null) throw new Error("Owned baseline server exited before ready.");
    try { if ((await fetch(base + "/health")).ok) return; } catch { /* bounded startup retry */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error("Owned baseline server did not become ready in 30 seconds.");
}

function remainingMs() {
  const remaining = deadlineAt - Date.now();
  if (remaining <= 0) throw new Error("Capture exceeded its 12-minute overall deadline.");
  return remaining;
}

async function stopServer() {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const owned = child;
  const exited = new Promise((done) => owned.once("exit", done));
  owned.kill();
  await Promise.race([exited, new Promise((done) => setTimeout(done, 3000))]);
  if (owned.exitCode === null && owned.signalCode === null) {
    owned.kill("SIGKILL");
    await Promise.race([exited, new Promise((done) => setTimeout(done, 2000))]);
  }
  if (owned.exitCode === null && owned.signalCode === null) {
    process.exitCode = 1;
    if (outputsPrepared) await writeFile(join(evidenceRoot, "cleanup-failure.txt"), "The owned baseline server process did not confirm exit after bounded termination.\n");
  }
  child = undefined;
}

async function fileHash(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex").toUpperCase();
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function scrub(value) {
  return value
    .replace(/#connect=[a-f0-9]+/gi, "#connect=[redacted]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<ip-address>")
    .replace(/[A-Z]:[\\/][^\s\r\n]+/gi, "<absolute-path>")
    .replace(/(?:Bearer\s+)[^\s]+/gi, "Bearer [redacted]")
    .replace(/([?&](?:token|connect|session)=)[^&\s]+/gi, "$1[redacted]")
    .replace(/(X-WorkLog-Launch:\s*)\S+/gi, "$1[redacted]")
    .replace(/(\b(?:authorization|cookie|set-cookie|password|token|secret|api[_-]?key)\s*[:=]\s*)[^\s;,&]+/gi, "$1[redacted]");
}
