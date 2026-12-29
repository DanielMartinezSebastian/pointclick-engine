// How the game would look on a screen of its time: the kind of screen, the colour of the phosphor and how strong it is. Pure: it only does the sums.

export const SCREENS = ["off", "monitor", "tv", "vhs", "film", "lcd"] as const;
export type ScreenId = (typeof SCREENS)[number];
export const TINTS = ["color", "green", "amber", "white"] as const;
export type TintId = (typeof TINTS)[number];
export interface ScreenChoice {
  screen: ScreenId;
  tint: TintId;
  /** From 0 to 1. */
  strength: number;
  /** Snow, bars, scratches, the tube warming up. `true` by default; someone who asks their system for less motion never sees it. */
  moving?: boolean;
}
export const NO_SCREEN: Required<ScreenChoice> = { screen: "off", tint: "color", strength: 0.5, moving: true };

const one = <T extends string>(list: readonly T[], value: unknown, fallback: T) => (list.includes(value as T) ? (value as T) : fallback);
/** What was saved, or the usual where it is no good. */
export const screenChoice = ({ screen, tint, strength, moving }: { screen?: unknown; tint?: unknown; strength?: unknown; moving?: unknown }): Required<ScreenChoice> => ({
  screen: one(SCREENS, screen, NO_SCREEN.screen), tint: one(TINTS, tint, NO_SCREEN.tint),
  strength: typeof strength === "number" && strength >= 0 && strength <= 1 ? strength : NO_SCREEN.strength,
  moving: typeof moving === "boolean" ? moving : NO_SCREEN.moving,
});

/** What the shader paints on top (`ScreenShader`). From 0 to 1, except `crawl`: lines per second. */
export interface ScreenMotion {
  /** Dark between rows, dark towards the edges and reflections in the glass: they show without motion too. */
  lines: number; shade: number; gloss: number;
  /** Snow, the slow bar of the mains, the tube breathing and the rows creeping down. */
  noise: number; hum: number; flicker: number; crawl: number;
  /** Bands of a worn tape, and scratches and dust on a film. */
  tracking: number; film: number;
  /** How much a change of scene shakes the signal. */
  pulse: number;
  /** It switches on with a line that opens. */
  power: boolean;
}
/** What each screen does at full strength. `light` makes up for what the lines and the grille darken. */
interface Kind extends ScreenMotion {
  /** How much brightness, contrast and saturation change, and how far the picture smears (px). */
  light: number; contrast: number; colour: number; blur: number;
  /** Opacity of the colour grille and of the glow. */
  mask: number; glow: number;
  /** Radius of the corners, in per cent of the width. */
  corner: number;
}
const STILL = { noise: 0, hum: 0, flicker: 0, crawl: 0, tracking: 0, film: 0, pulse: 0, power: false };
const KINDS: Record<Exclude<ScreenId, "off">, Kind> = {
  monitor: { ...STILL, light: 0.8, contrast: 0.12, colour: 0.15, blur: 0.35, lines: 0.6, mask: 0.38, shade: 0.55, glow: 0.4, gloss: 0.6, corner: 2.2, noise: 0.12, hum: 0.55, flicker: 0.6, pulse: 0.5, power: true },
  tv: { ...STILL, light: 1.05, contrast: 0.18, colour: 0.45, blur: 1.1, lines: 0.75, mask: 0.55, shade: 0.85, glow: 0.6, gloss: 1, corner: 5, noise: 0.45, hum: 1, flicker: 1, crawl: 0.6, pulse: 1, power: true },
  vhs: { ...STILL, light: 0.7, contrast: 0.1, colour: 0.6, blur: 1.4, lines: 0.5, mask: 0.3, shade: 0.6, glow: 0.55, gloss: 0.5, corner: 4, noise: 0.7, hum: 0.6, flicker: 0.7, crawl: 0.6, tracking: 1, pulse: 1, power: true },
  film: { ...STILL, light: 0.1, contrast: 0.22, colour: -0.35, blur: 0.5, lines: 0, mask: 0, shade: 0.35, glow: 0.3, gloss: 0, corner: 1.2, noise: 0.55, flicker: 1, film: 1, pulse: 0.35 },
  lcd: { ...STILL, light: 0.2, contrast: -0.22, colour: -0.4, blur: 0, lines: 0.5, mask: 0.5, shade: 0.12, glow: 0, gloss: 0.4, corner: 0 },
};
/** A coloured phosphor lets less light through than a white one: this makes up for it, whatever the strength. */
const PHOSPHOR_LIGHT = 0.3;
/** Colour of the phosphor of a screen with only one. */
const PHOSPHOR: Record<Exclude<TintId, "color">, string> = { green: "#4dff7c", amber: "#ffb437", white: "#e4ecff" };

