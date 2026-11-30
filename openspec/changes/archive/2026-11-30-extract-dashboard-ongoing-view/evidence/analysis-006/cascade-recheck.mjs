// Independent bounded CSS fixture. Run after copying the frozen build to artifacts/analysis-006/compiled.
// No dashboard, journal or installation is used. The baseline is the accepted checkpoint's global SCSS.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const root = process.cwd();
const require = createRequire(resolve(root, "dashboard/package.json"));
const { chromium } = require("@playwright/test");
const output = resolve(root, "artifacts/analysis-006/compiled");
const files = readdirSync(output);
const globalName = files.find((name) => /^styles-.*\.css$/.test(name));
const appName = files.find((name) => /^main-.*\.js$/.test(name));
const globalCss = readFileSync(resolve(output, globalName), "utf8");
const app = readFileSync(resolve(output, appName), "utf8");
const styles = [...app.matchAll(/styles:\["((?:[^"\\]|\\.)*)"\]/g)].map((match) => JSON.parse('"' + match[1] + '"'));
const ongoing = styles.find((style) => style.includes(".board[_ngcontent-%COMP%]"));
assert.ok(ongoing, "Frozen compiled Ongoing stylesheet must exist");
// Only Ongoing receives the probe scope. Other views' independent scopes must never match it.
const currentCss = globalCss + ongoing.replaceAll("%COMP%", "probe");
const cleanPartial = (path) => readFileSync(resolve(root, path), "utf8").replace(/^\s*\/\/.*$/gm, "");
const tokens = cleanPartial("dashboard/src/styles/_tokens.scss");
const base = cleanPartial("dashboard/src/styles/_base.scss");
// This mixin is unchanged in the target. Reuse its compiled custom-property rules in the baseline fixture.
const paletteRules = globalCss.match(/:root[^{}]*\{[^{}]*--repository-footer-background:[^{}]*\}/g) ?? [];
assert.equal(paletteRules.length, 16, "Both themes must contain every repository palette");
const baselineCss = tokens + base + execFileSync("git", ["show", "44b26d8:dashboard/src/styles.scss"], { encoding: "utf8", timeout: 10_000 })
  .replace(/^@use[^;]+;/gm, "")
  .replace("@include mixins.repository-footer-rules;", paletteRules.join(""))
  .replace(/@include mixins\.max-width\(mixins\.\$bp-(\d+)\)/g, "@media (max-width: $1px)");
const markup = '<section class="stats-grid" data-stats _ngcontent-probe><div class="stat-card" data-stat _ngcontent-probe><span _ngcontent-probe>Work</span><strong _ngcontent-probe>12</strong><small _ngcontent-probe>Recorded</small><span class="stat-glyph" _ngcontent-probe>+</span></div></section>'
  + '<article class="board-card change-card" _ngcontent-probe><details open class="card-move" _ngcontent-probe><summary _ngcontent-probe>Move</summary><div class="card-move-menu" _ngcontent-probe><button data-move _ngcontent-probe>Move up</button></div></details></article>'
  + '<div class="visually-hidden" data-announcer _ngcontent-shell>Connected</div>'
  + '<section class="stats-grid history-stats" data-history _ngcontent-history><div class="stat-card" data-history-stat _ngcontent-history><strong _ngcontent-history>12</strong><small _ngcontent-history>Recorded</small></div></section>'
  + '<button class="change-title" data-archive-title _ngcontent-archive>Archived change</button><div class="card-repository" data-archive-repository _ngcontent-archive>Repository</div><div class="card-documents" data-archive-documents _ngcontent-archive><button _ngcontent-archive>Design</button></div>'
  + '<i class="tiny-dot green" data-history-dot _ngcontent-history></i><span class="status-dot done" data-daily-dot _ngcontent-daily></span>';

