// The old monitors a game can be seen on: the drawing behind it, and where its screen is. They come from `docs/design/renderer-presentation-layouts`
// (`layouts.json`), which measures the screens in pixels of the drawing.
import { useCallback, useEffect, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from "react";

/** What a drawing measures, unless it says otherwise. */
export const SCENE: [number, number] = [1672, 941];
/** How much of the case shows at the sides, above and below the screen: the rest of the room peeps in if it fits. */
const BEZEL = { x: 60, y: 55 }, WINDOW: [string, string] = ["100vw", "100dvh"];

/** The distance at which the picture covers the whole window, and the monitor is out of it. */
export const PANORAMIC = -1;

export type GameTheme = "bass" | "queen";
interface Drawing {
  image: string;
  /** What the drawing measures. */
  size?: [number, number];
  /** [x, y, width, height] of the screen, in pixels of the drawing. */
  screen: [number, number, number, number];
}
export interface Monitor extends Drawing {
  /** The same setting with more room at the sides, for windows the other one does not fill. */
  wide?: Drawing;
  /** Pixel art: it is scaled up without smoothing. */
  pixel?: boolean;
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

/** How much of the drawing shows around the screen: from just the case (0) to the whole room (1). */
function bezelAt({ size = SCENE, screen: [, , w, h] }: Pick<Drawing, "size" | "screen">, distance: number) {
  const mix = (near: number, far: number) => near + (Math.max(near, far) - near) * distance;
  return { x: mix(BEZEL.x, (size[0] - w) / 2), y: mix(BEZEL.y, (size[1] - h) / 2) };
}

/** Wheel notches from one end to the other, and how much of what is left is done on each frame. */
const WHEEL_SPAN = 900, EASE = 0.22, /** On its own. */ SLOW = 0.05, KEY_STEP = 0.15;
/** What keeps the wheel and the keys for itself: menus, lists and text fields. */
const BUSY = "[role=dialog], select, input, textarea, [data-page-cursor]";
/** Whether it is inside something that has more to show below or above: there, the wheel is for it. */
const scrolls = (target: Element) => { for (let el: Element | null = target; el; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true; return false; };

/**
 * Stepping back from the monitor to see the room, or closer to the screen: the wheel, and + and -. The measures go straight into `page` on every
 * frame, without React; `save` gets the distance once it settles. `nearest`: how close one can get, down to `PANORAMIC`. `free`: what looks like a menu
 * and lets the wheel through. It returns how to go somewhere else unhurriedly, to show it: whoever turns the wheel takes over.
 */
export function useMonitorDistance(page: RefObject<HTMLElement | null>, monitor: Monitor | null, distance: number, save: (distance: number) => void, { nearest = 0, free, cover }: { nearest?: number; free?: string; cover?: boolean } = {}): (to: number) => void {
  const travel = useRef<((to: number) => void) | null>(null);
  const latest = useRef({ distance, save });
  useEffect(() => { latest.current = { distance, save }; });
  useEffect(() => {
    if (!monitor) return;
    let frame = 0, now = latest.current.distance, goal = now, ease = EASE, last = 0;
    const show = () => { for (const [name, value] of Object.entries(monitorStyle(monitor, { distance: now, cover }))) page.current?.style.setProperty(name, String(value)); };
    const step = (time: number) => {
      // By the clock, not by the frames: the same on a slow computer and on a fast screen.
      const frames = last ? Math.min(12, (time - last) / (1000 / 60)) : 1; last = time;
      now = Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * (1 - (1 - ease) ** frames);
      show();
      if (now !== goal) { frame = requestAnimationFrame(step); return; }
      frame = last = 0;
      latest.current.save(goal);
    };
    const go = (by: number) => { ease = EASE; if (!frame) now = goal = latest.current.distance; goal = Math.max(nearest, Math.min(1, goal + by)); if (goal !== now && !frame) frame = requestAnimationFrame(step); };
    travel.current = (to) => { if (!frame) now = latest.current.distance; ease = SLOW; goal = to; if (goal !== now && !frame) frame = requestAnimationFrame(step); };
    const busy = (target: EventTarget | null) => target instanceof Element && target.closest(BUSY) !== null && !(free && target.closest(free) && !target.closest("select, input, textarea") && !scrolls(target));
    const onWheel = (e: WheelEvent) => { if (busy(e.target)) return; e.preventDefault(); go((e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1)) / WHEEL_SPAN); };
    const onKey = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || busy(e.target) || !["+", "-"].includes(e.key)) return; go(e.key === "-" ? KEY_STEP : -KEY_STEP); };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => { travel.current = null; cancelAnimationFrame(frame); window.removeEventListener("wheel", onWheel); window.removeEventListener("keydown", onKey); };
  }, [monitor, page, nearest, free, cover]);
  return useCallback((to) => travel.current?.(to), []);
}