export interface ScreenLook {
  /** `backdrop-filter` for the whole picture. */
  filter: string;
  phosphor: string | null;
  mask: number; glow: number; corner: number;
  motion: ScreenMotion;
}
export function screenLook({ screen, tint, strength }: ScreenChoice): ScreenLook | null {
  if (screen === "off") return null;
  const kind = KINDS[screen], mono = tint !== "color", part = (most: number) => Number((most * strength).toFixed(3));
  const filter = [
    ...(kind.blur && strength ? [`blur(${part(kind.blur)}px)`] : []), ...(mono ? ["grayscale(1)"] : [`saturate(${1 + part(kind.colour)})`]),
    `contrast(${1 + part(kind.contrast)})`, `brightness(${Number((1 + part(kind.light) + (mono ? PHOSPHOR_LIGHT : 0)).toFixed(3))})`,
  ].join(" ");
  const { lines, shade, gloss, noise, hum, flicker, crawl, tracking, film, pulse, power } = kind;
  return {
    filter, phosphor: mono ? PHOSPHOR[tint] : null, glow: part(kind.glow), corner: part(kind.corner),
    // A screen with one colour has no colour grille; a liquid crystal one does, and it is its grid.
    mask: mono && screen !== "lcd" ? 0 : part(kind.mask),
    motion: { lines: part(lines), shade: part(shade), gloss: part(gloss), noise: part(noise), hum: part(hum), flicker: part(flicker), crawl, tracking: part(tracking), film: part(film), pulse: part(pulse), power },
  };
}

/** The least a line can measure and still be told apart, in pixels of the screen. */
const FINEST = 3;
/** Height of each line in CSS px, always a whole number of pixels of the screen: otherwise bands appear. */
export const lineHeight = (height: number, rows: number, dpr: number) => Math.max(FINEST, Math.round((height * dpr) / rows)) / dpr;

interface Texts { screen: string; screens: Record<ScreenId, string>; tint: string; tints: Record<TintId, string>; strength: string; moving: string }
const TEXTS: Record<string, Texts> = {
  es: { screen: "Pantalla", screens: { off: "Actual", monitor: "Monitor de tubo", tv: "Televisor antiguo", vhs: "Cinta de vídeo", film: "Proyector de cine", lcd: "Portátil antiguo" }, tint: "Color", tints: { color: "Natural", green: "Fósforo verde", amber: "Fósforo ámbar", white: "Blanco y negro" }, strength: "Intensidad", moving: "Imagen viva" },
  en: { screen: "Screen", screens: { off: "Modern", monitor: "CRT monitor", tv: "Old television", vhs: "Video tape", film: "Film projector", lcd: "Old laptop" }, tint: "Colour", tints: { color: "Natural", green: "Green phosphor", amber: "Amber phosphor", white: "Black and white" }, strength: "Strength", moving: "Living picture" },
  fr: { screen: "Écran", screens: { off: "Actuel", monitor: "Moniteur cathodique", tv: "Vieux téléviseur", vhs: "Cassette vidéo", film: "Projecteur de cinéma", lcd: "Vieux portable" }, tint: "Couleur", tints: { color: "Naturelle", green: "Phosphore vert", amber: "Phosphore ambre", white: "Noir et blanc" }, strength: "Intensité", moving: "Image vivante" },
  de: { screen: "Bildschirm", screens: { off: "Modern", monitor: "Röhrenmonitor", tv: "Alter Fernseher", vhs: "Videokassette", film: "Filmprojektor", lcd: "Alter Laptop" }, tint: "Farbe", tints: { color: "Natürlich", green: "Grüner Phosphor", amber: "Bernstein", white: "Schwarzweiß" }, strength: "Stärke", moving: "Lebendiges Bild" },
  it: { screen: "Schermo", screens: { off: "Attuale", monitor: "Monitor a tubo", tv: "Vecchio televisore", vhs: "Videocassetta", film: "Proiettore", lcd: "Vecchio portatile" }, tint: "Colore", tints: { color: "Naturale", green: "Fosforo verde", amber: "Fosforo ambra", white: "Bianco e nero" }, strength: "Intensità", moving: "Immagine viva" },
  pt: { screen: "Ecrã", screens: { off: "Atual", monitor: "Monitor de tubo", tv: "Televisor antigo", vhs: "Cassete de vídeo", film: "Projetor de cinema", lcd: "Portátil antigo" }, tint: "Cor", tints: { color: "Natural", green: "Fósforo verde", amber: "Fósforo âmbar", white: "Preto e branco" }, strength: "Intensidade", moving: "Imagem viva" },
  sv: { screen: "Skärm", screens: { off: "Modern", monitor: "Bildrörsskärm", tv: "Gammal tv", vhs: "Videoband", film: "Filmprojektor", lcd: "Gammal bärbar" }, tint: "Färg", tints: { color: "Naturlig", green: "Grön fosfor", amber: "Bärnsten", white: "Svartvit" }, strength: "Styrka", moving: "Levande bild" },
};
/** The labels and the options of the settings, in a language. */
export function screenTexts(lang: string) {
  const t = TEXTS[lang] ?? TEXTS.en!;
  return { screen: t.screen, screens: SCREENS.map((id) => ({ id, label: t.screens[id] })), tint: t.tint, tints: TINTS.map((id) => ({ id, label: t.tints[id] })), strength: t.strength, moving: t.moving };
}
