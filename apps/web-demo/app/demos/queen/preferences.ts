// Cómo se ve la partida. Se recuerda aparte de las partidas guardadas.
import { webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { NO_SCREEN } from "../../components/screen-effect/screens";

export interface Preferences {
  /** La sala ocupa la ventana entera, en vez de verse entera como en el original. */
  fill: boolean;
  /** El marco de la vista original: el sencillo o un monitor antiguo. */
  frame: string;
  /** La pantalla antigua (components/screen-effect): cuál, de qué color y con qué intensidad. */
  screen: string; tint: string; strength: number;
  /** Sin nada que no sea del juego original (solo con ratón). */
  bare: boolean;
  /** Lo que se dice, también por escrito. Sin voces, se escribe siempre. */
  subtitles: boolean;
  /** Lo rápido que pasa el texto cuando no hay voz, de 0 a 1. */
  textSpeed: number;
  /** Ya se le ha explicado cómo se juega. */
  helped: boolean;
}
const KEY = "queen:view", DEFAULTS: Preferences = { fill: false, frame: "simple", ...NO_SCREEN, bare: false, subtitles: true, textSpeed: 0.5, helped: false }, listeners = new Set<() => void>();
let known: Preferences | null = null;

function stored(): Partial<Preferences> {
  try {
    const found = JSON.parse(webStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(found ?? {}).filter(([key, value]) => typeof value === typeof DEFAULTS[key as keyof Preferences]));
  } catch { return {}; }
}
export const preferences = (): Preferences => (known ??= { ...DEFAULTS, ...stored() });
export const serverPreferences = () => DEFAULTS;
export function prefer(change: Partial<Preferences>): void {
  known = { ...preferences(), ...change };
  try { webStorage.setItem(KEY, JSON.stringify(known)); } catch { /* sin almacenamiento, dura lo que la página */ }
  listeners.forEach((listener) => listener());
}
export const onPreferences = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
