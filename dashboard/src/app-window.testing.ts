/** Gives the test page the window library's page bridge, as in the application window. Returns the removal. */
export function enterAppWindow(): () => void {
  const before = Object.getOwnPropertyDescriptor(window, "external");
  Object.defineProperty(window, "external", { configurable: true, value: { sendMessage: () => {}, receiveMessage: () => {} } });
  return () => {
    if (before) Object.defineProperty(window, "external", before);
    else delete (window as unknown as { external?: unknown }).external;
  };
}
