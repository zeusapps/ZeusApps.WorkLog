import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepareCaptureOutputs } from "./capture-shell-paths.mjs";

const root = await mkdtemp(join(tmpdir(), "worklog-shell-capture-paths-"));
try {
  const change = join(root, "change");
  await mkdir(change);
  const outputs = await prepareCaptureOutputs(root, change, "case-001");
  assert.equal(outputs.screenshotRoot, join(change, "screenshots", "case-001"));
  assert.equal(outputs.evidenceRoot, join(change, "evidence", "case-001"));
  await assert.rejects(prepareCaptureOutputs(root, change, "case-001"), /already exists/);
  await assert.rejects(prepareCaptureOutputs(root, join(root, "outside"), "case-002"), /not a directory|ENOENT/);
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
