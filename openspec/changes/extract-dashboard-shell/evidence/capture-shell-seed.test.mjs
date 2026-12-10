import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportFixtureSeed, fingerprintTree, fixtureSeedExists, removeFixtureSeed, restoreFixtureSeed } from "./capture-shell-seed.mjs";

const root = await mkdtemp(join(tmpdir(), "worklog-shell-seed-"));
try {
  const fixture = join(root, "artifacts", "shell-capture-prep", "baseline-001-12345678-1234-1234-1234-123456789abc");
  await mkdir(join(fixture, "data"), { recursive: true });
  await writeFile(join(fixture, "fixture.json"), JSON.stringify({ root: fixture, data: join(fixture, "data") }));
  await writeFile(join(fixture, "data", "journal.db"), "synthetic stable fixture bytes");
  assert.equal(await fixtureSeedExists(root, "fixture-seed-001"), false);
  const exported = await exportFixtureSeed(root, fixture, "fixture-seed-001", "baseline-001");
  assert.equal(await fixtureSeedExists(root, "fixture-seed-001"), true);
  const originalFingerprint = await fingerprintTree(fixture);
  assert.equal(exported.fingerprint, originalFingerprint);
  await rm(fixture, { recursive: true, force: true });
  const restored = await restoreFixtureSeed(root, "artifacts/shell-capture-prep", "fixture-seed-001");
  assert.equal(restored.fixturePath, fixture);
  assert.equal(restored.ownerCaptureId, "baseline-001");
  assert.equal(restored.fingerprint, originalFingerprint);
  assert.equal(await fingerprintTree(fixture), originalFingerprint);
  await removeFixtureSeed(root, "fixture-seed-001");
  assert.equal(await fixtureSeedExists(root, "fixture-seed-001"), false);
  await assert.rejects(access(join(root, "artifacts", "shell-capture-prep", "seeds", "fixture-seed-001")));
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
console.log("Fixture seed reproducibility regression passed.");
