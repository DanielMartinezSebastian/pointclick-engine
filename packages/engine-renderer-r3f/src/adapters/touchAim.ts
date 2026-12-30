import type { GameSceneHotspot } from "@pointclick-engine/engine-core";

/**
 * A finger's aim: it covers what it touches and misses small things. A tap close to something counts as a tap on it. There is no help with the mouse:
 * the pointer already says what is underneath.
 */

/** How big, across and up, something touched with a finger should be (CSS px). Whatever falls short gets the rest around it. */
export const TOUCH_TARGET_PX = 72;
/** The most that is added to each side. Nothing for what is already big: next to it, one wants to touch the floor. */
const MOST_PX = 24;

export interface AimRect { left: number; top: number; right: number; bottom: number }

/** A point inside the rectangle, close to the edge one comes in by. */
const inside = (value: number, from: number, to: number) => { const margin = Math.min(2, (to - from) / 2); return Math.max(from + margin, Math.min(to - margin, value)); };

/**
 * What was being aimed at: what is right underneath (the first of the list) or, if there is nothing, the closest of what is at hand. The smaller it
 * is, the more margin (`TOUCH_TARGET_PX`). `at` is the corrected point, already inside it. `null` if there is nothing near. Pure.
 */
export function aimAt([x, y]: readonly [number, number], rects: readonly AimRect[], size = TOUCH_TARGET_PX): { index: number; at: [number, number] } | null {
  /** How far outside it falls, relative to what is forgiven: from 1 on, that was not the target. */
  const miss = (distance: number, length: number) => (distance === 0 ? 0 : distance / Math.max(0.001, Math.min(MOST_PX, (size - length) / 2)));
  let best = -1, least = Number.POSITIVE_INFINITY;
  for (const [index, rect] of rects.entries()) {
    const dx = Math.max(rect.left - x, 0, x - rect.right), dy = Math.max(rect.top - y, 0, y - rect.bottom), away = Math.hypot(dx, dy);
    if (away === 0) return { index, at: [x, y] };
    if (away < least && Math.hypot(miss(dx, rect.right - rect.left), miss(dy, rect.bottom - rect.top)) < 1) { least = away; best = index; }
  }
  const rect = rects[best];
  return rect ? { index: best, at: [inside(x, rect.left, rect.right), inside(y, rect.top, rect.bottom)] } : null;
}

export type TouchAim = (x: number, y: number, target: EventTarget | null) => { x: number; y: number } | null;
const sceneAims = new Set<TouchAim>();
/** Each mounted viewport says what is in its scene, and only answers for its canvas. */
export function setSceneAim(aim: TouchAim): () => void {
  sceneAims.add(aim);
  return () => { sceneAims.delete(aim); };
}
/** What a finger at (x, y) of the window is aiming at in the scene: the corrected point, or `null` if there is nothing near. */
export const aimAtScene: TouchAim = (x, y, target) => { for (const aim of sceneAims) { const hit = aim(x, y, target); if (hit) return hit; } return null; };

/** Each mounted viewport says which hotspot is seen at a point of the page, exactly there. */
const sceneLooks = new Set<(x: number, y: number) => GameSceneHotspot | null>();
export function setSceneLook(look: (x: number, y: number) => GameSceneHotspot | null): () => void {
  sceneLooks.add(look);
  return () => { sceneLooks.delete(look); };
}
/** The hotspot at (x, y) of the window, or `null`. */
export function hotspotAt(x: number, y: number): GameSceneHotspot | null { for (const look of sceneLooks) { const hit = look(x, y); if (hit) return hit; } return null; }

/**
 * A click on the scene underneath something that covers it (a stick, a banner) at that point of the page, corrected to what is near. `false` if there
 * is nothing there. `secondary`: with the right button.
 */
export function clickScene(x: number, y: number, secondary = false): boolean {
  const canvas = document.elementsFromPoint(x, y).find((element) => element instanceof HTMLCanvasElement), aimed = canvas ? aimAtScene(x, y, canvas) : null;
  if (!canvas || !aimed) return false;
  const button = secondary ? 2 : 0, init = { bubbles: true, cancelable: true, composed: true, clientX: aimed.x, clientY: aimed.y, pointerId: 1, pointerType: "mouse", isPrimary: true };
  canvas.dispatchEvent(new PointerEvent("pointermove", init));
  canvas.dispatchEvent(new PointerEvent("pointerdown", { ...init, button, buttons: button || 1 }));
  canvas.dispatchEvent(new PointerEvent("pointerup", { ...init, button }));
  canvas.dispatchEvent(new MouseEvent(button ? "contextmenu" : "click", { ...init, button }));
  return true;
}
