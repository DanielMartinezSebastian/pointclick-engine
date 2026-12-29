// Los monitores antiguos en que se puede ver un juego: el dibujo de fondo y dónde tiene la pantalla.
// Vienen de `docs/design/renderer-presentation-layouts` (`layouts.json`), que mide las pantallas en píxeles del dibujo.
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from "react";

/** Lo que mide un dibujo, si no dice otra cosa. */
export const SCENE: [number, number] = [1672, 941];
/** Lo que se ve de carcasa a los lados y por arriba y abajo de la pantalla: el resto de la habitación asoma si cabe. */
const BEZEL = { x: 60, y: 55 }, WINDOW: [string, string] = ["100vw", "100dvh"];

export type GameTheme = "bass" | "queen";
interface Drawing {
  image: string;
  /** Lo que mide el dibujo. */
  size?: [number, number];
  /** [x, y, ancho, alto] de la pantalla, en píxeles del dibujo. */
  screen: [number, number, number, number];
}
export interface Monitor extends Drawing {
  /** El mismo ambiente con más habitación a los lados, para ventanas donde el otro no llega. */
  wide?: Drawing;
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
  "bass-foundry-real": { image: at("bass-foundry-real"), size: [1561, 941], screen: [381, 107, 801, 589], wide: { image: at("bass-foundry-real-wide"), size: [1915, 821], screen: [548, 91, 823, 530] }, theme: "bass", names: { es: "Terminal industrial", en: "Industrial terminal", fr: "Terminal industriel", de: "Industrieterminal", it: "Terminale industriale", pt: "Terminal da fábrica", sv: "Industriterminal" } },
  "bass-workshop-pixel": { image: at("bass-workshop-pixel"), size: [1504, 941], screen: [324, 108, 857, 630], theme: "bass", pixel: true, names: { es: "Taller de reciclaje", en: "Recycling workshop", fr: "Atelier de recyclage", de: "Recyclingwerkstatt", it: "Officina di riciclaggio", pt: "Oficina de reciclagem", sv: "Återvinningsverkstad" } },
  "bass-skyline-pixel": { image: at("bass-skyline-pixel"), size: [1497, 941], screen: [318, 119, 861, 633], theme: "bass", pixel: true, names: { es: "Ciudad elevada", en: "City in the sky", fr: "Ville suspendue", de: "Hochstadt", it: "Città sospesa", pt: "Cidade suspensa", sv: "Höjdstaden" } },
  "queen-expedition-real": { image: at("queen-expedition-real"), size: [1541, 941], screen: [389, 97, 760, 559], theme: "queen", names: { es: "Mesa de expedición", en: "Expedition desk", fr: "Table d'expédition", de: "Expeditionstisch", it: "Tavolo da spedizione", pt: "Mesa de expedição", sv: "Expeditionsbordet" } },
  "queen-temple-pixel": { image: at("queen-temple-pixel"), size: [1639, 941], screen: [371, 134, 895, 658], wide: { image: at("queen-temple-pixel-wide"), size: [1915, 821], screen: [565, 113, 794, 561] }, theme: "queen", pixel: true, names: { es: "Templo en la selva", en: "Jungle temple", fr: "Temple dans la jungle", de: "Dschungeltempel", it: "Tempio nella giungla", pt: "Templo na selva", sv: "Djungeltemplet" } },
  "queen-cockpit-real": { image: at("queen-cockpit-real"), size: [1531, 941], screen: [294, 100, 942, 693], theme: "queen", names: { es: "Cabina del aviador", en: "Pilot's cockpit", fr: "Cockpit du pilote", de: "Pilotenkanzel", it: "Cabina del pilota", pt: "Cabine do piloto", sv: "Pilotens cockpit" } },
} satisfies Record<string, Monitor>;
export type MonitorId = keyof typeof MONITORS;
/** El marco de siempre. */
export const SIMPLE = "simple";
export type FrameId = MonitorId | typeof SIMPLE;
export const frameOf = (value: unknown): FrameId => (typeof value === "string" && value in MONITORS ? (value as MonitorId) : SIMPLE);

const TEXTS: Record<string, { frame: string; simple: string; distance: string }> = {
  es: { frame: "Marco", simple: "Sencillo", distance: "Alejarse" }, en: { frame: "Frame", simple: "Simple", distance: "Step back" }, fr: { frame: "Cadre", simple: "Simple", distance: "Recul" }, de: { frame: "Rahmen", simple: "Schlicht", distance: "Abstand" },
  it: { frame: "Cornice", simple: "Semplice", distance: "Distanza" }, pt: { frame: "Moldura", simple: "Simples", distance: "Afastar" }, sv: { frame: "Ram", simple: "Enkel", distance: "Avstånd" },
};
/** El rótulo del ajuste y sus opciones, en un idioma: los generales y los de ese juego, y el elegido aunque sea de otro. */
export function frameChoices(lang: string, game: GameTheme, chosen: FrameId = SIMPLE): { label: string; distance: string; options: { id: FrameId; label: string }[] } {
  const t = TEXTS[lang] ?? TEXTS.en!;
  return { label: t.frame, distance: t.distance, options: [{ id: SIMPLE, label: t.simple }, ...(Object.entries(MONITORS) as [MonitorId, Monitor][]).filter(([id, { theme }]) => !theme || theme === game || id === chosen).map(([id, { names }]) => ({ id, label: names[lang] ?? names.en! }))] };
}

