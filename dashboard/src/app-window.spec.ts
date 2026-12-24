import { describe, it, expect, vi, afterEach } from "vitest";
import { inAppWindow } from "./app-window";
import { openAddress } from "./external-link";
import { guardLinks } from "./link-guard";
import { enterAppWindow } from "./app-window.testing";

let remove: (() => void) | undefined;
let leave: (() => void) | undefined;
afterEach(() => {
  remove?.();
  leave?.();
  remove = leave = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function server(status = 204) {
  const fetch = vi.fn().mockResolvedValue(new Response(status === 204 ? null : JSON.stringify({ error: "refused" }), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** Dispatches a mouse event on a fresh link with the address and reports what happened. */
function activate(href: string, type = "click", button = 0, handled = false) {
  const anchor = document.createElement("a");
  anchor.setAttribute("href", href);
  anchor.innerHTML = "<span>link</span>";
  if (handled) anchor.addEventListener("click", (event) => event.preventDefault());
  document.body.append(anchor);
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button });
  let prevented = false;
  // Runs after the guard, and keeps the test page from following the link.
  window.addEventListener(type, (seen) => {
    prevented = seen.defaultPrevented;
    seen.preventDefault();
  }, { once: true });
  anchor.firstElementChild!.dispatchEvent(event);
  return prevented;
}

describe("application window", () => {
  it("is told apart from a browser by the window library's page bridge", () => {
    expect(inAppWindow()).toBe(false);
    leave = enterAppWindow();
    expect(inAppWindow()).toBe(true);
  });

  it("opens an address in a new tab in a browser and through the server in the window", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const fetch = server();
    await openAddress("https://example.com/a");
    expect(open).toHaveBeenCalledExactlyOnceWith("https://example.com/a", "_blank", "noopener,noreferrer");
    expect(fetch).not.toHaveBeenCalled();

    leave = enterAppWindow();
    await openAddress("https://example.com/b");
    expect(open).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0][0]).toBe("/api/open-external");
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "same-origin", body: '{"url":"https://example.com/b"}' });
  });

  it("fails when the server refuses", async () => {
    leave = enterAppWindow();
    server(403);
    await expect(openAddress("https://example.com/")).rejects.toThrow("refused");
  });

  it("leaves every link alone in a browser", () => {
    const open = vi.fn();
    remove = guardLinks(document, open);
    for (const href of ["https://example.com/", "mailto:a@example.com", "/history"]) {
      expect(activate(href)).toBe(false);
      expect(activate(href, "auxclick", 1)).toBe(false);
      expect(activate(href, "contextmenu", 2)).toBe(false);
    }
    expect(open).not.toHaveBeenCalled();
  });

  it("sends outside web addresses to the default browser and never navigates", () => {
    leave = enterAppWindow();
    const open = vi.fn();
    remove = guardLinks(document, open);
    expect(activate("https://example.com/x")).toBe(true);
    expect(activate("http://example.com/y", "auxclick", 1)).toBe(true);
    expect(activate("//example.com/z")).toBe(true);
    expect(open.mock.calls.map((call) => call[0])).toEqual(["https://example.com/x", "http://example.com/y", "http://example.com/z"]);
  });

  it.each(["mailto:a@example.com", "file:///c:/x", "javascript:alert(1)", "ms-settings:", "design.md", "/history", "#part", "http://[", ""])(
    "does nothing for %s",
    (href) => {
      leave = enterAppWindow();
      const open = vi.fn();
      remove = guardLinks(document, open);
      expect(activate(href)).toBe(true);
      expect(activate(href, "auxclick", 1)).toBe(true);
      expect(open).not.toHaveBeenCalled();
    },
  );

  it("leaves a link that a component handled, and ignores the right button", () => {
    leave = enterAppWindow();
    const open = vi.fn();
    remove = guardLinks(document, open);
    activate("https://example.com/", "click", 0, true);
    expect(activate("https://example.com/", "auxclick", 2)).toBe(true);
    expect(activate("https://example.com/", "contextmenu", 2)).toBe(true);
    expect(open).not.toHaveBeenCalled();
  });

  it("refuses dropped links and files", () => {
    leave = enterAppWindow();
    remove = guardLinks(document, vi.fn());
    const drop = (types: string[], target: Element = document.body) => {
      document.body.append(target === document.body ? "" : target);
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", { value: { types } });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(drop(["text/uri-list"])).toBe(true);
    expect(drop(["Files"], document.createElement("textarea"))).toBe(true);
    expect(drop(["text/uri-list"], document.createElement("textarea"))).toBe(false);
    expect(drop(["text/plain"])).toBe(false);
  });

  it("stops guarding once removed", () => {
    leave = enterAppWindow();
    guardLinks(document, vi.fn())();
    expect(activate("#gone", "contextmenu", 2)).toBe(false);
  });
});
