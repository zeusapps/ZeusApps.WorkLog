// Main-agent execution only: bounded, isolated actual-Release reader keyboard probe.
// Run from the repository root with WORKLOG_BROWSER_CHANNEL=chrome.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";
import { setDefaultResultOrder } from "node:dns";
import { lookup } from "node:dns/promises";
import { mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";

const repo = resolve(process.cwd());
const out = join(repo, "openspec/changes/extract-dashboard-reader/evidence/qa-019");
const fixtureRoot = join(repo, "artifacts/reader-final-validation", "qa019-interaction-" + randomUUID());
const smoke = join(repo, "tools/WorkLog.Smoke/bin/Release/net10.0/WorkLog.Smoke.dll");
const app = resolve(process.env.WORKLOG_DASHBOARD_EXECUTABLE ?? "src/WorkLog/bin/Release/net10.0/worklog.dll");
const expectedHash = process.env.WORKLOG_DASHBOARD_EXPECTED_SHA256?.toUpperCase();
const runId = process.env.WORKLOG_QA019_PROBE_ID ?? "attempt-001";
if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(runId)) throw new Error("WORKLOG_QA019_PROBE_ID must be a short lowercase identifier.");
const resultPath = join(out, `reader-interaction-results-${runId}.json`);
const { chromium } = createRequire(join(repo, "dashboard/package.json"))("@playwright/test");
const port = 47966;
setDefaultResultOrder("ipv4first");
const loopback = await lookup("localhost", { family: 4 });
const base = `http://${loopback.address}:${port}`;
const deadline = Date.now() + 120_000;
const checks = [];
let browser;
let child;
let timer;

