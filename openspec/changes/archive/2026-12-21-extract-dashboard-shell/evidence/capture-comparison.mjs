import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { inflateSync } from "node:zlib";

const repo = resolve(process.cwd());
const changeRoot = join(repo, "openspec/changes/extract-dashboard-shell");
const expectedStates = new Set([
  ...["ongoing", "daily", "history", "archive", "repository-menu", "search-result", "search-empty", "search-limited", "search-unavailable", "startup-loading", "startup-error", "startup-unauthorized", "general-notice", "preferences-notice", "ready-error", "live-connecting", "live-reconnecting", "live-paused", "general-copy-toast", "general-copy-fallback", "modal-coexistence"].flatMap(state => [1440, 1100, 850, 600, 390].flatMap(width => ["dark", "light"].map(theme => key(state, theme, width)))),
  ...[1201, 1200, 1199, 851, 850, 849].flatMap(width => ["dark", "light"].map(theme => key("breakpoint", theme, width))),
]);

export function compareCaptureManifests(baseline, final) {
  if (baseline.format !== 5 || final.format !== 5) throw new Error("Capture manifests must use format 5 with bounded API readiness, DOM identities, per-case computed styles and the union of compiled selectors.");
  if (baseline.subjectKind !== "pinned baseline" || final.subjectKind !== "explicit final Release fixture") throw new Error("Comparison requires the pinned baseline and an explicit final Release capture.");
  if (baseline.captureScope !== "full matrix" || final.captureScope !== "full matrix") throw new Error("Diagnostic subset captures cannot be used as complete visual evidence.");
  if (baseline.expectedSha256 === final.expectedSha256) throw new Error("Baseline and final executable identities must differ.");
  if (!baseline.fixtureSeedId || baseline.fixtureSeedId !== final.fixtureSeedId || !baseline.fixtureFingerprint || baseline.fixtureFingerprint !== final.fixtureFingerprint)
    throw new Error("Baseline and final captures must use the same verified fixture seed and fingerprint.");
  if (JSON.stringify(baseline.computedStyleProperties) !== JSON.stringify(final.computedStyleProperties) || JSON.stringify(baseline.computedStyleSelectors) !== JSON.stringify(final.computedStyleSelectors))
    throw new Error("Baseline and final style evidence scopes do not match.");
  const baselineStates = new Map((baseline.states ?? []).map(item => [key(item.state, item.theme, item.width), item]));
  const finalStates = new Map((final.states ?? []).map(item => [key(item.state, item.theme, item.width), item]));
  assertComplete(baselineStates, "baseline");
  assertComplete(finalStates, "final");
  for (const [label, manifest, states] of [["baseline", baseline, baselineStates], ["final", final, finalStates]]) {
    for (const [id, state] of states) if (!Array.isArray(state.selectorConsumers) || state.selectorConsumers.length !== manifest.selectorInventory.length)
      throw new Error(`${label} selector consumer vector is invalid for ${id}.`);
  }

  const computedStyleDifferences = [];
  const selectorConsumerDifferences = [];
  const readinessDifferences = [];
  for (const id of [...expectedStates].sort()) {
    const before = baselineStates.get(id), after = finalStates.get(id);
    if (!before.readiness?.dom || !after.readiness?.dom) throw new Error(`DOM readiness evidence is missing for ${id}.`);
    if (JSON.stringify(before.readiness.dom) !== JSON.stringify(after.readiness.dom)) readinessDifferences.push({ capture: id, before: before.readiness.dom, after: after.readiness.dom });
    const selectors = new Set([...Object.keys(before.computedStyles ?? {}), ...Object.keys(after.computedStyles ?? {})]);
    for (const selector of [...selectors].sort()) {
      const left = before.computedStyles?.[selector], right = after.computedStyles?.[selector];
      if (left === null || right === null) {
        if (left !== right) computedStyleDifferences.push({ capture: id, selector, before: left, after: right });
        continue;
      }
      if (!left || !right) throw new Error(`Computed style evidence is missing for ${id} ${selector}.`);
      const properties = new Set([...Object.keys(left), ...Object.keys(right)]);
      const changes = [...properties].sort().flatMap(property => left[property] === right[property] ? [] : [{ property, before: left[property] ?? null, after: right[property] ?? null }]);
      if (changes.length) computedStyleDifferences.push({ capture: id, selector, changes });
    }
    const beforeConsumers = new Map((baseline.selectorInventory ?? []).map((selector, index) => [selector, before.selectorConsumers?.[index] ?? null]));
    const afterConsumers = new Map((final.selectorInventory ?? []).map((selector, index) => [selector, after.selectorConsumers?.[index] ?? null]));
    const consumers = new Set([...beforeConsumers.keys(), ...afterConsumers.keys()]);
    for (const selector of [...consumers].sort()) {
      const left = beforeConsumers.get(selector) ?? null, right = afterConsumers.get(selector) ?? null;
      if (left !== right) selectorConsumerDifferences.push({ capture: id, selector, before: left ?? null, after: right ?? null });
    }
  }
  const baselineSelectors = new Set(baseline.selectorInventory ?? []);
  const finalSelectors = new Set(final.selectorInventory ?? []);
  if (!baselineSelectors.size || !finalSelectors.size) throw new Error("Compiled selector inventories are required in both manifests.");
  const baselineProvenance = baseline.selectorInventoryProvenance ?? {};
  const finalProvenance = final.selectorInventoryProvenance ?? {};
  const selectorProvenanceDifferences = [...new Set([...Object.keys(baselineProvenance), ...Object.keys(finalProvenance)])].sort().flatMap(selector => {
    const left = baselineProvenance[selector] ?? [], right = finalProvenance[selector] ?? [];
    return JSON.stringify(left) === JSON.stringify(right) ? [] : [{ selector, baselineCases: left, finalCases: right }];
  });
  return {
    format: 1,
    baseline: { captureId: baseline.captureId, subject: baseline.subject, sha256: baseline.expectedSha256 },
    final: { captureId: final.captureId, subject: final.subject, sha256: final.expectedSha256 },
    expectedCases: expectedStates.size,
    matchedCases: expectedStates.size,
    pixelComparison: "not computed until paired PNG assets pass identity and dimension validation",
    compiledSelectorChanges: {
      baselineOnly: [...baselineSelectors].filter(selector => !finalSelectors.has(selector)).sort(),
      finalOnly: [...finalSelectors].filter(selector => !baselineSelectors.has(selector)).sort(),
    },
    selectorProvenanceDifferences,
    selectorConsumerDifferences,
    readinessDifferences,
    computedStyleDifferences,
  };
}

