import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCleanupCoordinator, removeOwnedFixture, scheduleCleanupDeadline } from "./capture-shell-cleanup.mjs";

const root = await mkdtemp(join(tmpdir(), "worklog-shell-cleanup-"));
try {
  const id = "cleanup-case";
  const fixture = join(root, "artifacts", "shell-capture-prep", `${id}-12345678-1234-1234-1234-123456789abc`);
  await mkdir(fixture, { recursive: true });
  await mkdir(join(fixture, "data"));
  const events = [];
  let failureEvidence = "";
  const cleanup = createCleanupCoordinator({
    async closeBrowser() { events.push("browser"); throw new Error("Controlled browser close failure."); },
    async stopServer() { events.push("server"); },
    async removeFixture() { events.push("fixture"); await removeOwnedFixture(root, fixture, id); },
    async writeFailure(report) { events.push("failure"); failureEvidence = report; },
  }, 1000);
  cleanup.noteFailure("Synthetic capture failure.");
  const first = cleanup.run();
  const second = cleanup.run();
  assert.equal(first, second, "concurrent cleanup requests must share one completion");
  const result = await first;
  assert.deepEqual(events, ["browser", "server", "fixture", "failure"]);
  assert.equal(result.failed, true);
  assert.match(failureEvidence, /Synthetic capture failure/);
  assert.match(failureEvidence, /Controlled browser close failure/);
  await assert.rejects(access(fixture));

  const successFixture = join(root, "artifacts", "shell-capture-prep", `${id}-abcdefab-1234-4321-8123-123456789abc`);
  await mkdir(successFixture, { recursive: true });
  const successEvents = [];
  const success = createCleanupCoordinator({
    async closeBrowser() { successEvents.push("browser"); },
    async stopServer() { successEvents.push("server"); },
    async removeFixture() { successEvents.push("fixture"); await removeOwnedFixture(root, successFixture, id); },
    async writeFailure() { successEvents.push("unexpected-failure"); },
  });
  assert.deepEqual(await success.run(), { failed: false, failure: "", cleanupErrors: [] });
  assert.deepEqual(successEvents, ["browser", "server", "fixture"]);
  await assert.rejects(access(successFixture));

  const deadlineFixture = join(root, "artifacts", "shell-capture-prep", `${id}-fedcba98-7654-4321-8123-456789abcdef`);
  await mkdir(deadlineFixture, { recursive: true });
  const deadlineEvents = [];
  let deadlineFailure = "";
  let deadlineFinished;
  const deadlineDone = new Promise(resolve => { deadlineFinished = resolve; });
  const deadlineCleanup = createCleanupCoordinator({
    async closeBrowser() { deadlineEvents.push("browser"); },
    async stopServer() { deadlineEvents.push("server"); },
    async removeFixture() { deadlineEvents.push("fixture"); await removeOwnedFixture(root, deadlineFixture, id); },
    async writeFailure(report) { deadlineEvents.push("failure"); deadlineFailure = report; },
  });
  const cancelDeadline = scheduleCleanupDeadline(deadlineCleanup, 10, () => "controlled phase", deadlineFinished);
  await deadlineDone;
  cancelDeadline();
  assert.deepEqual(deadlineEvents, ["browser", "server", "fixture", "failure"]);
  assert.match(deadlineFailure, /hard deadline during controlled phase/);
  await assert.rejects(access(deadlineFixture));
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