const assert = (condition, name, detail = "") => {
  checks.push({ name, result: condition ? "passed" : "failed", detail });
  if (!condition) throw new Error(name + (detail ? ": " + detail : ""));
};
const expectWithin = async (condition, label) => {
  while (Date.now() < deadline) {
    if (await condition()) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error("Timed out waiting for " + label);
};

try {
  await mkdir(out, { recursive: true });
  const { createHash } = await import("node:crypto");
  const actualHash = createHash("sha256").update(await readFile(app)).digest("hex").toUpperCase();
  assert(Boolean(expectedHash) && actualHash === expectedHash, "Release DLL identity", `actual=${actualHash}`);
  const seeded = spawnSync("dotnet", [smoke, "--dashboard-fixture", fixtureRoot], {
    cwd: repo, encoding: "utf8", windowsHide: true, timeout: 20_000,
  });
  assert(seeded.status === 0, "synthetic fixture creation", `exit=${seeded.status}`);
  const info = JSON.parse(await readFile(join(fixtureRoot, "fixture.json"), "utf8"));
  const changeDir = join(info.repo, "openspec/changes/qa019-reader-probe");
  const fs = await import("node:fs/promises");
  await fs.mkdir(changeDir, { recursive: true });
  await fs.writeFile(join(changeDir, ".openspec.yaml"), "schema: spec-driven\ncreated: 2026-11-30\n");
  await fs.writeFile(join(changeDir, "design.md"), "# QA reader probe\n\nA selectable passage for reader keyboard checks.\n\n## More\n\nA second passage for focus and navigation checks.\n");
  child = spawn("dotnet", [app, "dashboard", "--no-open", "--port", String(port), "--data-dir", info.data, "--repository", info.repo], {
    cwd: repo, windowsHide: true, stdio: "ignore",
  });
  timer = setTimeout(() => { child?.kill(); void browser?.close(); }, Math.max(1, deadline - Date.now()));
  await expectWithin(async () => {
    if (child.exitCode !== null) throw new Error("owned dashboard exited before readiness");
    try { return (await fetch(base + "/health")).ok; } catch { return false; }
  }, "isolated dashboard readiness");
  browser = await chromium.launch({ channel: process.env.WORKLOG_BROWSER_CHANNEL ?? "chrome", headless: true, timeout: 15_000 });
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  page.setDefaultTimeout(8_000);
  const health = await (await fetch(base + "/health")).json();
  const secret = await readFile(join(info.data, "dashboard.secret"));
  const launch = await fetch(base + "/api/launch", {
    method: "POST",
    headers: { "X-WorkLog-Launch": createHmac("sha256", secret).update("launch:" + health.instance).digest("hex") },
  });
  assert(launch.ok, "fixture authorization");
  const { token } = await launch.json();
  await page.goto(base + "/ongoing#connect=" + token);
  await page.getByRole("heading", { name: "Ongoing board" }).waitFor();
  await page.getByRole("button", { name: "All repositories", exact: true }).click();
  const card = page.locator(".change-card").filter({ hasText: "Qa019 reader probe" }).first();
  await card.getByRole("button", { name: /^Design/ }).click();
  await page.getByRole("dialog", { name: "OpenSpec document reader" }).waitFor();
  await page.locator(".markdown p").filter({ hasText: "A selectable passage" }).click();
  const editor = page.getByRole("textbox", { name: "Review comment" });
  await editor.fill("draft survives composing Escape");
  await editor.evaluate((node) => node.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, isComposing: true })));
  assert(await page.getByRole("dialog", { name: "OpenSpec document reader" }).count() === 1 && await editor.inputValue() === "draft survives composing Escape", "IME Escape preserves reader and draft");
  await editor.press("[");
  assert(await editor.inputValue() === "draft survives composing Escape[", "bracket typing remains in editor");
  await editor.press("Escape");
  assert(await editor.inputValue() === "draft survives composing Escape[" && await page.getByRole("dialog", { name: "OpenSpec document reader" }).count() === 1, "normal Escape retains draft and reader");

  const modal = page.locator(".reader");
  const focusableSelector = 'button:not([disabled]),a[href],input:not([disabled]),textarea,select,[tabindex="0"]';
  const visibleIndexes = await modal.locator(focusableSelector).evaluateAll((nodes) => nodes.flatMap((node, index) => node.getClientRects().length ? [index] : []));
  assert(visibleIndexes.length > 1, "visible reader focusables identified");
  const first = modal.locator(focusableSelector).nth(visibleIndexes[0]);
  const last = modal.locator(focusableSelector).nth(visibleIndexes.at(-1));
  await first.focus();
  await page.keyboard.press("Shift+Tab");
  assert(await last.evaluate((node) => node === document.activeElement), "reader Shift+Tab wraps to last focusable");
  await last.focus();
  await page.keyboard.press("Tab");
  assert(await first.evaluate((node) => node === document.activeElement), "reader Tab wraps to first focusable");

  await editor.fill("qa019 deletion-cancel probe");
  await page.getByRole("button", { name: /^Save comment/ }).click();
  const note = page.locator(".review-note").filter({ hasText: "qa019 deletion-cancel probe" });
  await note.waitFor({ state: "visible" });
  await note.getByRole("button", { name: "Delete review comment", exact: true }).click();
  const confirmation = page.getByRole("alertdialog", { name: "Delete review comment?" });
  await confirmation.waitFor({ state: "visible" });
  await confirmation.getByRole("button", { name: "Keep comment", exact: true }).focus();
  await page.keyboard.press("Escape");
  let confirmationDetached = true;
  try { await confirmation.waitFor({ state: "detached", timeout: 3_000 }); }
  catch { confirmationDetached = false; }
  if (confirmationDetached) await note.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {});
  const noteRemains = await note.count() === 1;
  const focusAfterEscape = await page.evaluate(() => {
    const active = document.activeElement;
    return active instanceof HTMLElement ? `${active.tagName.toLowerCase()}${active.className ? "." + String(active.className).split(/\s+/).join(".") : ""}` : "none";
  });
  assert(confirmationDetached && noteRemains, "Escape cancels delete confirmation without deleting review", `confirmationDetached=${confirmationDetached}; reviewRemains=${noteRemains}; focus=${focusAfterEscape}`);
  if (!confirmationDetached || !noteRemains) {
    const target = await confirmation.count() ? confirmation : note;
    if (await target.count()) await target.screenshot({ path: join(out, `reader-interaction-failure-${runId}.png`) }).catch(() => {});
  }
  await page.locator(".markdown p").filter({ hasText: "A selectable passage" }).click();
  await editor.waitFor({ state: "visible" });
  const cascade = [];
  for (const theme of ["dark", "light"]) {
    const activeTheme = await page.locator("html").getAttribute("data-theme");
    if (activeTheme !== theme) await page.evaluate((current) => document.querySelector(`[aria-label="Switch to ${current === "dark" ? "light" : "dark"} theme"]`)?.click(), activeTheme);
    for (const width of [1440, 1100, 850, 600, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.locator('.reader .reader-actions .secondary-button').first().hover({ force: true });
      const style = await page.evaluate(() => {
        const get = (selector) => {
          const element = document.querySelector(selector);
          if (!element) return { present: false };
          const value = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return { present: true, color: value.color, background: value.backgroundColor, border: value.borderColor, outline: value.outline, opacity: value.opacity, position: value.position, rect: [Math.round(rect.width), Math.round(rect.height)] };
        };
        const passage = document.querySelector(".markdown p");
        passage?.classList.add("changed-since-read");
        document.querySelector('.reader button[aria-label="Refresh document"]')?.focus();
        const result = {
          reader: get(".reader"), markdown: get(".markdown"), reviewNote: get(".review-note"), reviewEntry: get(".review-entry"),
          focusedRefresh: get('.reader button[aria-label="Refresh document"]'), hoveredAction: get('.reader .reader-actions .secondary-button'),
          disabledSave: get('.review-composer button.primary-button:disabled'), changedPassage: get(".markdown p.changed-since-read"),
          ticketList: get("ticket-list"), selectorMatches: [],
        };
        for (const sheet of Array.from(document.styleSheets)) {
          let rules; try { rules = sheet.cssRules; } catch { continue; }
          for (const rule of Array.from(rules)) if (rule.selectorText && /reader|markdown|review-note|review-entry|ticket-list|changed-since-read|activity-detail/.test(rule.selectorText)) result.selectorMatches.push(rule.selectorText);
        }
        passage?.classList.remove("changed-since-read");
        return result;
      });
      cascade.push({ theme, width, ...style });
    }
  }
  assert(cascade.length === 10 && cascade.every((x) => x.reader.present && x.markdown.present && x.ticketList.present && x.focusedRefresh.present && x.hoveredAction.present && x.disabledSave.present && x.changedPassage.present), "computed reader/shared cascade states recorded", "10 theme/width combinations include reader, generated Markdown, ticket-list, focus, hover, disabled control, and synthetic changed-passage class");

  await page.setViewportSize({ width: 1100, height: 900 });
  const ongoingTickets = page.locator('.board-card[data-kind="ticket"] button.change-title');
  const ticketCount = await ongoingTickets.count();
  let detailVisible = false;
  if (ticketCount) {
    await ongoingTickets.first().evaluate((button) => button.click());
    try { await page.locator(".activity-detail").waitFor({ state: "visible", timeout: 3_000 }); detailVisible = true; }
    catch { detailVisible = false; }
  }
  const overlapping = await page.locator(".reader").isVisible().catch(() => false) && detailVisible;
  checks.push({ name: "reader and detail overlays coexist for priority probe", result: overlapping ? "passed" : "not performed", detail: `ongoingTicketActions=${ticketCount}; detailVisible=${detailVisible}; readerVisible=${await page.locator(".reader").isVisible().catch(() => false)}` });
  if (overlapping) {
    await page.keyboard.press("Escape");
    let detailDetached = true;
    try { await page.locator(".activity-detail").waitFor({ state: "detached", timeout: 3_000 }); }
    catch { detailDetached = false; }
    assert(detailDetached && await page.locator(".reader").isVisible(), "Escape closes detail before reader");
  }

  const evidence = {
    browserChannel: process.env.WORKLOG_BROWSER_CHANNEL ?? "chrome",
    browserVersion: browser.version(),
    appSha256: actualHash,
    port,
    checks,
    computedCascade: cascade,
    note: "Synthetic fixture and dashboard only; no user data or personal paths recorded.",
  };
  await writeFile(resultPath, JSON.stringify(evidence, null, 2) + "\n");
  console.log(JSON.stringify({ browserVersion: evidence.browserVersion, checks }, null, 2));
} catch (error) {
  const summary = error instanceof Error ? error.message : "probe failed";
  await writeFile(resultPath, JSON.stringify({ checks, failure: summary }, null, 2) + "\n");
  console.error(summary);
  process.exitCode = 1;
} finally {
  if (timer) clearTimeout(timer);
  if (browser) await browser.close().catch(() => {});
  if (child && child.exitCode === null) {
    child.kill();
    await Promise.race([new Promise((done) => child.once("exit", done)), new Promise((done) => setTimeout(done, 5_000))]);
  }
  try {
    const resolvedArtifacts = await realpath(join(repo, "artifacts/reader-final-validation"));
    const resolvedFixture = await realpath(fixtureRoot);
    const relativeFixture = relative(resolvedArtifacts, resolvedFixture);
    if (!relativeFixture || relativeFixture === ".." || relativeFixture.startsWith(`..${sep}`) || relativeFixture.includes(`..${sep}`)
      || basename(resolvedFixture) !== basename(fixtureRoot) || !/^qa019-interaction-[0-9a-f-]{36}$/i.test(basename(resolvedFixture))) {
      throw new Error("refusing recursive cleanup outside the exact owned QA-019 fixture directory");
    }
    await rm(resolvedFixture, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (error) {
    if (error?.code !== "ENOENT") console.error("Fixture cleanup requires inspection; no unverified path was removed.");
  }
}
