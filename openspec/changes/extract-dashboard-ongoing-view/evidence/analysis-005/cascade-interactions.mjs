// Bounded, isolated DOM probe of the compiled Ongoing cascade. No dashboard or journal is used.
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const root = process.cwd();
const require = createRequire(resolve(root, "dashboard/package.json"));
const { chromium } = require("@playwright/test");
const output = resolve(root, "dashboard/dist/dashboard/browser");
const files = readdirSync(output);
const compiledGlobal = readFileSync(resolve(output, files.find((file) => /^styles-.*\.css$/.test(file))), "utf8");
const compiledApp = readFileSync(resolve(output, files.find((file) => /^main-.*\.js$/.test(file))), "utf8");
const allComponentStyles = [...compiledApp.matchAll(/styles:\["((?:[^"\\]|\\.)*)"\]/g)]
  .map((match) => JSON.parse('"' + match[1] + '"'));
const componentStyles = allComponentStyles.find((style) => style.includes(".board[_ngcontent-%COMP%]"));
if (!componentStyles) throw new Error("Compiled Ongoing style not found.");
const current = compiledGlobal + allComponentStyles.map((style) => style.replaceAll("%COMP%", style === componentStyles ? "probe" : "other")).join("");
const baseline = execFileSync("git", ["show", "44b26d8:dashboard/src/styles.scss"], { encoding: "utf8", timeout: 10_000 })
  .replace(/@include mixins\.max-width\(mixins\.\$bp-(\d+)\)/g, "@media (max-width: $1px)");
const themeStyles = readFileSync(resolve(root, "dashboard/src/styles/_tokens.scss"), "utf8").replace(/^\s*\/\/.*$/gm, "");
const variables = ":root{--muted:rgb(100,100,100);--teal:rgb(0,128,128);--text:rgb(20,20,20);--border:rgb(90,90,90);--success-border:rgb(0,150,0);--surface-muted:rgb(220,220,220);--surface:rgb(255,255,255)}";
const markup = '<div class="stat-card" _ngcontent-probe><small _ngcontent-probe>Recorded work</small></div>'
  + '<article class="board-card change-card" _ngcontent-probe><details open class="card-move" _ngcontent-probe>'
  + '<summary _ngcontent-probe>Move</summary><div class="card-move-menu" _ngcontent-probe><button data-move-probe _ngcontent-probe>Move up</button></div></details></article>'
  + '<div class="visually-hidden" data-shared-announcer>Connected</div>'
  + '<section class="stats-grid history-stats" data-shared-stats _ngcontent-other><div class="stat-card" data-shared-stat _ngcontent-other><strong _ngcontent-other>12</strong></div></section>'
  + '<section class="archive-panel" _ngcontent-other><div class="archive-heading" _ngcontent-other><button class="change-title" data-shared-title _ngcontent-other>Archived change</button></div>'
  + '<div class="card-repository" data-shared-repository _ngcontent-other>Repository</div><div class="card-documents" data-shared-documents _ngcontent-other><button data-shared-doc-button _ngcontent-other>Design</button></div></section>'
  + '<span class="status-dot" data-shared-status _ngcontent-other></span>';

let browser;
const deadline = setTimeout(() => { void browser?.close().finally(() => process.exit(124)); }, 60_000);
try {
  browser = await chromium.launch({ channel: process.env.WORKLOG_BROWSER_CHANNEL ?? "msedge", headless: true, timeout: 30_000 });
  const results = {};
  for (const [name, styles] of [["baseline-source", baseline], ["current-compiled", current]]) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    page.setDefaultTimeout(10_000);
    await page.setContent('<style>' + styles + variables + '</style>' + markup);
    results[name] = await page.evaluate(() => ({
      openSummaryColor: getComputedStyle(document.querySelector("summary")).color,
      openSummaryBorder: getComputedStyle(document.querySelector("summary")).borderTopColor,
      statSmallFontSize: getComputedStyle(document.querySelector(".stat-card small")).fontSize,
      shared: {
        announcerPosition: getComputedStyle(document.querySelector("[data-shared-announcer]")).position,
        announcerClipPath: getComputedStyle(document.querySelector("[data-shared-announcer]")).clipPath,
        historyStatsDisplay: getComputedStyle(document.querySelector("[data-shared-stats]")).display,
        historyStatPadding: getComputedStyle(document.querySelector("[data-shared-stat]")).padding,
        archiveTitleFontSize: getComputedStyle(document.querySelector("[data-shared-title]")).fontSize,
        archiveRepositoryFontSize: getComputedStyle(document.querySelector("[data-shared-repository]")).fontSize,
        archiveDocumentsDisplay: getComputedStyle(document.querySelector("[data-shared-documents]")).display,
        statusDotWidth: getComputedStyle(document.querySelector("[data-shared-status]")).width,
        statusDotBackground: getComputedStyle(document.querySelector("[data-shared-status]")).backgroundColor,
      },
    }));
    await page.locator("[data-move-probe]").focus();
    results[name].focusedButton = await page.locator("[data-move-probe]").evaluate((element) => ({
      color: getComputedStyle(element).color,
      background: getComputedStyle(element).backgroundColor,
    }));
    await page.locator("article").hover({ position: { x: 2, y: 2 } });
    await page.waitForTimeout(200);
    results[name].hoveredCardBorder = await page.locator("article").evaluate((element) => getComputedStyle(element).borderTopColor);
    await page.setContent('<style>' + themeStyles + styles + '</style><article class="board-card" _ngcontent-probe><div class="card-footer" _ngcontent-probe>Neutral footer</div></article>');
    results[name].neutralFooter = {};
    for (const theme of ["dark", "light"]) {
      await page.evaluate((value) => document.documentElement.dataset.theme = value, theme);
      results[name].neutralFooter[theme] = await page.locator(".card-footer").evaluate((element) => {
        const style = getComputedStyle(element);
        const luminance = (color) => {
          const rgb = color.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
          return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
        };
        const a = luminance(style.color);
        const b = luminance(style.backgroundColor);
        return { color: style.color, background: style.backgroundColor, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
      });
    }
    await page.close();
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  clearTimeout(deadline);
  await browser?.close();
}
