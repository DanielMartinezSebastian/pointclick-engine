"use client";
// A game seen on the screen of a drawing: a room with an old monitor, that one comes closer to and steps back from. The drawing, and where its screen
// is, come from the game.
import { useCallback, useEffect, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from "react";

/** What a drawing measures, unless it says otherwise. */
const SCENE: [number, number] = [1672, 941];
/** How much of the case shows at the sides, above and below the screen: the rest of the room peeps in if it fits. */
const BEZEL = { x: 60, y: 55 }, WINDOW: [string, string] = ["100vw", "100dvh"];

/** The distance at which the picture covers the whole window, and the monitor is out of it. */
export const PANORAMIC = -1;

export interface MonitorDrawing {
  image: string;
  /** What the drawing measures (1672 x 941 by default). */
  size?: [number, number];
  /** [x, y, width, height] of the screen, in pixels of the drawing. */
  screen: [number, number, number, number];
}
export interface Monitor extends MonitorDrawing {
  /** The same room with more at the sides, for windows the other one does not fill. */
  wide?: MonitorDrawing;
  /** Pixel art: it is scaled up without smoothing. */
  pixel?: boolean;
}

/** How much of the drawing shows around the screen: from just the case (0) to the whole room (1). */
function bezelAt({ size = SCENE, screen: [, , w, h] }: Pick<MonitorDrawing, "size" | "screen">, distance: number) {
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
const onRoom = (changed: () => void) => { const query = matchMedia(ROOMY); query.addEventListener("change", changed); return () => query.removeEventListener("change", changed); };
const onWindow = (changed: () => void) => { window.addEventListener("resize", changed); return () => window.removeEventListener("resize", changed); };
/** Always the same object for the same monitor: whoever depends on it does not start again. */
const wider = new WeakMap<Monitor, Monitor>();
/** The drawing that suits a window of proportions `ratio` (width over height): the wide one, if the other does not fill it. */
export function monitorForWindow<T extends Monitor>(monitor: T, ratio: number, bezel = BEZEL): T {
  const { size = SCENE, screen: [x, , w, h], wide } = monitor, middle = x + w / 2;
  if (!wide || ratio * (h + 2 * bezel.y) <= 2 * Math.min(middle, size[0] - middle)) return monitor;
  if (!wider.has(monitor)) wider.set(monitor, { ...monitor, ...wide });
  return wider.get(monitor) as T;
}
/** The chosen monitor, with the drawing that suits this window; `null` where there is no room for one. */
export function useMonitorHere<T extends Monitor>(chosen: T | null): T | null {
  const roomy = useSyncExternalStore(onRoom, () => matchMedia(ROOMY).matches, () => false);
  const fitting = useSyncExternalStore(onWindow, () => chosen && monitorForWindow(chosen, window.innerWidth / window.innerHeight), () => chosen);
  return roomy ? fitting : null;
}
