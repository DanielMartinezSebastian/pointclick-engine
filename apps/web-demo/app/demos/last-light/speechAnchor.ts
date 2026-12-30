// Where a line goes, and when: first the camera gets to whoever is going to speak and stays still; then the text comes out, and from then on it is fixed to them. If the camera
// moves, it goes with the room, and not with the screen.
import { useSyncExternalStore } from "react";

type Point = readonly [number, number];
/** What is seen, in the pixels of the picture. */
interface View { x: number; y: number; columns: number; rows: number }
export interface Placed { /** The middle and the foot of the text. */ at: [number, number]; width: number; /** Whether it can already be read. */ out: boolean }

/** The camera is still when what it looks at has not moved this many pixels in this long; and it is not waited for longer than this (ms). */
const STILL = 1, REST_MS = 260, PATIENCE_MS = 1900, /** From the edge of the picture. */ EDGE = 6;

/** Pure: whoever uses it asks on each frame. `place` works out the best place for the text with the camera where it is. */
export function createSpeechAnchor() {
  let resting: { at: Point; since: number } | null = null, line: { key: string; since: number; fixed: { off: Point; width: number } | null } | null = null;
  return (key: string | null, source: Point, view: View, place: () => { at: Point; width: number }, now = performance.now()): Placed | null => {
    // It keeps an eye on the camera also in silence: if it was already there, the line does not wait.
    const seen: Point = [source[0] - view.x, source[1] - view.y];
    if (!resting || Math.abs(seen[0] - resting.at[0]) > STILL || Math.abs(seen[1] - resting.at[1]) > STILL) resting = { at: seen, since: now };
    if (key === null) { line = null; return null; }
    if (line?.key !== key) line = { key, since: now, fixed: null };
    if (line.fixed) return { at: [source[0] + line.fixed.off[0], source[1] + line.fixed.off[1]], width: line.fixed.width, out: true };
    const { at, width } = place(), there = seen[0] >= EDGE && seen[0] <= view.columns - EDGE && now - resting.since >= REST_MS;
    if (there || now - line.since > PATIENCE_MS) line.fixed = { off: [at[0] - source[0], at[1] - source[1]], width };
    return { at: [at[0], at[1]], width, out: line.fixed !== null };
  };
}

/** The line that can already be read: until then, neither its time nor its voice begin. */
let cue: string | null = null;
const listeners = new Set<() => void>();
export function giveCue(next: string | null) { if (cue !== next) { cue = next; listeners.forEach((tell) => tell()); } }
export const useCue = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, () => cue, () => null);
