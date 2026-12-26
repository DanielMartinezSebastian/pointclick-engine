// Avisos de ayuda para quien juega con el dedo: qué dicen, cuándo toca cada uno y cuáles ya se han visto.
import { useSyncExternalStore } from "react";
import { localStorageAdapter } from "../../lib/platform-web";

/** Los básicos, en el orden en que salen al empezar; los demás salen cuando hacen falta. */
export const BASIC_HELP = ["touch", "use", "stick", "move", "names"] as const;
export type HelpId = (typeof BASIC_HELP)[number] | "bag" | "held" | "terminal" | "sheet" | "peek";

/** La fuente del juego no tiene paréntesis ni barras. */
export const HELP: Record<HelpId, string> = {
  touch: "Toca el suelo para andar y las cosas para mirarlas.",
  use: "Mantén el dedo quieto sobre algo para usarlo o hablar. Al cerrarse el anillo, ya está.",
  stick: "Con el mando de la derecha también andas. Empuja hacia una puerta y la cruzas.",
  move: "Arrastra para mover la vista. Con dos dedos la acercas o la alejas.",
  names: "Con la lupa, al tocar solo ves el nombre de cada cosa.",
  bag: "Toca un objeto para cogerlo. Mantenlo pulsado para mirarlo.",
  held: "Toca dónde quieres usarlo. Para juntarlo con otro, abre Objetos y tócalo. La X lo suelta.",
  terminal: "Toca los números para elegir. EXIT sale del terminal.",
  sheet: "Toca la ficha para cerrarla.",
  peek: "Toca para dejar de mirar.",
};

const KEY = "pointclick-bass:help";
interface HelpState { seen: ReadonlySet<HelpId>; /** Lo que pide la pantalla que hay abierta (un terminal, una ficha). */ offered: HelpId | null }
let state: HelpState = { seen: new Set(), offered: null };
const listeners = new Set<() => void>();
const set = (next: Partial<HelpState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const save = () => { try { localStorageAdapter.setItem(KEY, JSON.stringify([...state.seen])); } catch { /* Sin sitio: solo volverán a salir otro día. */ } };

let loaded = false;
export function loadBassHelp() {
  if (loaded) return;
  loaded = true;
  try {
    const seen: unknown = JSON.parse(localStorageAdapter.getItem(KEY) ?? "[]");
    if (Array.isArray(seen)) set({ seen: new Set(seen.filter((id): id is HelpId => typeof id === "string" && id in HELP)) });
  } catch { /* Ilegible: como si no se hubiera visto ninguno. */ }
}
/** Visto, cerrado o ya no hace falta: quien lo ha hecho sin ayuda no necesita que se lo cuenten. */
export function doneHelp(id: HelpId) {
  loadBassHelp();
  if (state.seen.has(id)) return;
  set({ seen: new Set([...state.seen, id]) });
  save();
}
export function offerHelp(id: HelpId | null) { if (state.offered !== id) set({ offered: id }); }
/** Vuelven a salir todos, desde el principio. */
export function resetHelp() { set({ seen: new Set() }); save(); }

const EMPTY: HelpState = { seen: new Set(), offered: null };
export const useBassHelp = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => EMPTY);