export async function verifyCaptureAssets(manifest, screenshotRoot) {
  const root = resolve(screenshotRoot);
  for (const item of manifest.states ?? []) {
    const asset = resolve(repo, item.file);
    const relativeAsset = relative(root, asset);
    if (!relativeAsset || relativeAsset === ".." || relativeAsset.startsWith(`..${sep}`) || isAbsolute(relativeAsset)) throw new Error(`Screenshot path escapes capture directory: ${item.file}`);
    const stat = await lstat(asset);
    if (stat.isSymbolicLink() || !stat.isFile() || !samePath(await realpath(asset), asset)) throw new Error(`Screenshot is not a regular file: ${item.file}`);
    const bytes = await readFile(asset);
    const actualHash = createHash("sha256").update(bytes).digest("hex");
    if (actualHash.toUpperCase() !== item.sha256.toUpperCase()) throw new Error(`Screenshot hash mismatch: ${item.file}`);
    if (bytes.length < 24 || bytes.toString("ascii", 1, 4) !== "PNG" || bytes.readUInt32BE(16) !== item.width || bytes.readUInt32BE(20) !== item.height)
      throw new Error(`Screenshot dimensions or PNG signature mismatch: ${item.file}`);
  }
}

export async function comparePngAssets(baseline, final) {
  const baselineStates = new Map((baseline.states ?? []).map(item => [key(item.state, item.theme, item.width), item]));
  const finalStates = new Map((final.states ?? []).map(item => [key(item.state, item.theme, item.width), item]));
  const cases = [];
  for (const id of [...expectedStates].sort()) {
    const before = baselineStates.get(id), after = finalStates.get(id);
    if (!before || !after) throw new Error(`Missing paired screenshot for ${id}.`);
    const [left, right] = await Promise.all([readFile(resolve(repo, before.file)), readFile(resolve(repo, after.file))]);
    cases.push({ capture: id, ...comparePngBuffers(left, right) });
  }
  return { algorithm: "exact RGBA pixel equality; per-image changed-pixel ratio and bounding rectangle", cases, changedCases: cases.filter(item => !item.identical).length, totalChangedPixels: cases.reduce((sum, item) => sum + item.changedPixels, 0) };
}

