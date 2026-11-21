import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve(process.cwd());
const change = join(root, "openspec/changes/extract-dashboard-history-view");
const beforeDir = resolve(process.env.BASELINE_DIR ?? join(change, "screenshots/dev-007/baseline"));
const afterDir = resolve(process.env.CURRENT_DIR ?? join(change, "screenshots/dev-007/current"));
const require = createRequire(join(root, "dashboard/package.json"));
const { chromium } = require("@playwright/test");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage();

try {
  const states = ["default", "focused-day", "ticket-filter", "shared-search"];
  for (const width of [1440, 600]) {
    for (const theme of ["dark", "light"]) {
      for (const state of states) {
        const name = `history-${state}-${theme}-${width}.png`;
        const [before, after] = await Promise.all([
          readFile(join(beforeDir, name)),
          readFile(join(afterDir, name)),
        ]);
        const result = await page.evaluate(async (pair) => {
          const load = async (value) => {
            const image = new Image();
            image.src = `data:image/png;base64,${value}`;
            await image.decode();
            return image;
          };
          const [a, b] = await Promise.all([load(pair.before), load(pair.after)]);
          if (a.width !== b.width || a.height !== b.height) {
            return { dimensions: `${a.width}x${a.height} -> ${b.width}x${b.height}` };
          }
          const canvas = document.createElement("canvas");
          canvas.width = a.width;
          canvas.height = a.height;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Could not create the pixel comparison canvas.");
          context.drawImage(a, 0, 0);
          const left = context.getImageData(0, 0, a.width, a.height).data;
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(b, 0, 0);
          const right = context.getImageData(0, 0, b.width, b.height).data;
          let different = 0, absolute = 0, maxDelta = 0;
          let minX = a.width, minY = a.height, maxX = -1, maxY = -1;
          for (let i = 0; i < left.length; i += 4) {
            let delta = 0;
            for (let c = 0; c < 4; c++) {
              const value = Math.abs(left[i + c] - right[i + c]);
              delta += value;
              if (value > maxDelta) maxDelta = value;
            }
            absolute += delta;
            if (delta) {
              different++;
              const pixel = i / 4, x = pixel % a.width, y = Math.floor(pixel / a.width);
              minX = Math.min(minX, x); minY = Math.min(minY, y);
              maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
            }
          }
          const pixels = a.width * a.height;
          return {
            dimensions: `${a.width}x${a.height}`,
            differentPixels: different,
            percentDifferent: Number((100 * different / pixels).toFixed(4)),
            meanAbsoluteChannelDelta: Number((absolute / (pixels * 4)).toFixed(4)),
            maxChannelDelta: maxDelta,
            bounds: different ? [minX, minY, maxX, maxY] : null,
          };
        }, { before: before.toString("base64"), after: after.toString("base64") });
        console.log(`${state}/${theme}/${width}: ${JSON.stringify(result)}`);
      }
    }
  }
} finally {
  await browser.close();
}