/** How much of the drawing shows around the screen: from just the case (0) to the whole room (1). */
function bezelAt({ size = SCENE, screen: [, , w, h] }: Pick<Drawing, "size" | "screen">, distance: number) {
  const mix = (near: number, far: number) => near + (Math.max(near, far) - near) * distance;
  return { x: mix(BEZEL.x, (size[0] - w) / 2), y: mix(BEZEL.y, (size[1] - h) / 2) };
}

/** Wheel notches from one end to the other, and how much of what is left is done on each frame. */
const WHEEL_SPAN = 900, EASE = 0.22, KEY_STEP = 0.15;
/** What keeps the wheel and the keys for itself: menus, lists and text fields. */
const BUSY = "[role=dialog], select, input, textarea, [data-page-cursor]";
/**
 * Stepping back from the monitor to see the room, or closer to the screen: the wheel, and + and -. The measures go straight into `page` on every
 * frame, without React; `save` gets the distance once it settles.
 */
export function useMonitorDistance(page: RefObject<HTMLElement | null>, monitor: Monitor | null, distance: number, save: (distance: number) => void) {
  const latest = useRef({ distance, save });
  useEffect(() => { latest.current = { distance, save }; });
  useEffect(() => {
    if (!monitor) return;
    let frame = 0, now = latest.current.distance, goal = now;
    const show = () => { for (const [name, value] of Object.entries(monitorStyle(monitor, { distance: now }))) page.current?.style.setProperty(name, String(value)); };
    const step = () => {
      now = Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * EASE;
      show();
      if (now !== goal) { frame = requestAnimationFrame(step); return; }
      frame = 0;
      latest.current.save(goal);
    };
    const go = (by: number) => { if (!frame) now = goal = latest.current.distance; goal = Math.max(0, Math.min(1, goal + by)); if (goal !== now && !frame) frame = requestAnimationFrame(step); };
    const busy = (target: EventTarget | null) => target instanceof Element && target.closest(BUSY) !== null;
    const onWheel = (e: WheelEvent) => { if (busy(e.target)) return; e.preventDefault(); go((e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1)) / WHEEL_SPAN); };
    const onKey = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || busy(e.target) || !["+", "-"].includes(e.key)) return; go(e.key === "-" ? KEY_STEP : -KEY_STEP); };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("wheel", onWheel); window.removeEventListener("keydown", onKey); };
  }, [monitor, page]);
}

/**
 * Medidas para la hoja de estilos: `--unit` es lo que mide un píxel del dibujo, y `--screen-w` y `--screen-h`, la pantalla. El dibujo se
 * acerca hasta que la carcasa llena la ventana, con la pantalla en el centro. `distance` (0 a 1) aleja, `bezel` fija cuánto se ve alrededor, y `room`, el hueco
 * que ocupa, si no es la ventana.
 */
export function monitorStyle({ size = SCENE, screen: [x, y, w, h] }: Monitor, { distance = 0, bezel = bezelAt({ size, screen: [x, y, w, h] }, distance), room = WINDOW }: { distance?: number; bezel?: { x: number; y: number }; room?: [string, string] } = {}): CSSProperties {
  return {
    "--unit": `min(${room[0]} / ${w + 2 * bezel.x}, ${room[1]} / ${h + 2 * bezel.y})`, "--screen-w": `calc(var(--unit) * ${w})`, "--screen-h": `calc(var(--unit) * ${h})`,
    "--scene-x": `calc(var(--unit) * ${-(x + w / 2)})`, "--scene-y": `calc(var(--unit) * ${-(y + h / 2)})`, "--scene-w": `calc(var(--unit) * ${size[0]})`, "--scene-h": `calc(var(--unit) * ${size[1]})`,
  } as CSSProperties;
}

/** Con el dedo o en una ventana pequeña el sitio es para el juego: no hay monitor. */
const ROOMY = "(pointer: fine) and (min-width: 1000px) and (min-height: 600px)";
const onResize = (changed: () => void) => { const query = matchMedia(ROOMY); query.addEventListener("change", changed); return () => query.removeEventListener("change", changed); };
const WIDER = new Map<Monitor, Monitor>(Object.values(MONITORS as Record<string, Monitor>).flatMap((monitor) => (monitor.wide ? [[monitor, { ...monitor, ...monitor.wide }]] : [])));
/** El dibujo que conviene en una ventana de proporción `ratio` (ancho entre alto): el ancho, si el otro no la llena. */
export function forWindow(monitor: Monitor, ratio: number, bezel = BEZEL): Monitor {
  const { size = SCENE, screen: [x, , w, h] } = monitor, middle = x + w / 2;
  return ratio * (h + 2 * bezel.y) <= 2 * Math.min(middle, size[0] - middle) ? monitor : WIDER.get(monitor) ?? monitor;
}
const onWindow = (changed: () => void) => { window.addEventListener("resize", changed); return () => window.removeEventListener("resize", changed); };
/** El monitor elegido, si aquí cabe. */
export function useMonitor(id: FrameId): Monitor | null {
  const roomy = useSyncExternalStore(onResize, () => matchMedia(ROOMY).matches, () => false), chosen: Monitor | null = id === SIMPLE ? null : MONITORS[id];
  const fitting = useSyncExternalStore(onWindow, () => chosen && forWindow(chosen, window.innerWidth / window.innerHeight), () => chosen);
  return roomy ? fitting : null;
}
