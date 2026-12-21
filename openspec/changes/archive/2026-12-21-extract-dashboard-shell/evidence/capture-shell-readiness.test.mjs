import assert from "node:assert/strict";
import { apiPath, apiReadiness, createCaptureGate, initialDataApis, shouldWaitForThemeSave, trackApiLifecycle, waitForApiIdle } from "./capture-shell-readiness.mjs";

const gate = createCaptureGate();
let captureReleased = false;
void gate.pending.then(() => { captureReleased = true; });
await new Promise(resolve => setTimeout(resolve, 10));
assert.equal(captureReleased, false, "the intentional loading response remains held until the capture releases it");
gate.release();
await gate.pending;
assert.equal(captureReleased, true, "the held response is released after the loading surface is captured");

for (const state of ["startup-loading", "startup-error", "startup-unauthorized"]) {
  assert.equal(shouldWaitForThemeSave(state, true), false, `${state} applies theme without waiting for readiness-dependent persistence`);
}
assert.equal(shouldWaitForThemeSave("ongoing", true), true, "settled views still wait for the theme preference save");
assert.equal(shouldWaitForThemeSave("startup-loading", false), false, "an unchanged theme does not wait for a save");

const pendingPage = { events: new Map(), on(name, callback) { this.events.set(name, callback); } };
const tracker = trackApiLifecycle(pendingPage);
const timelineRequest = { url: () => "http://127.0.0.1:47963/api/timeline", method: () => "GET", failure: () => null };
pendingPage.events.get("request")(timelineRequest);
assert.equal(tracker.count("/api/timeline"), 0);
assert.equal(apiReadiness({ pendingCount: 1, completed: [], quietForMs: 500, requiredPaths: ["/api/timeline"] }), false,
  "a visible heading cannot make capture ready while its data request is in flight");
pendingPage.events.get("requestfinished")(timelineRequest);
assert.equal(tracker.count("/api/timeline"), 1);
assert.equal(apiReadiness({ pendingCount: 0, completed: ["/api/timeline"], quietForMs: 399, requiredPaths: ["/api/timeline"] }), false,
  "capture readiness requires the API quiet window after the final response");
assert.equal(apiReadiness({ pendingCount: 0, completed: ["/api/timeline"], quietForMs: 400, requiredPaths: ["/api/timeline"] }), true);
assert.equal(apiPath("http://127.0.0.1:47963/api/live/negotiate?negotiateVersion=1"), null,
  "deliberately held live negotiation requests must not block capture readiness");
assert.equal(apiPath("http://127.0.0.1:47963/api/catalog"), "/api/catalog");
assert(initialDataApis.includes("/api/reviews") && initialDataApis.includes("/api/ongoing/unlinked"));

const responsePage = { events: new Map(), on(name, callback) { this.events.set(name, callback); } };
trackApiLifecycle(responsePage);
const catalogRequest = { url: () => "http://127.0.0.1:47963/api/catalog", method: () => "GET", failure: () => null };
responsePage.events.get("request")(catalogRequest);
const waiting = waitForApiIdle(responsePage, { requiredPaths: ["/api/catalog"], timeoutMs: 1000, quietMs: 5 });
let settled = false;
void waiting.then(() => { settled = true; });
await new Promise(resolve => setTimeout(resolve, 20));
assert.equal(settled, false, "the readiness waiter must remain blocked while the catalog response is in flight");
responsePage.events.get("requestfinished")(catalogRequest);
await waiting;

console.log("Capture API readiness regression passed.");