/**
 * Measures for the style sheet: `--unit` is what a pixel of the drawing measures, and `--screen-w` and `--screen-h`, the screen. The drawing comes
 * closer until the case fills the window, with the screen in the middle. `distance` (0 to 1) steps back; below 0 it comes even closer, until at
 * `PANORAMIC` the screen covers the window from side to side and there is no monitor left. `bezel` sets how much shows around it, and `room`, the
 * space it takes, if it is not the window. With `cover`, from however far, the drawing reaches the four edges of the window: the screen leaves the
 * middle as much as it takes (`--shift-x` and `--shift-y`, for whoever is centred on it).
 */
export function monitorStyle({ size = SCENE, screen: [x, y, w, h] }: Monitor, { distance = 0, bezel = bezelAt({ size, screen: [x, y, w, h] }, Math.max(0, distance)), room = WINDOW, cover = false }: { distance?: number; bezel?: { x: number; y: number }; room?: [string, string]; cover?: boolean } = {}): CSSProperties {
  const close = Math.min(1, Math.max(0, -distance)), fitted = `min(${room[0]} / ${w + 2 * bezel.x}, ${room[1]} / ${h + 2 * bezel.y})`;
  // As large as the window asks for, if the whole screen can still be seen.
  const unit = cover ? `max(${fitted}, min(max(${room[0]} / ${size[0]}, ${room[1]} / ${size[1]}), ${room[0]} / ${w}, ${room[1]} / ${h}))` : fitted;
  const shift = (length: string, middle: number, whole: number) => (cover ? `clamp(${length} / 2 - var(--unit) * ${whole - middle}, 0px, var(--unit) * ${middle} - ${length} / 2)` : "0px");
  // Closer than the case, the screen is never larger than the window: what does not fit is not part of the picture.
  const upTo = (most: string, length: string) => (close ? `min(${most}, ${length})` : length);
  return {
    "--unit": close ? `calc(${unit} * ${1 - close} + max(${room[0]} / ${w}, ${room[1]} / ${h}) * ${close})` : unit, "--screen-w": upTo(room[0], `calc(var(--unit) * ${w})`), "--screen-h": upTo(room[1], `calc(var(--unit) * ${h})`),
    "--shift-x": shift(room[0], x + w / 2, size[0]), "--shift-y": shift(room[1], y + h / 2, size[1]),
    "--scene-x": `calc(var(--unit) * ${-(x + w / 2)})`, "--scene-y": `calc(var(--unit) * ${-(y + h / 2)})`, "--scene-w": `calc(var(--unit) * ${size[0]})`, "--scene-h": `calc(var(--unit) * ${size[1]})`,
  } as CSSProperties;
}

/** With a finger or in a small window the space is for the game: there is no monitor. */
const ROOMY = "(pointer: fine) and (min-width: 1000px) and (min-height: 600px)";
const onResize = (changed: () => void) => { const query = matchMedia(ROOMY); query.addEventListener("change", changed); return () => query.removeEventListener("change", changed); };
const WIDER = new Map<Monitor, Monitor>(Object.values(MONITORS as Record<string, Monitor>).flatMap((monitor) => (monitor.wide ? [[monitor, { ...monitor, ...monitor.wide }]] : [])));
/** The drawing that suits a window of proportions `ratio` (width over height): the wide one, if the other does not fill it. */
export function forWindow(monitor: Monitor, ratio: number, bezel = BEZEL): Monitor {
  const { size = SCENE, screen: [x, , w, h] } = monitor, middle = x + w / 2;
  return ratio * (h + 2 * bezel.y) <= 2 * Math.min(middle, size[0] - middle) ? monitor : WIDER.get(monitor) ?? monitor;
}
const onWindow = (changed: () => void) => { window.addEventListener("resize", changed); return () => window.removeEventListener("resize", changed); };
/** The chosen monitor, if it fits here. */
export function useMonitor(id: FrameId): Monitor | null {
  const roomy = useSyncExternalStore(onResize, () => matchMedia(ROOMY).matches, () => false), chosen: Monitor | null = id === SIMPLE ? null : MONITORS[id];
  const fitting = useSyncExternalStore(onWindow, () => chosen && forWindow(chosen, window.innerWidth / window.innerHeight), () => chosen);
  return roomy ? fitting : null;
}
