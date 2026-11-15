/** The one explicit external navigation: opens an http(s) address in a new tab without handing over the opener. */
export function openExternal(event: Event, url: string) {
  event.preventDefault();
  window.open(url, "_blank", "noopener,noreferrer");
}
