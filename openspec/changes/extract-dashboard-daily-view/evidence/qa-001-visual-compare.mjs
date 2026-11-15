// QA-001 visual comparison: serves the baseline build (argv[2]/base) and the current build on two isolated fixtures and compares element screenshots. Usage: REPO_ROOT=<repo> node qa-001-visual-compare.mjs <scratch dir>
import { spawn, spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { createHmac } from "node:crypto";
import { join } from "node:path";
const repo = process.env.REPO_ROOT; // repository root, e.g. set by the caller
const S = process.argv[2];
const require = createRequire(repo + "/dashboard/package.json");
const { chromium } = require("@playwright/test");
const smoke = repo + "/tools/WorkLog.Smoke/bin/Release/net10.0/WorkLog.Smoke.dll";
const targets = [
  { name: "base", dll: S + "/base/src/WorkLog/bin/Release/net10.0/worklog.dll", port: 47951 },
  { name: "new", dll: repo + "/src/WorkLog/bin/Release/net10.0/worklog.dll", port: 47952 },
];
const procs = [];
const results = {};
try {
  for (const t of targets) {
    const root = join(S, "fx-" + t.name);
    const fx = spawnSync("dotnet", [smoke, "--dashboard-fixture", root], { encoding: "utf8" });
    if (fx.status !== 0) throw new Error(fx.stdout + fx.stderr);
    t.info = JSON.parse(await readFile(join(root, "fixture.json"), "utf8"));
    const p = spawn("dotnet", [t.dll, "dashboard", "--no-open", "--port", String(t.port), "--data-dir", t.info.data, "--repository", t.info.repo], { stdio: "ignore", env: { ...process.env, WORKLOG_DASHBOARD_TEST_LAUNCH_LOG: join(root, "launch.log") } });
    procs.push(p);
    t.base = "http://127.0.0.1:" + t.port;
    for (let i = 0; i < 60; i++) { try { const r = await fetch(t.base + "/health"); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 1000)); }
  }
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  for (const t of targets) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const health = await (await fetch(t.base + "/health")).json();
    const secret = await readFile(join(t.info.data, "dashboard.secret"));
    const r = await fetch(t.base + "/api/launch", { method: "POST", headers: { "X-WorkLog-Launch": createHmac("sha256", secret).update("launch:" + health.instance).digest("hex") } });
    const { token } = await r.json();
    await page.goto(t.base + "/ongoing#connect=" + token);
    await page.getByRole("heading", { name: "Ongoing board" }).waitFor({ timeout: 45000 });
    await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
    const shots = {};
    const grab = async (key, loc) => { try { shots[key] = (await loc.screenshot({ timeout: 5000 })); } catch (e) { shots[key] = Buffer.from("ERR " + e.message.split("\n")[0]); } };
    const tickets = async (view, scopeSel) => {
      const n = await page.locator(scopeSel + " .ticket-links").count();
      for (let i = 0; i < Math.min(n, 6); i++) await grab(`${view}:tl${i}`, page.locator(scopeSel + " .ticket-links").nth(i).locator("xpath=ancestor::*[not(self::ticket-list)][1]"));
      shots[`${view}:count`] = Buffer.from(String(n));
    };
    await page.waitForTimeout(1500);
    await tickets("ongoing", "main");
    await grab("ongoing:page", page.locator("main").first()); await page.locator("main").first().screenshot({ path: join(S, "out", t.name + "-ongoing-main.png") });
    await page.goto(t.base + "/history"); await page.waitForTimeout(2500);
    await tickets("history", "main");
    await grab("history:page", page.locator("main").first());
    await page.goto(t.base + "/daily"); await page.waitForTimeout(2500);
    await tickets("daily", "main");
    await page.screenshot({ path: join(S, "out", t.name + "-daily-full.png") });
    await grab("daily:panel", page.locator(".daily-panel").first());
    // detail panel: open the first work item that has tickets from History
    await page.goto(t.base + "/history"); await page.waitForTimeout(2500);
    const rows = page.locator(".work-list-item, .insight-row, .row-marker");
    shots["detail:rows"] = Buffer.from(String(await rows.count()));
    for (const sel of [".insight-row", ".work-list-item"]) {
      const l = page.locator(sel).first();
      if (await l.count()) { await l.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1500); if (await page.locator(".activity-detail").count()) break; }
    }
    shots["detail:present"] = Buffer.from(String(await page.locator(".activity-detail").count()));
    if (await page.locator(".activity-detail").count()) { await grab("detail:panel", page.locator(".activity-detail").first()); await page.screenshot({ path: join(S, "out", t.name + "-detail-full.png") }); }
    await page.goto(t.base + "/ongoing"); await page.waitForTimeout(2000);
    await page.screenshot({ path: join(S, "out", t.name + "-ongoing-full.png") });
    const card = page.locator(".board-card").filter({ has: page.locator(".ticket-links") }).first();
    await grab("ongoing:card", card);
    if (await card.count()) await card.screenshot({ path: join(S, "out", t.name + "-ongoing-card.png") });
    // dark and light + phone width of daily
    await page.setViewportSize({ width: 390, height: 900 }); await page.goto(t.base + "/daily"); await page.waitForTimeout(2000);
    await page.screenshot({ path: join(S, "out", t.name + "-daily-phone.png"), fullPage: true });
    results[t.name] = shots;
    await page.close();
  }
  await browser.close();
  for (const k of Object.keys(results.base)) {
    const a = results.base[k], b = results.new[k];
    console.log((b && a.equals(b) ? "SAME " : "DIFF ") + k + (a.length < 40 ? "  [" + a + " | " + b + "]" : "  " + a.length + "/" + (b?.length)));
  }
} finally {
  for (const p of procs) p.kill();
}
