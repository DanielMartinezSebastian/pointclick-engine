// La página entera, sin el navegador alrededor. En un iPhone no se puede: allí no se ofrece.
import { useSyncExternalStore } from "react";

const onChange = (changed: () => void) => { document.addEventListener("fullscreenchange", changed); return () => document.removeEventListener("fullscreenchange", changed); };
const never = () => () => {};
type KeyboardLock = { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } };

export function useFullscreen(): { can: boolean; on: boolean } {
  const on = useSyncExternalStore(onChange, () => document.fullscreenElement !== null, () => false), can = useSyncExternalStore(never, () => Boolean(document.fullscreenEnabled), () => false);
  return { can, on };
}
/** Entra o sale. Va dentro `<main>`, que tiene también los menús y el puntero. */
export async function toggleFullscreen(): Promise<void> {
  const { keyboard } = navigator as Navigator & KeyboardLock;
  try {
    if (document.fullscreenElement) { keyboard?.unlock?.(); await document.exitFullscreen(); return; }
    await document.querySelector("main")?.requestFullscreen({ navigationUI: "hide" });
    // Donde se puede, Escape sigue siendo del juego (el diario, saltar escena); para salir se mantiene pulsada.
    await keyboard?.lock?.(["Escape"]);
  } catch { /* el navegador no quiere: se queda como estaba */ }
}
