/**
 * Whether this page runs in WorkLog's application window rather than a browser tab. The window library gives the pages of its
 * window a message bridge on `window.external`; a browser has no such members. The server cannot tell, because a browser tab
 * can be open on the same dashboard as the window.
 */
export function inAppWindow(): boolean {
  const bridge = (window as unknown as { external?: { sendMessage?: unknown; receiveMessage?: unknown } }).external;
  return typeof bridge?.sendMessage === "function" && typeof bridge.receiveMessage === "function";
}
