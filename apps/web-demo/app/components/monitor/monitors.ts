// Los monitores antiguos en que se puede ver un juego: el dibujo de fondo y dónde tiene la pantalla.
// Vienen de `docs/design/renderer-presentation-layouts` (`layouts.json`), que mide las pantallas en píxeles del dibujo.
import { useSyncExternalStore, type CSSProperties } from "react";

/** Lo que mide cada dibujo. */
export const SCENE: [number, number] = [1672, 941];
/** Lo que se ve de carcasa a los lados y por arriba y abajo de la pantalla: el resto de la habitación asoma si cabe. */
const BEZEL = { x: 60, y: 55 }, WINDOW: [string, string] = ["100vw", "100dvh"];

export type GameTheme = "bass" | "queen";
export interface Monitor {
  image: string;
  /** [x, y, ancho, alto] de la pantalla, en píxeles del dibujo. */
  screen: [number, number, number, number];
  /** Pixel art: se amplía sin suavizar. */
  pixel?: boolean;
  /** El juego en que se inspira; se puede usar con cualquiera. */
  theme?: GameTheme;
  names: Record<string, string>;
}
const at = (name: string) => `/assets/monitors/${name}.webp`;
export const MONITORS = {
  "day-pixel": { image: at("day-pixel"), screen: [458, 95, 755, 551], pixel: true, names: { es: "Estudio · píxel", en: "Study · pixel", fr: "Bureau · pixel", de: "Studierzimmer · Pixel", it: "Studio · pixel", pt: "Escritório · pixel", sv: "Arbetsrum · pixel" } },
  "night-pixel": { image: at("night-pixel"), screen: [440, 105, 792, 576], pixel: true, names: { es: "Noche · píxel", en: "Night · pixel", fr: "Nuit · pixel", de: "Nacht · Pixel", it: "Notte · pixel", pt: "Noite · pixel", sv: "Natt · pixel" } },
  "day-real": { image: at("day-real"), screen: [462, 104, 744, 564], names: { es: "Estudio · realista", en: "Study · realistic", fr: "Bureau · réaliste", de: "Studierzimmer · realistisch", it: "Studio · realistico", pt: "Escritório · realista", sv: "Arbetsrum · realistiskt" } },
  "night-real": { image: at("night-real"), screen: [455, 106, 762, 559], names: { es: "Noche · realista", en: "Night · realistic", fr: "Nuit · réaliste", de: "Nacht · realistisch", it: "Notte · realistico", pt: "Noite · realista", sv: "Natt · realistiskt" } },
  "bass-foundry-real": { image: at("bass-foundry-real"), screen: [385, 111, 904, 581], theme: "bass", names: { es: "Terminal industrial", en: "Industrial terminal", fr: "Terminal industriel", de: "Industrieterminal", it: "Terminale industriale", pt: "Terminal da fábrica", sv: "Industriterminal" } },
  "bass-workshop-pixel": { image: at("bass-workshop-pixel"), screen: [328, 112, 1017, 622], theme: "bass", pixel: true, names: { es: "Taller de reciclaje", en: "Recycling workshop", fr: "Atelier de recyclage", de: "Recyclingwerkstatt", it: "Officina di riciclaggio", pt: "Oficina de reciclagem", sv: "Återvinningsverkstad" } },
  "bass-skyline-pixel": { image: at("bass-skyline-pixel"), screen: [322, 123, 1028, 625], theme: "bass", pixel: true, names: { es: "Ciudad elevada", en: "City in the sky", fr: "Ville suspendue", de: "Hochstadt", it: "Città sospesa", pt: "Cidade suspensa", sv: "Höjdstaden" } },
  "queen-expedition-real": { image: at("queen-expedition-real"), screen: [393, 101, 883, 551], theme: "queen", names: { es: "Mesa de expedición", en: "Expedition desk", fr: "Table d'expédition", de: "Expeditionstisch", it: "Tavolo da spedizione", pt: "Mesa de expedição", sv: "Expeditionsbordet" } },
  "queen-temple-pixel": { image: at("queen-temple-pixel"), screen: [375, 138, 920, 650], theme: "queen", pixel: true, names: { es: "Templo en la selva", en: "Jungle temple", fr: "Temple dans la jungle", de: "Dschungeltempel", it: "Tempio nella giungla", pt: "Templo na selva", sv: "Djungeltemplet" } },
  "queen-cockpit-real": { image: at("queen-cockpit-real"), screen: [298, 104, 1075, 685], theme: "queen", names: { es: "Cabina del aviador", en: "Pilot's cockpit", fr: "Cockpit du pilote", de: "Pilotenkanzel", it: "Cabina del pilota", pt: "Cabine do piloto", sv: "Pilotens cockpit" } },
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
/** El rótulo del ajuste y sus opciones, en un idioma: los generales y los de ese juego, y el elegido aunque sea de otro. */
export function frameChoices(lang: string, game: GameTheme, chosen: FrameId = SIMPLE): { label: string; options: { id: FrameId; label: string }[] } {
  const t = TEXTS[lang] ?? TEXTS.en!;
  return { label: t.frame, options: [{ id: SIMPLE, label: t.simple }, ...(Object.entries(MONITORS) as [MonitorId, Monitor][]).filter(([id, { theme }]) => !theme || theme === game || id === chosen).map(([id, { names }]) => ({ id, label: names[lang] ?? names.en! }))] };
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
