import { vi } from "vitest";

/** Gives the test page the window library's page bridge, as in the application window. Returns the removal. */
export function enterAppWindow(): () => void {
  const before = Object.getOwnPropertyDescriptor(window, "external");
  Object.defineProperty(window, "external", { configurable: true, value: { sendMessage: () => {}, receiveMessage: () => {} } });
  return () => {
    if (before) Object.defineProperty(window, "external", before);
    else delete (window as unknown as { external?: unknown }).external;
  };
}

/**
 * The application window with a server that accepts every request: `opened` receives each request as `[path, body]`.
 * Returns the removal of the page bridge; the caller also calls `vi.unstubAllGlobals()`.
 */
export function enterRecordingAppWindow(opened: unknown[]): () => void {
  const leave = enterAppWindow();
  vi.stubGlobal("fetch", vi.fn().mockImplementation((path: string, init: RequestInit) => {
    opened.push([path, JSON.parse(init.body as string)]);
    return Promise.resolve(new Response(null, { status: 204 }));
  }));
  return leave;
}
