import { inAppWindow } from "./app-window";

/**
 * In the application window, keeps every link that no component handled from leaving the dashboard: the window has no way back
 * and would open a second window for a new tab. An outside http(s) address goes to `open`; anything else does nothing.
 * In a browser tab the handlers do nothing. Returns the removal.
 */
export function guardLinks(target: Document, open: (url: string) => void): () => void {
  const link = (event: Event) => (event.target instanceof Element ? event.target.closest("a[href]") : null);
  const activate = (event: MouseEvent) => {
    if (!inAppWindow() || event.defaultPrevented) return;
    const anchor = link(event);
    if (!anchor) return;
    event.preventDefault();
    // The primary and the middle button follow a link; the others do not.
    if (event.button > 1) return;
    const url = outsideAddress(anchor.getAttribute("href"), target.baseURI);
    if (url) open(url);
  };
  // The web view's own menu offers to open a link in a new window.
  const menu = (event: Event) => {
    if (inAppWindow() && link(event)) event.preventDefault();
  };
  // A dropped link or file replaces the page.
  const drop = (event: DragEvent) => {
    const types = event.dataTransfer?.types;
    if (!inAppWindow() || event.defaultPrevented || !types) return;
    const editable = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if (types.includes("Files") || (!editable && types.includes("text/uri-list"))) event.preventDefault();
  };
  const listeners = [["click", activate], ["auxclick", activate], ["contextmenu", menu], ["dragover", drop], ["drop", drop]] as const;
  for (const [type, listener] of listeners) target.addEventListener(type, listener as EventListener);
  return () => {
    for (const [type, listener] of listeners) target.removeEventListener(type, listener as EventListener);
  };
}

function outsideAddress(href: string | null, base: string): string | null {
  if (!href) return null;
  try {
    const url = new URL(href, base);
    return (url.protocol === "http:" || url.protocol === "https:") && url.origin !== new URL(base).origin ? url.href : null;
  } catch {
    return null;
  }
}
