import { lstat, mkdir, readdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { realpath } from "node:fs/promises";

// Validate the full existing path before creating either output tree. The roots
// are parameters so QA can exercise this helper against a disposable directory.
export async function prepareCaptureOutputs(repoRoot, changeRoot, captureId) {
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(captureId)) throw new Error("Invalid capture identifier.");

  const physicalRepo = await realpath(resolve(repoRoot));
  const intendedChangeRoot = resolve(changeRoot);
  assertContained(physicalRepo, intendedChangeRoot, "Change root");
  await verifyExistingDirectoryTree(physicalRepo, intendedChangeRoot);
  const physicalChangeRoot = await realpath(intendedChangeRoot);
  assertSamePath(physicalChangeRoot, intendedChangeRoot, "Change root resolves through a redirected path.");

  const parents = [join(physicalChangeRoot, "screenshots"), join(physicalChangeRoot, "evidence")];
  const leaves = parents.map((parent) => join(parent, captureId));
  const parentStates = [];

  // Inspect both output parents and both leaves before the first mkdir.
  for (const parent of parents) parentStates.push(await inspectOutputParent(physicalChangeRoot, parent));
  for (const leaf of leaves) await inspectOutputLeaf(leaf, captureId);

  for (let index = 0; index < parents.length; index++) {
    const parent = parents[index];
    if (!parentStates[index]) await mkdir(parent);
    await verifySingleDirectory(physicalChangeRoot, parent);
  }
  for (const leaf of leaves) {
    try {
      await mkdir(leaf);
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === "EEXIST")) throw error;
      await inspectOutputLeaf(leaf, captureId);
    }
    await verifySingleDirectory(physicalChangeRoot, leaf);
  }

  return { screenshotRoot: leaves[0], evidenceRoot: leaves[1] };
}

async function verifyExistingDirectoryTree(root, target) {
  const relativeTarget = relative(root, target);
  assertContained(root, target, "Change root");
  let current = root;
  for (const segment of relativeTarget.split(sep).filter(Boolean)) {
    current = join(current, segment);
    const details = await lstat(current);
    if (details.isSymbolicLink() || !details.isDirectory()) throw new Error("Change root contains a redirected or non-directory path component.");
    await verifyRealPathInside(root, current);
  }
}

async function inspectOutputParent(root, parent) {
  assertContained(root, parent, "Output parent");
  try {
    await verifySingleDirectory(root, parent);
    return true;
  } catch (error) {
    if (isMissing(error)) return false;
    throw error;
  }
}

async function inspectOutputLeaf(leaf, captureId) {
  try {
    const details = await lstat(leaf);
    if (details.isSymbolicLink() || !details.isDirectory() || (await readdir(leaf)).length !== 0)
      throw new Error(`CAPTURE_ID '${captureId}' has a nonempty or invalid output directory; choose a fresh identifier.`);
  } catch (error) {
    if (isMissing(error)) return;
    throw error;
  }
}

async function verifySingleDirectory(root, target) {
  const details = await lstat(target);
  if (details.isSymbolicLink() || !details.isDirectory()) throw new Error("Output path contains a redirected or non-directory component.");
  await verifyRealPathInside(root, target);
}

async function verifyRealPathInside(root, target) {
  const actual = await realpath(target);
  assertContained(root, actual, "Resolved output path");
  assertSamePath(actual, target, "Output path resolves through a redirected path.");
}

function assertContained(root, target, label) {
  const path = relative(root, target);
  if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) throw new Error(`${label} is outside the intended physical repository root.`);
}

function assertSamePath(actual, expected, message) {
  const left = resolve(actual);
  const right = resolve(expected);
  const equal = process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
  if (!equal) throw new Error(message);
}

function isMissing(error) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "ENOENT");
}
