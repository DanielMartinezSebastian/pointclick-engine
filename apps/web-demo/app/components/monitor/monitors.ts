// Los monitores antiguos en que se puede ver un juego: el dibujo de fondo y dónde tiene la pantalla.
// Vienen de `docs/design/renderer-presentation-layouts` (`layouts.json`), que mide las pantallas en píxeles del dibujo.
import { useSyncExternalStore, type CSSProperties } from "react";

/** Lo que mide cada dibujo. */
export const SCENE: [number, number] = [1672, 941];
/** Lo que se ve de carcasa a los lados y por arriba y abajo de la pantalla: el resto de la habitación asoma si cabe. */
const BEZEL = { x: 60, y: 55 }, WINDOW: [string, string] = ["100vw", "100dvh"];

export interface Monitor {
  image: string;
  /** [x, y, ancho, alto] de la pantalla, en píxeles del dibujo. */
  screen: [number, number, number, number];
  /** Pixel art: se amplía sin suavizar. */
  pixel?: boolean;
  names: Record<string, string>;
}
const at = (name: string) => `/assets/monitors/${name}.webp`;
export const MONITORS = {
  "day-pixel": { image: at("day-pixel"), screen: [458, 95, 755, 551], pixel: true, names: { es: "Estudio · píxel", en: "Study · pixel", fr: "Bureau · pixel", de: "Studierzimmer · Pixel", it: "Studio · pixel", pt: "Escritório · pixel", sv: "Arbetsrum · pixel" } },
  "night-pixel": { image: at("night-pixel"), screen: [440, 105, 792, 576], pixel: true, names: { es: "Noche · píxel", en: "Night · pixel", fr: "Nuit · pixel", de: "Nacht · Pixel", it: "Notte · pixel", pt: "Noite · pixel", sv: "Natt · pixel" } },
  "day-real": { image: at("day-real"), screen: [462, 104, 744, 564], names: { es: "Estudio · realista", en: "Study · realistic", fr: "Bureau · réaliste", de: "Studierzimmer · realistisch", it: "Studio · realistico", pt: "Escritório · realista", sv: "Arbetsrum · realistiskt" } },
  "night-real": { image: at("night-real"), screen: [455, 106, 762, 559], names: { es: "Noche · realista", en: "Night · realistic", fr: "Nuit · réaliste", de: "Nacht · realistisch", it: "Notte · realistico", pt: "Noite · realista", sv: "Natt · realistiskt" } },
} satisfies Record<string, Monitor>;
export type MonitorId = keyof typeof MONITORS;
/** El marco de siempre. */
export const SIMPLE = "simple";
export type FrameId = MonitorId | typeof SIMPLE;
export const frameOf = (value: unknown): FrameId => (typeof value === "string" && value in MONITORS ? (value as MonitorId) : SIMPLE);

const TEXTS: Record<string, { frame: string; simple: string }> = {
  es: { frame: "Marco", simple: "Sencillo" }, en: { frame: "Frame", simple: "Simple" }, fr: { frame: "Cadre", simple: "Simple" }, de: { frame: "Rahmen", simple: "Schlicht" },
  it: { frame: "Cornice", simple: "Semplice" }, pt: { frame: "Moldura", simple: "Simples" }, sv: { frame: "Ram", simple: "Enkel" },
};
/** El rótulo del ajuste y sus opciones, en un idioma. */
export function frameChoices(lang: string): { label: string; options: { id: FrameId; label: string }[] } {
  const t = TEXTS[lang] ?? TEXTS.en!;
  return { label: t.frame, options: [{ id: SIMPLE, label: t.simple }, ...(Object.entries(MONITORS) as [MonitorId, Monitor][]).map(([id, { names }]) => ({ id, label: names[lang] ?? names.en! }))] };
}

/**
 * Medidas para la hoja de estilos: `--unit` es lo que mide un píxel del dibujo, y `--screen-w` y `--screen-h`, la pantalla. El dibujo se
 * acerca hasta que la carcasa llena la ventana, con la pantalla en el centro. `bezel` cambia cuánto se ve alrededor, y `room`, el hueco
 * que ocupa, si no es la ventana.
 */
export function monitorStyle({ screen: [x, y, w, h] }: Monitor, { bezel = BEZEL, room = WINDOW }: { bezel?: { x: number; y: number }; room?: [string, string] } = {}): CSSProperties {
  return {
    "--unit": `min(${room[0]} / ${w + 2 * bezel.x}, ${room[1]} / ${h + 2 * bezel.y})`, "--screen-w": `calc(var(--unit) * ${w})`, "--screen-h": `calc(var(--unit) * ${h})`,
    "--scene-x": `calc(var(--unit) * ${-(x + w / 2)})`, "--scene-y": `calc(var(--unit) * ${-(y + h / 2)})`, "--scene-w": `calc(var(--unit) * ${SCENE[0]})`, "--scene-h": `calc(var(--unit) * ${SCENE[1]})`,
  } as CSSProperties;
}

/** Con el dedo o en una ventana pequeña el sitio es para el juego: no hay monitor. */
const ROOMY = "(pointer: fine) and (min-width: 1000px) and (min-height: 600px)";
const onResize = (changed: () => void) => { const query = matchMedia(ROOMY); query.addEventListener("change", changed); return () => query.removeEventListener("change", changed); };
/** El monitor elegido, si aquí cabe. */
export function useMonitor(id: FrameId): Monitor | null {
  const roomy = useSyncExternalStore(onResize, () => matchMedia(ROOMY).matches, () => false);
  return roomy && id !== SIMPLE ? MONITORS[id] : null;
}
