import { api } from "./api";
import { inAppWindow } from "./app-window";

/**
 * Opens an outside http(s) address: in a browser, in a new tab without handing over the opener; in the application window,
 * which would open a second window of its own, through the server in the default browser.
 */
export function openAddress(url: string): Promise<void> {
  if (inAppWindow()) return api<void>("open-external", { url });
  window.open(url, "_blank", "noopener,noreferrer");
  return Promise.resolve();
}

/** The one explicit external navigation of a link. */
export function openExternal(event: Event, url: string): Promise<void> {
  event.preventDefault();
  return openAddress(url);
}
