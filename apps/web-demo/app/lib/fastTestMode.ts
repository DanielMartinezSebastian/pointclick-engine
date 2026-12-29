/** Only the explicit URL switches the fast presentation on; it is not kept in the saved game. */
export function isFastTestMode(search = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("test") === "fast";
}
