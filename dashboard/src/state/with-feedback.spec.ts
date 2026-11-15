import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStore } from "./app-store";
import { copyToastMs } from "./with-feedback";

function clipboard(write: (text: string) => Promise<void>) {
  const writeText = vi.fn(write);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return writeText;
}

afterEach(() => {
  vi.useRealTimers();
  TestBed.resetTestingModule();
});

describe("withFeedback", () => {
  it("confirms a copy with the toast and clears a manual fallback that was open", async () => {
    const store = TestBed.inject(AppStore);
    const writeText = clipboard(() => Promise.reject(new Error("denied")));
    await store.copy("DEP-1", "Copy this ticket ID", "Ticket ID copied.");
    expect(store.manualCopy()).toEqual({ title: "Copy this ticket ID", text: "DEP-1", multiline: false });
    expect(store.copyToast()).toBe("");

    writeText.mockImplementation(() => Promise.resolve());
    await store.copy("DEP-1", "Copy this ticket ID", "Ticket ID copied.");
    expect(writeText).toHaveBeenLastCalledWith("DEP-1");
    expect(store.copyToast()).toBe("Ticket ID copied.");
    expect(store.manualCopy()).toBeNull();
  });

  it("offers the text for copying by hand when the clipboard is unavailable, until it is dismissed", async () => {
    const store = TestBed.inject(AppStore);
    clipboard(() => Promise.reject(new Error("denied")));
    await store.copy("a\nb", "Copy this Markdown", "Markdown copied.", true);
    expect(store.manualCopy()).toEqual({ title: "Copy this Markdown", text: "a\nb", multiline: true });
    store.dismissCopy();
    expect(store.manualCopy()).toBeNull();
  });

  it("expires the toast after three seconds, and a newer toast restarts the timer", async () => {
    vi.useFakeTimers();
    const store = TestBed.inject(AppStore);
    clipboard(() => Promise.resolve());
    await store.copy("one", "t", "First.");
    vi.advanceTimersByTime(copyToastMs - 1);
    expect(store.copyToast()).toBe("First.");
    await store.copy("two", "t", "Second.");
    vi.advanceTimersByTime(copyToastMs - 1);
    expect(store.copyToast()).toBe("Second.");
    vi.advanceTimersByTime(1);
    expect(store.copyToast()).toBe("");
  });

  it("clears the toast timer when the store is torn down", async () => {
    vi.useFakeTimers();
    const store = TestBed.inject(AppStore);
    clipboard(() => Promise.resolve());
    const before = vi.getTimerCount();
    await store.copy("one", "t", "Copied.");
    expect(vi.getTimerCount()).toBe(before + 1);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
    expect(store.copyToast()).toBe("Copied.");
  });

  it("sets and clears the notice", () => {
    const store = TestBed.inject(AppStore);
    store.notify("Something happened.");
    expect(store.notice()).toBe("Something happened.");
    store.clearNotice();
    expect(store.notice()).toBe("");
  });
});
