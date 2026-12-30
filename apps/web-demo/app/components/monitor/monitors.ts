// The old monitors a game can be seen on: the drawing behind it, and where its screen is. They come from `docs/design/renderer-presentation-layouts`
// (`layouts.json`), which measures the screens in pixels of the drawing. What is done with them is in `engine-ui`.
import { useMonitorHere, type Monitor as Room } from "@pointclick-engine/engine-ui";

export { monitorForWindow as forWindow, monitorStyle, PANORAMIC, useMonitorDistance } from "@pointclick-engine/engine-ui";
/** What a drawing measures, unless it says otherwise. */
export const SCENE: [number, number] = [1672, 941];

export type GameTheme = "bass" | "queen";
export interface Monitor extends Room {
  /** The game it takes after; it can be used with any. */
  theme?: GameTheme;
  names: Record<string, string>;
}
const at = (name: string) => `/assets/monitors/${name}.webp`;
export const MONITORS = {
  "day-pixel": { image: at("day-pixel"), screen: [458, 95, 755, 551], pixel: true, names: { es: "Estudio · píxel", en: "Study · pixel", fr: "Bureau · pixel", de: "Studierzimmer · Pixel", it: "Studio · pixel", pt: "Escritório · pixel", sv: "Arbetsrum · pixel" } },
  "night-pixel": { image: at("night-pixel"), screen: [440, 105, 792, 576], pixel: true, names: { es: "Noche · píxel", en: "Night · pixel", fr: "Nuit · pixel", de: "Nacht · Pixel", it: "Notte · pixel", pt: "Noite · pixel", sv: "Natt · pixel" } },
  "day-real": { image: at("day-real"), screen: [462, 104, 744, 564], names: { es: "Estudio · realista", en: "Study · realistic", fr: "Bureau · réaliste", de: "Studierzimmer · realistisch", it: "Studio · realistico", pt: "Escritório · realista", sv: "Arbetsrum · realistiskt" } },
  "night-real": { image: at("night-real"), screen: [455, 106, 762, 559], names: { es: "Noche · realista", en: "Night · realistic", fr: "Nuit · réaliste", de: "Nacht · realistisch", it: "Notte · realistico", pt: "Noite · realista", sv: "Natt · realistiskt" } },
  "bass-foundry-real": { image: at("bass-foundry-real"), size: [1561, 941], screen: [381, 107, 801, 589], wide: { image: at("bass-foundry-real-wide"), size: [1915, 821], screen: [548, 91, 823, 530] }, theme: "bass", names: { es: "Terminal industrial", en: "Industrial terminal", fr: "Terminal industriel", de: "Industrieterminal", it: "Terminale industriale", pt: "Terminal da fábrica", sv: "Industriterminal" } },
  "bass-workshop-pixel": { image: at("bass-workshop-pixel"), size: [1504, 941], screen: [324, 108, 857, 630], theme: "bass", pixel: true, names: { es: "Taller de reciclaje", en: "Recycling workshop", fr: "Atelier de recyclage", de: "Recyclingwerkstatt", it: "Officina di riciclaggio", pt: "Oficina de reciclagem", sv: "Återvinningsverkstad" } },
  "bass-skyline-pixel": { image: at("bass-skyline-pixel"), size: [1497, 941], screen: [318, 119, 861, 633], theme: "bass", pixel: true, names: { es: "Ciudad elevada", en: "City in the sky", fr: "Ville suspendue", de: "Hochstadt", it: "Città sospesa", pt: "Cidade suspensa", sv: "Höjdstaden" } },
  "queen-expedition-real": { image: at("queen-expedition-real"), size: [1541, 941], screen: [389, 97, 760, 559], theme: "queen", names: { es: "Mesa de expedición", en: "Expedition desk", fr: "Table d'expédition", de: "Expeditionstisch", it: "Tavolo da spedizione", pt: "Mesa de expedição", sv: "Expeditionsbordet" } },
  "queen-temple-pixel": { image: at("queen-temple-pixel"), size: [1639, 941], screen: [371, 134, 895, 658], wide: { image: at("queen-temple-pixel-wide"), size: [1915, 821], screen: [565, 113, 794, 561] }, theme: "queen", pixel: true, names: { es: "Templo en la selva", en: "Jungle temple", fr: "Temple dans la jungle", de: "Dschungeltempel", it: "Tempio nella giungla", pt: "Templo na selva", sv: "Djungeltemplet" } },
  "queen-cockpit-real": { image: at("queen-cockpit-real"), size: [1531, 941], screen: [294, 100, 942, 693], theme: "queen", names: { es: "Cabina del aviador", en: "Pilot's cockpit", fr: "Cockpit du pilote", de: "Pilotenkanzel", it: "Cabina del pilota", pt: "Cabine do piloto", sv: "Pilotens cockpit" } },
} satisfies Record<string, Monitor>;
export type MonitorId = keyof typeof MONITORS;
/** The usual frame. */
export const SIMPLE = "simple";
export type FrameId = MonitorId | typeof SIMPLE;
export const frameOf = (value: unknown): FrameId => (typeof value === "string" && value in MONITORS ? (value as MonitorId) : SIMPLE);

const TEXTS: Record<string, { frame: string; simple: string; distance: string }> = {
  es: { frame: "Marco", simple: "Sencillo", distance: "Alejarse" }, en: { frame: "Frame", simple: "Simple", distance: "Step back" }, fr: { frame: "Cadre", simple: "Simple", distance: "Recul" }, de: { frame: "Rahmen", simple: "Schlicht", distance: "Abstand" },
  it: { frame: "Cornice", simple: "Semplice", distance: "Distanza" }, pt: { frame: "Moldura", simple: "Simples", distance: "Afastar" }, sv: { frame: "Ram", simple: "Enkel", distance: "Avstånd" },
};
/** The label of the setting and its options, in one language: the general ones and that game's, and the chosen one even if it is another's. */
export function frameChoices(lang: string, game: GameTheme, chosen: FrameId = SIMPLE): { label: string; distance: string; options: { id: FrameId; label: string }[] } {
  const t = TEXTS[lang] ?? TEXTS.en!;
  return { label: t.frame, distance: t.distance, options: [{ id: SIMPLE, label: t.simple }, ...(Object.entries(MONITORS) as [MonitorId, Monitor][]).filter(([id, { theme }]) => !theme || theme === game || id === chosen).map(([id, { names }]) => ({ id, label: names[lang] ?? names.en! }))] };
}

/** The chosen monitor, if it fits here. */
export const useMonitor = (id: FrameId): Monitor | null => useMonitorHere<Monitor>(id === SIMPLE ? null : MONITORS[id]);
