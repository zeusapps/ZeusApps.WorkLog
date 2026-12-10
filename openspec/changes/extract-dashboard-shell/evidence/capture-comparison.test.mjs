import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { compareCaptureManifests, comparePngBuffers } from "./capture-comparison.mjs";

const cases = ["ongoing", "daily", "history", "archive", "repository-menu", "search-result", "search-empty", "search-limited", "search-unavailable", "startup-loading", "startup-error", "startup-unauthorized", "general-notice", "preferences-notice", "ready-error", "live-connecting", "live-reconnecting", "live-paused", "general-copy-toast", "general-copy-fallback", "modal-coexistence"].flatMap(state => [1440, 1100, 850, 600, 390].flatMap(width => ["dark", "light"].map(theme => ({ state, theme, width }))));
cases.push(...[1201, 1200, 1199, 851, 850, 849].flatMap(width => ["dark", "light"].map(theme => ({ state: "breakpoint", theme, width }))));

function manifest(subjectKind, sha, adjust = item => item) {
  return {
    format: 5,
    captureScope: "full matrix",
    captureId: subjectKind === "pinned baseline" ? "baseline-001" : "final-001",
    subjectKind,
    subject: subjectKind,
    expectedSha256: sha,
    fixtureSeedId: "fixture-seed-001",
    fixtureFingerprint: "c".repeat(64),
    computedStyleProperties: ["display", "width"],
    computedStyleSelectors: [".app-shell", ".sidebar"],
    selectorInventory: [".app-shell", ".sidebar"],
    selectorInventoryProvenance: { ".app-shell": cases.map(({ state, theme, width }) => `${state}/${theme}/${width}`), ".sidebar": cases.map(({ state, theme, width }) => `${state}/${theme}/${width}`) },
    states: cases.map(({ state, theme, width }) => adjust({
      state,
      theme,
      width,
      computedStyles: { ".app-shell": { display: "flex", margin: "0px" }, ".sidebar": { width: "230px" } },
      selectorConsumers: [1, 1],
      readiness: { dom: { overview: [], board: [], reviews: null, daily: null, history: null, archive: [] } },
    })),
  };
}

const before = manifest("pinned baseline", "a".repeat(64));
const after = manifest("explicit final Release fixture", "b".repeat(64), item => {
  if (item.state === "ongoing" && item.theme === "dark" && item.width === 1440) {
    item.computedStyles[".sidebar"].width = "232px";
    item.selectorConsumers[0] = 2;
  }
  return item;
});
after.selectorInventory.push(".dashboard-shell .sidebar");
after.selectorInventoryProvenance[".dashboard-shell .sidebar"] = ["ongoing/dark/1440"];
for (const state of after.states) state.selectorConsumers.push(state.state === "ongoing" && state.theme === "dark" && state.width === 1440 ? 1 : null);
const report = compareCaptureManifests(before, after);
assert.equal(report.expectedCases, 222);
assert.equal(report.matchedCases, 222);
assert.equal(report.computedStyleDifferences.length, 1);
assert.equal(report.computedStyleDifferences[0].capture, "ongoing/dark/1440");
assert.equal(report.selectorConsumerDifferences.length, 2);
assert.equal(report.readinessDifferences.length, 0);
assert.deepEqual(report.compiledSelectorChanges, { baselineOnly: [], finalOnly: [".dashboard-shell .sidebar"] });

assert.throws(() => compareCaptureManifests(before, { ...after, states: after.states.slice(1) }), /expected 222/);
assert.throws(() => compareCaptureManifests(before, { ...after, format: 1 }), /format 5/);
assert.throws(() => compareCaptureManifests(before, { ...after, captureScope: "diagnostic subset" }), /cannot be used as complete/);
const changedData = manifest("explicit final Release fixture", "b".repeat(64), item => {
  if (item.state === "ongoing" && item.theme === "dark" && item.width === 1440) item.readiness.dom.board = [{ stage: "in_progress", count: "1", cards: ["worklog/change"] }];
  return item;
});
assert.equal(compareCaptureManifests(before, changedData).readinessDifferences.length, 1,
  "data identities/counts must match for the same paired fixture case");
assert.throws(() => compareCaptureManifests(before, { ...after, expectedSha256: before.expectedSha256 }), /identities must differ/);

const leftPng = png(2, 1, [0, 0, 0, 255, 0, 0, 0, 255]);
const rightPng = png(2, 1, [0, 0, 0, 255, 255, 0, 0, 255]);
assert.deepEqual(comparePngBuffers(leftPng, rightPng), {
  width: 2,
  height: 1,
  changedPixels: 1,
  totalPixels: 2,
  changedRatio: 0.5,
  changedBounds: { left: 1, top: 0, right: 1, bottom: 0 },
  identical: false,
});
assert.equal(comparePngBuffers(leftPng, leftPng).identical, true);
assert.throws(() => comparePngBuffers(leftPng, png(1, 1, [0, 0, 0, 255])), /dimensions differ/);
console.log("Capture comparison regression passed.");

function png(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) Buffer.from(rgba.slice(y * width * 4, (y + 1) * width * 4)).copy(raw, y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function chunk(name, data) { const result = Buffer.alloc(data.length + 12); result.writeUInt32BE(data.length, 0); result.write(name, 4, "ascii"); data.copy(result, 8); return result; }
