import { createHash } from "node:crypto";
import { cp, lstat, mkdir, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

const seedParentRelative = "artifacts/shell-capture-prep/seeds";

export async function exportFixtureSeed(repoRoot, fixturePath, seedId, captureId) {
  validateId(seedId, "fixture seed");
  validateId(captureId, "capture");
  const repo = await realpath(resolve(repoRoot));
  const parent = resolve(repo, seedParentRelative);
  const fixture = resolve(fixturePath);
  contained(repo, fixture, "Fixture");
  if (!fixture.startsWith(resolve(repo, "artifacts/shell-capture-prep") + sep)) throw new Error("Fixture must be inside the disposable capture root.");
  const name = fixture.split(sep).at(-1) ?? "";
  if (!new RegExp(`^${escapeRegex(captureId)}-[0-9a-f-]{36}$`, "i").test(name)) throw new Error("Fixture name is not owned by this capture ID.");
  const fixtureStat = await lstat(fixture);
  if (fixtureStat.isSymbolicLink() || !fixtureStat.isDirectory() || !samePath(await realpath(fixture), fixture)) throw new Error("Fixture must be a real directory.");
  await mkdir(parent, { recursive: true });
  const physicalParent = await realpath(parent);
  contained(repo, physicalParent, "Seed directory");
  const seed = join(physicalParent, seedId);
  const metadataPath = join(physicalParent, `${seedId}.json`);
  await assertAbsent(seed);
  await assertAbsent(metadataPath);
  await cp(fixture, seed, { recursive: true, errorOnExist: true, force: false });
  const fingerprint = await fingerprintTree(seed);
  const metadata = { format: 1, seedId, captureId, fixtureRelative: relative(repo, fixture).replaceAll("\\", "/"), fingerprint };
  await writeFile(metadataPath, JSON.stringify(metadata, null, 2) + "\n", { flag: "wx" });
  return metadata;
}

export async function fixtureSeedExists(repoRoot, seedId) {
  validateId(seedId, "fixture seed");
  const repo = await realpath(resolve(repoRoot));
  const parent = await realpath(resolve(repo, seedParentRelative)).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
  if (!parent) return false;
  contained(repo, parent, "Seed directory");
  const seed = await lstat(join(parent, seedId)).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
  const metadata = await lstat(join(parent, `${seedId}.json`)).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
  if (!seed && !metadata) return false;
  if (!seed || !metadata || seed.isSymbolicLink() || !seed.isDirectory() || metadata.isSymbolicLink() || !metadata.isFile()) throw new Error("Fixture seed is incomplete or redirected.");
  return true;
}

export async function restoreFixtureSeed(repoRoot, fixtureParent, seedId) {
  validateId(seedId, "fixture seed");
  const repo = await realpath(resolve(repoRoot));
  const parent = resolve(repo, seedParentRelative);
  const physicalParent = await realpath(parent);
  contained(repo, physicalParent, "Seed directory");
  const seed = join(physicalParent, seedId);
  const metadataPath = join(physicalParent, `${seedId}.json`);
  const metadata = JSON.parse(await readFile(metadataPath, "utf8"));
  if (metadata.format !== 1 || metadata.seedId !== seedId || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(metadata.captureId ?? "")) throw new Error("Fixture seed metadata is invalid.");
  const target = resolve(repo, metadata.fixtureRelative);
  contained(resolve(repo, fixtureParent), target, "Restored fixture");
  if (!target.startsWith(resolve(repo, "artifacts/shell-capture-prep") + sep)) throw new Error("Restored fixture must be inside the disposable capture root.");
  await assertAbsent(target);
  const actualSeed = await fingerprintTree(seed);
  if (actualSeed !== metadata.fingerprint) throw new Error("Fixture seed fingerprint changed before restore.");
  await cp(seed, target, { recursive: true, errorOnExist: true, force: false });
  if (await fingerprintTree(target) !== metadata.fingerprint) throw new Error("Restored fixture fingerprint mismatch.");
  return { fixturePath: target, ownerCaptureId: metadata.captureId, fingerprint: metadata.fingerprint };
}

export async function removeFixtureSeed(repoRoot, seedId) {
  validateId(seedId, "fixture seed");
  const repo = await realpath(resolve(repoRoot));
  const parent = resolve(repo, seedParentRelative);
  const physicalParent = await realpath(parent);
  contained(repo, physicalParent, "Seed directory");
  const seed = join(physicalParent, seedId);
  const metadata = join(physicalParent, `${seedId}.json`);
  await removeDirectChild(physicalParent, seed);
  await removeDirectChild(physicalParent, metadata);
}

export async function fingerprintTree(rootPath) {
  const root = resolve(rootPath);
  const parts = [];
  async function visit(directory, prefix = "") {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const path = join(directory, entry.name);
      const name = prefix ? `${prefix}/${entry.name}` : entry.name;
      const stat = await lstat(path);
      if (stat.isSymbolicLink()) throw new Error("Fixture tree contains a symbolic link.");
      if (stat.isDirectory()) { parts.push(`D\0${name}\0`); await visit(path, name); }
      else if (stat.isFile()) parts.push(`F\0${name}\0${createHash("sha256").update(await readFile(path)).digest("hex")}\0`);
      else throw new Error("Fixture tree contains an unsupported filesystem object.");
    }
  }
  const rootStat = await lstat(root);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory() || !samePath(await realpath(root), root)) throw new Error("Fixture tree root must be a real directory.");
  await visit(root);
  return createHash("sha256").update(parts.join("\n")).digest("hex").toUpperCase();
}

async function removeDirectChild(parent, target) {
  if (resolve(target).split(sep).at(-2) !== resolve(parent).split(sep).at(-1)) throw new Error("Seed cleanup target is not a direct child.");
  const stat = await lstat(target).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
  if (!stat) return;
  if (stat.isSymbolicLink()) throw new Error("Seed cleanup target is redirected.");
  const physical = await realpath(target);
  contained(parent, physical, "Seed cleanup target");
  if (stat.isDirectory()) await rm(physical, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  else if (stat.isFile()) await rm(physical, { force: true });
  else throw new Error("Seed cleanup target is not a regular file or directory.");
}

async function assertAbsent(target) {
  const stat = await lstat(target).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
  if (stat) throw new Error("Fixture seed path already exists; choose a fresh ID.");
}
function validateId(id, label) { if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(id ?? "")) throw new Error(`Invalid ${label} ID.`); }
function contained(root, target, label) { const path = relative(root, target); if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) throw new Error(`${label} escapes its intended root.`); }
function samePath(left, right) { const a = resolve(left), b = resolve(right); return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b; }
function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
