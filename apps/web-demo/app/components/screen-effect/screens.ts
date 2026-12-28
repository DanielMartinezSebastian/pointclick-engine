// Cómo se vería el juego en una pantalla de su época: tipo de pantalla, color del fósforo e intensidad. Puro: solo hace las cuentas.

export const SCREENS = ["off", "monitor", "tv", "lcd"] as const;
export type ScreenId = (typeof SCREENS)[number];
export const TINTS = ["color", "green", "amber", "white"] as const;
export type TintId = (typeof TINTS)[number];
export interface ScreenChoice { screen: ScreenId; tint: TintId; /** De 0 a 1. */ strength: number }
export const NO_SCREEN: ScreenChoice = { screen: "off", tint: "color", strength: 0.5 };

const one = <T extends string>(list: readonly T[], value: unknown, fallback: T) => (list.includes(value as T) ? (value as T) : fallback);
/** Lo guardado, o lo de siempre donde no valga. */
export const screenChoice = ({ screen, tint, strength }: { screen?: unknown; tint?: unknown; strength?: unknown }): ScreenChoice => ({
  screen: one(SCREENS, screen, NO_SCREEN.screen), tint: one(TINTS, tint, NO_SCREEN.tint),
  strength: typeof strength === "number" && strength >= 0 && strength <= 1 ? strength : NO_SCREEN.strength,
});

/** Lo que hace cada pantalla con la intensidad al máximo. Lo que oscurecen las líneas y la rejilla se compensa con `light`. */
interface Kind {
  /** Cuánto cambian el brillo, el contraste y la saturación, y lo que se corre la imagen (px). */
  light: number; contrast: number; colour: number; blur: number;
  /** Opacidad de las líneas (entre filas), de la rejilla de colores, de los bordes oscuros, del resplandor y del reflejo del cristal. */
  lines: number; mask: number; shade: number; glow: number; gloss: number;
  /** Radio de las esquinas, en tantos por ciento del ancho. */
  corner: number;
}
const KINDS: Record<Exclude<ScreenId, "off">, Kind> = {
  monitor: { light: 0.8, contrast: 0.12, colour: 0.15, blur: 0.35, lines: 0.6, mask: 0.38, shade: 0.55, glow: 0.4, gloss: 0.5, corner: 2.2 },
  tv: { light: 1.05, contrast: 0.18, colour: 0.45, blur: 1.1, lines: 0.75, mask: 0.55, shade: 0.85, glow: 0.6, gloss: 0.8, corner: 5 },
  lcd: { light: 0.2, contrast: -0.22, colour: -0.4, blur: 0, lines: 0.5, mask: 0.5, shade: 0.12, glow: 0, gloss: 0.25, corner: 0 },
};
/** Un fósforo de color deja pasar menos luz que el blanco: se compensa, sea cual sea la intensidad. */
const PHOSPHOR_LIGHT = 0.3;
/** Color del fósforo de una pantalla de un solo color. */
const PHOSPHOR: Record<Exclude<TintId, "color">, string> = { green: "#4dff7c", amber: "#ffb437", white: "#e4ecff" };

export interface ScreenLook {
  /** `backdrop-filter` de la imagen entera. */
  filter: string;
  phosphor: string | null;
  lines: number; mask: number; shade: number; glow: number; gloss: number; corner: number;
}
export function screenLook({ screen, tint, strength }: ScreenChoice): ScreenLook | null {
  if (screen === "off") return null;
  const kind = KINDS[screen], mono = tint !== "color", part = (most: number) => Number((most * strength).toFixed(3));
  const filter = [
    ...(kind.blur && strength ? [`blur(${part(kind.blur)}px)`] : []), ...(mono ? ["grayscale(1)"] : [`saturate(${1 + part(kind.colour)})`]),
    `contrast(${1 + part(kind.contrast)})`, `brightness(${Number((1 + part(kind.light) + (mono ? PHOSPHOR_LIGHT : 0)).toFixed(3))})`,
  ].join(" ");
  // Una pantalla de un solo color no tiene rejilla de colores; la de cristal líquido, sí, y es su cuadrícula.
  return { filter, phosphor: mono ? PHOSPHOR[tint] : null, lines: part(kind.lines), mask: mono && screen !== "lcd" ? 0 : part(kind.mask), shade: part(kind.shade), glow: part(kind.glow), gloss: part(kind.gloss), corner: part(kind.corner) };
}

/** Lo mínimo que mide una línea para que se distinga, en píxeles de la pantalla. */
const FINEST = 3;
/** Alto de cada línea en px CSS, siempre un número entero de píxeles de la pantalla: si no, salen bandas. */
export const lineHeight = (height: number, rows: number, dpr: number) => Math.max(FINEST, Math.round((height * dpr) / rows)) / dpr;

interface Texts { screen: string; screens: Record<ScreenId, string>; tint: string; tints: Record<TintId, string>; strength: string }
const TEXTS: Record<string, Texts> = {
  es: { screen: "Pantalla", screens: { off: "Actual", monitor: "Monitor de tubo", tv: "Televisor antiguo", lcd: "Portátil antiguo" }, tint: "Color", tints: { color: "Natural", green: "Fósforo verde", amber: "Fósforo ámbar", white: "Blanco y negro" }, strength: "Intensidad" },
  en: { screen: "Screen", screens: { off: "Modern", monitor: "CRT monitor", tv: "Old television", lcd: "Old laptop" }, tint: "Colour", tints: { color: "Natural", green: "Green phosphor", amber: "Amber phosphor", white: "Black and white" }, strength: "Strength" },
  fr: { screen: "Écran", screens: { off: "Actuel", monitor: "Moniteur cathodique", tv: "Vieux téléviseur", lcd: "Vieux portable" }, tint: "Couleur", tints: { color: "Naturelle", green: "Phosphore vert", amber: "Phosphore ambre", white: "Noir et blanc" }, strength: "Intensité" },
  de: { screen: "Bildschirm", screens: { off: "Modern", monitor: "Röhrenmonitor", tv: "Alter Fernseher", lcd: "Alter Laptop" }, tint: "Farbe", tints: { color: "Natürlich", green: "Grüner Phosphor", amber: "Bernstein", white: "Schwarzweiß" }, strength: "Stärke" },
  it: { screen: "Schermo", screens: { off: "Attuale", monitor: "Monitor a tubo", tv: "Vecchio televisore", lcd: "Vecchio portatile" }, tint: "Colore", tints: { color: "Naturale", green: "Fosforo verde", amber: "Fosforo ambra", white: "Bianco e nero" }, strength: "Intensità" },
  pt: { screen: "Ecrã", screens: { off: "Atual", monitor: "Monitor de tubo", tv: "Televisor antigo", lcd: "Portátil antigo" }, tint: "Cor", tints: { color: "Natural", green: "Fósforo verde", amber: "Fósforo âmbar", white: "Preto e branco" }, strength: "Intensidade" },
  sv: { screen: "Skärm", screens: { off: "Modern", monitor: "Bildrörsskärm", tv: "Gammal tv", lcd: "Gammal bärbar" }, tint: "Färg", tints: { color: "Naturlig", green: "Grön fosfor", amber: "Bärnsten", white: "Svartvit" }, strength: "Styrka" },
};
/** Los rótulos y las opciones de los tres ajustes, en un idioma. */
export function screenTexts(lang: string) {
  const t = TEXTS[lang] ?? TEXTS.en!;
  return { screen: t.screen, screens: SCREENS.map((id) => ({ id, label: t.screens[id] })), tint: t.tint, tints: TINTS.map((id) => ({ id, label: t.tints[id] })), strength: t.strength };
}
