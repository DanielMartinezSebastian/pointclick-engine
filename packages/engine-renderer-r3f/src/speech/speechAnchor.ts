type Point = readonly [number, number];
/** What is seen: its corner and its size. */
export interface SpeechView { x: number; y: number; columns: number; rows: number }
export interface SpeechAnchored { /** The middle and the foot of the text. */ at: [number, number]; width: number; /** Whether it can already be read. */ out: boolean }
export interface SpeechAnchorOptions {
  /** The camera is still when whoever speaks has not moved more than this on the screen… 1 by default. */
  still?: number;
  /** …for this long (ms). 260 by default. */
  restMs?: number;
  /** It is not waited for longer than this (ms). 1900 by default. */
  patienceMs?: number;
  /** How far from the edge of the picture whoever speaks has to be. 6 by default. */
  edge?: number;
}

/**
 * Where a text of your own goes, and when: first the camera gets to whoever is going to speak and stays still; then the text comes out, and from then on it is fixed to
 * them. If the camera moves, the text goes with the room and not with the screen.
 *
 * Ask on each frame, also in silence (with a `null` key): if the camera was already there, the text does not wait. `key` tells one line from the next, `source` is where
 * whoever speaks is and `place` works out the best place with the camera where it is (`placeSpeech`, `keepSpeechInSight`). Everything in the same unit.
 */
export function createSpeechAnchor({ still = 1, restMs = 260, patienceMs = 1900, edge = 6 }: SpeechAnchorOptions = {}) {
  let resting: { at: Point; since: number } | null = null, line: { key: string; since: number; fixed: { off: Point; width: number } | null } | null = null;
  return (key: string | null, source: Point, view: SpeechView, place: () => { at: Point; width: number }, now = performance.now()): SpeechAnchored | null => {
    const seen: Point = [source[0] - view.x, source[1] - view.y];
    if (!resting || Math.abs(seen[0] - resting.at[0]) > still || Math.abs(seen[1] - resting.at[1]) > still) resting = { at: seen, since: now };
    if (key === null) { line = null; return null; }
    if (line?.key !== key) line = { key, since: now, fixed: null };
    if (line.fixed) return { at: [source[0] + line.fixed.off[0], source[1] + line.fixed.off[1]], width: line.fixed.width, out: true };
    const { at, width } = place(), there = seen[0] >= edge && seen[0] <= view.columns - edge && now - resting.since >= restMs;
    if (there || now - line.since > patienceMs) line.fixed = { off: [at[0] - source[0], at[1] - source[1]], width };
    return { at: [at[0], at[1]], width, out: line.fixed !== null };
  };
}
