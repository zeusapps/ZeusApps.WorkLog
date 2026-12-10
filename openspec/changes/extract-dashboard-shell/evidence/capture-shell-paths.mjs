import { lstat, mkdir, readdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { realpath } from "node:fs/promises";

export async function prepareCaptureOutputs(repoRoot, changeRoot, captureId) {
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(captureId)) throw new Error("Invalid capture identifier.");
  const root = await realpath(resolve(repoRoot));
  const change = resolve(changeRoot);
  contained(root, change, "Change root");
  let current = root;
  for (const segment of relative(root, change).split(sep).filter(Boolean)) {
    current = join(current, segment);
    const stat = await lstat(current);
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error("Change root contains a redirected or non-directory path component.");
  }
  if (!samePath(await realpath(change), change)) throw new Error("Change root resolves through a redirected path.");
  const parents = [join(change, "screenshots"), join(change, "evidence")];
  const leaves = parents.map(parent => join(parent, captureId));
  for (const parent of parents) {
    try { const stat = await lstat(parent); if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error("Capture output parent is not a real directory."); }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
  }
  for (const leaf of leaves) {
    try { const stat = await lstat(leaf); if (stat.isSymbolicLink() || !stat.isDirectory() || (await readdir(leaf)).length) throw new Error("Capture ID already exists or is redirected; select a new ID."); }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
  }
  for (const parent of parents) { await mkdir(parent, { recursive: true }); await verifyPhysicalDirectory(change, parent, "Output parent"); }
  for (const leaf of leaves) { await mkdir(leaf); await verifyPhysicalDirectory(change, leaf, "Output leaf"); }
  return { screenshotRoot: leaves[0], evidenceRoot: leaves[1] };
}

async function verifyPhysicalDirectory(root, target, label) {
  contained(root, target, label);
  const stat = await lstat(target);
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error(`${label} is not a real directory.`);
  if (!samePath(await realpath(target), target)) throw new Error(`${label} resolves through a redirected path.`);
}

function samePath(left, right) {
  const a = resolve(left), b = resolve(right);
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function contained(root, target, label) {
  const path = relative(root, target);
  if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) throw new Error(`${label} escapes its intended root.`);
}
