import { lstat, rm } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { realpath } from "node:fs/promises";

/** Execute each owned-resource cleanup at most once, in dependency order, with bounded waits. */
export function createCleanupCoordinator(actions, timeoutMs = 7000) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new Error("Cleanup timeout must be a positive integer.");
  let failure = "";
  let completion;
  const cleanupErrors = [];

  function noteFailure(value) {
    if (!failure) failure = value instanceof Error ? value.message : String(value);
  }

  async function bounded(label, action) {
    let timer;
    try {
      await Promise.race([
        Promise.resolve().then(action),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} exceeded ${timeoutMs}ms cleanup bound.`)), timeoutMs); }),
      ]);
    } catch (error) {
      cleanupErrors.push(`${label}: ${error instanceof Error ? error.message : "cleanup failed"}`);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function run() {
    if (completion) return completion;
    completion = (async () => {
      await bounded("browser close", actions.closeBrowser);
      await bounded("owned server stop", actions.stopServer);
      await bounded("fixture removal", actions.removeFixture);
      const report = [failure, ...cleanupErrors].filter(Boolean).join("\n");
      if (report) await bounded("failure evidence write", () => actions.writeFailure(report));
      return { failed: Boolean(failure || cleanupErrors.length), failure, cleanupErrors: [...cleanupErrors] };
    })();
    return completion;
  }

  return { noteFailure, run };
}

/** Start the capture deadline; timeout and ordinary failures share the same idempotent cleanup path. */
export function scheduleCleanupDeadline(cleanup, timeoutMs, describePhase, onComplete = () => {}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new Error("Deadline must be a positive integer.");
  const timer = setTimeout(() => {
    cleanup.noteFailure(`Capture exceeded its hard deadline during ${describePhase()}.`);
    void cleanup.run().then(onComplete, onComplete);
  }, timeoutMs);
  return () => clearTimeout(timer);
}

/** Remove only a direct, real directory created under this capture's disposable fixture root. */
export async function removeOwnedFixture(repoRoot, fixturePath, captureId) {
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(captureId)) throw new Error("Invalid capture identifier for fixture cleanup.");
  const repo = await realpath(resolve(repoRoot));
  const parent = resolve(repo, "artifacts/shell-capture-prep");
  const target = resolve(fixturePath);
  assertContained(repo, parent, "Fixture parent");
  assertContained(parent, target, "Fixture path");
  if (!new RegExp(`^${escapeRegex(captureId)}-[0-9a-f-]{36}$`, "i").test(target.split(sep).at(-1) ?? ""))
    throw new Error("Fixture directory name is not owned by this capture ID.");

  try {
    const parentStat = await lstat(parent);
    if (parentStat.isSymbolicLink() || !parentStat.isDirectory()) throw new Error("Fixture parent is not a real directory.");
  } catch (error) {
    if (error?.code === "ENOENT") return;
    throw error;
  }
  const parentPhysical = await realpath(parent);
  assertContained(repo, parentPhysical, "Physical fixture parent");
  const targetStat = await lstat(target).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
  if (!targetStat) return;
  if (targetStat.isSymbolicLink() || !targetStat.isDirectory()) throw new Error("Fixture target is not a real directory.");
  const targetPhysical = await realpath(target);
  assertContained(parentPhysical, targetPhysical, "Physical fixture target");
  if (!samePath(targetPhysical, target)) throw new Error("Fixture target resolves through a redirected path.");
  await rm(targetPhysical, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

function assertContained(root, target, label) {
  const path = relative(root, target);
  if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) throw new Error(`${label} escapes its intended root.`);
}

function samePath(left, right) {
  const a = resolve(left), b = resolve(right);
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
