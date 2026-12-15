/** Solo la URL explícita activa la presentación rápida; no se persiste en la partida. */
export function isFastTestMode(search = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("test") === "fast";
}