let browser;
const deadline = setTimeout(() => { void browser?.close().finally(() => process.exit(124)); }, 60_000);
try {
  browser = await chromium.launch({ channel: process.env.WORKLOG_BROWSER_CHANNEL ?? "msedge", headless: true, timeout: 30_000 });
  const results = { assets: { [globalName]: createHash("sha256").update(globalCss).digest("hex"), [appName]: createHash("sha256").update(app).digest("hex") }, fixtures: {} };
  for (const [name, css] of [["baseline", baselineCss], ["current", currentCss]]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(5_000);
    const result = { widths: {}, interactions: {}, footers: {} };
    await page.setContent('<style>' + css + '</style>' + markup);
    for (const width of [1440, 1100, 850, 600]) {
      await page.setViewportSize({ width, height: 900 });
      result.widths[width] = await page.evaluate(() => {
        const take = (selector, properties) => Object.fromEntries(properties.map((key) => [key, getComputedStyle(document.querySelector(selector))[key]]));
        return {
          stat: take("[data-stat]", ["padding", "minHeight"]), small: take("[data-stat] small", ["fontSize"]), glyph: take(".stat-glyph", ["display"]),
          stats: take("[data-stats]", ["display", "gridTemplateColumns", "gap"]), history: take("[data-history]", ["display", "gridTemplateColumns", "gap"]),
          historyStat: take("[data-history-stat]", ["padding", "minHeight"]), announcer: take("[data-announcer]", ["position", "width", "height", "clipPath"]),
          archiveTitle: take("[data-archive-title]", ["fontSize", "lineHeight"]), archiveRepository: take("[data-archive-repository]", ["fontSize", "lineHeight"]),
          archiveDocuments: take("[data-archive-documents]", ["display", "gap"]), historyDot: take("[data-history-dot]", ["width", "height", "display", "backgroundColor"]),
          dailyDot: take("[data-daily-dot]", ["width", "height", "backgroundColor"]),
        };
      });
    }
    await page.setViewportSize({ width: 1100, height: 900 });
    result.interactions.openSummary = await page.locator("summary").evaluate((e) => ({ color: getComputedStyle(e).color, border: getComputedStyle(e).borderTopColor }));
    await page.locator("[data-move]").focus();
    result.interactions.focusedAction = await page.locator("[data-move]").evaluate((e) => ({ color: getComputedStyle(e).color, background: getComputedStyle(e).backgroundColor }));
    await page.locator("article").hover({ position: { x: 2, y: 2 } });
    await page.waitForTimeout(200);
    result.interactions.hoverCard = await page.locator("article").evaluate((e) => ({ border: getComputedStyle(e).borderTopColor, shadow: getComputedStyle(e).boxShadow }));
    await page.locator("summary").hover();
    result.interactions.hoverSummary = await page.locator("summary").evaluate((e) => ({ color: getComputedStyle(e).color, border: getComputedStyle(e).borderTopColor }));
    await page.locator("[data-move]").hover();
    result.interactions.hoverAction = await page.locator("[data-move]").evaluate((e) => ({ color: getComputedStyle(e).color, background: getComputedStyle(e).backgroundColor }));
    await page.setContent('<style>' + css + '</style>' + ["neutral", "teal", "blue", "sand", "green", "rose", "violet", "aqua", "amber"].map((key) => `<article class="board-card" ${key === "neutral" ? "" : `data-repository-color="${key}"`} _ngcontent-probe><div class="card-footer" data-footer="${key}" _ngcontent-probe>Recorded work</div></article>`).join(""));
    for (const theme of ["dark", "light"]) {
      await page.evaluate((value) => document.documentElement.dataset.theme = value, theme);
      result.footers[theme] = await page.locator("[data-footer]").evaluateAll((elements) => Object.fromEntries(elements.map((e) => {
        const s = getComputedStyle(e);
        const luma = (color) => color.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => v / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        const a = luma(s.color), b = luma(s.backgroundColor);
        return [e.dataset.footer, { color: s.color, background: s.backgroundColor, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }];
      })));
    }
    results.fixtures[name] = result;
    await page.close();
  }
  assert.deepEqual(results.fixtures.current, results.fixtures.baseline, "Every checked computed property must preserve baseline");
  for (const theme of Object.values(results.fixtures.current.footers)) for (const footer of Object.values(theme)) assert.ok(footer.ratio >= 4.5, "All neutral and palette footer ratios must pass 4.5");
  console.log(JSON.stringify({ passed: true, ...results }, null, 2));
} finally {
  clearTimeout(deadline);
  await browser?.close();
}
