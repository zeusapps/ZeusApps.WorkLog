import { expect, type Locator } from "@playwright/test";

/**
 * Waits until a list shows the new result of a filter, refresh or live update.
 *
 * The previous result stays rendered until the new query returns, so a strict-mode assertion or a click that follows
 * an input change can land on a stale row and fail at once instead of retrying. The wait is on the new result's row
 * count, not on time: a view that never updates still fails this expectation.
 */
export async function expectFreshRows(rows: Locator, expectedCount: number) {
  await expect(rows, `expected ${expectedCount} row(s) of the new result; the previous result may still be shown`).toHaveCount(expectedCount);
}