export function comparePngBuffers(left, right) {
  const a = decodePng(left), b = decodePng(right);
  if (a.width !== b.width || a.height !== b.height) throw new Error("PNG dimensions differ.");
  let changed = 0, minX = a.width, minY = a.height, maxX = -1, maxY = -1;
  for (let pixel = 0, offset = 0; pixel < a.width * a.height; pixel++, offset += 4) {
    if (a.rgba[offset] === b.rgba[offset] && a.rgba[offset + 1] === b.rgba[offset + 1] && a.rgba[offset + 2] === b.rgba[offset + 2] && a.rgba[offset + 3] === b.rgba[offset + 3]) continue;
    changed++;
    const x = pixel % a.width, y = Math.floor(pixel / a.width);
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const total = a.width * a.height;
  return { width: a.width, height: a.height, changedPixels: changed, totalPixels: total, changedRatio: changed / total, changedBounds: changed ? { left: minX, top: minY, right: maxX, bottom: maxY } : null, identical: changed === 0 };
}

async function main(args) {
  const [baselineId, finalId, comparisonId] = args;
  for (const id of [baselineId, finalId, comparisonId]) if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(id ?? "")) throw new Error("Usage: node capture-comparison.mjs <baseline-id> <final-id> <new-comparison-id>.");
  const baseline = JSON.parse(await readFile(join(changeRoot, "evidence", baselineId, "manifest.json"), "utf8"));
  const final = JSON.parse(await readFile(join(changeRoot, "evidence", finalId, "manifest.json"), "utf8"));
  await verifyCaptureAssets(baseline, join(changeRoot, "screenshots", baselineId));
  await verifyCaptureAssets(final, join(changeRoot, "screenshots", finalId));
  const report = compareCaptureManifests(baseline, final);
  report.pixelComparison = await comparePngAssets(baseline, final);
  const output = join(changeRoot, "evidence", `comparison-${comparisonId}`);
  await mkdir(output);
  await writeFile(join(output, "comparison.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(`Compared ${report.matchedCases} paired shell states; ${report.computedStyleDifferences.length} computed-style groups and ${report.compiledSelectorChanges.baselineOnly.length + report.compiledSelectorChanges.finalOnly.length} selector changes need visual review.`);
}

function decodePng(bytes) {
  if (bytes.length < 33 || bytes.toString("ascii", 1, 4) !== "PNG") throw new Error("Screenshot is not a PNG image.");
  let width = 0, height = 0, depth = 0, colorType = 0, interlace = 0;
  const imageData = [];
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const kind = bytes.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8, dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) throw new Error("PNG chunk exceeds screenshot length.");
    if (kind === "IHDR") { width = bytes.readUInt32BE(dataStart); height = bytes.readUInt32BE(dataStart + 4); depth = bytes[dataStart + 8]; colorType = bytes[dataStart + 9]; interlace = bytes[dataStart + 12]; }
    else if (kind === "IDAT") imageData.push(bytes.subarray(dataStart, dataEnd));
    offset = dataEnd + 4;
    if (kind === "IEND") break;
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!width || !height || depth !== 8 || !channels || interlace !== 0 || !imageData.length) throw new Error("PNG must be non-interlaced 8-bit RGB or RGBA.");
  const stride = width * channels;
  const decoded = inflateSync(Buffer.concat(imageData));
  if (decoded.length !== height * (stride + 1)) throw new Error("PNG decompressed data length is invalid.");
  const raw = Buffer.alloc(height * stride);
  for (let y = 0, input = 0; y < height; y++) {
    const filter = decoded[input++], row = y * stride, previous = row - stride;
    for (let x = 0; x < stride; x++) {
      const value = decoded[input++], left = x >= channels ? raw[row + x - channels] : 0;
      const up = y > 0 ? raw[previous + x] : 0, upperLeft = y > 0 && x >= channels ? raw[previous + x - channels] : 0;
      raw[row + x] = (value + (filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : filter === 4 ? paeth(left, up, upperLeft) : invalidFilter(filter))) & 255;
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let pixel = 0, source = 0, target = 0; pixel < width * height; pixel++, source += channels, target += 4) {
    rgba[target] = raw[source]; rgba[target + 1] = raw[source + 1]; rgba[target + 2] = raw[source + 2]; rgba[target + 3] = channels === 4 ? raw[source + 3] : 255;
  }
  return { width, height, rgba };
}

function paeth(left, up, upperLeft) {
  const estimate = left + up - upperLeft;
  const leftDistance = Math.abs(estimate - left), upDistance = Math.abs(estimate - up), upperLeftDistance = Math.abs(estimate - upperLeft);
  return leftDistance <= upDistance && leftDistance <= upperLeftDistance ? left : upDistance <= upperLeftDistance ? up : upperLeft;
}
function invalidFilter(filter) { throw new Error(`Unsupported PNG filter ${filter}.`); }

function assertComplete(states, label) {
  if (states.size !== expectedStates.size) throw new Error(`${label} capture has ${states.size} states; expected ${expectedStates.size}.`);
  const missing = [...expectedStates].filter(id => !states.has(id));
  const extra = [...states.keys()].filter(id => !expectedStates.has(id));
  if (missing.length || extra.length) throw new Error(`${label} capture case mismatch; missing=${missing.length}, extra=${extra.length}.`);
}

function key(state, theme, width) { return `${state}/${theme}/${width}`; }
function samePath(left, right) { const a = resolve(left), b = resolve(right); return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b; }

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error instanceof Error ? error.message : "Capture comparison failed."); process.exitCode = 1; });
}
