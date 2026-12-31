// The frames of an animation in the order and for the time that whoever paints wants, whatever its model or its sheet brings. Pure.
import type { Settings } from "../pixel/settings";

/** A frame that is seen: which one of those that are drawn, its own name (what is painted belongs to it) and for how many times. */
export interface Beat { of: number; key: string; hold: number }
/** By animation and how many frames are drawn of it (`walk/8`). Without one, each frame once and in its order. */
export type Timeline = Readonly<Record<string, readonly Beat[]>>;
export const LONGEST_HOLD = 60, MOST_BEATS = 128, MOST_FPS = 30;
type Timed = { settings: Pick<Settings, "clip" | "frames">; timeline?: Timeline };

const nameOf = ({ settings: { clip, frames } }: Timed) => `${clip}/${frames}`;
const plain = (count: number): Beat[] => Array.from({ length: Math.max(1, count) }, (_, of) => ({ of, key: String(of), hold: 1 }));
export const beatsOf = (piece: Timed): readonly Beat[] => { const own = piece.timeline?.[nameOf(piece)]; return own?.length ? own : plain(piece.settings.frames); };
export const beatAt = (piece: Timed, index: number): Beat => { const own = piece.timeline?.[nameOf(piece)]; return own?.[index] ?? { of: index, key: String(index), hold: 1 }; };
/** With that order for the animation that is seen. If it is the usual one, it is not written. */
export function withBeats(piece: Timed, beats: readonly Beat[]): Timeline | undefined {
  const { [nameOf(piece)]: _, ...rest } = piece.timeline ?? {}, usual = beats.length === piece.settings.frames && beats.every(({ of, key, hold }, i) => of === i && key === String(i) && hold === 1);
  const made = usual ? rest : { ...rest, [nameOf(piece)]: beats }; return Object.keys(made).length ? made : undefined;
}
/** Another one after that one, with a name that no other has. */
export function repeated(beats: readonly Beat[], index: number, taken: ReadonlySet<string> = new Set()): { beats: Beat[]; key: string } {
  const one = beats[index]!, known = new Set([...beats.map(({ key }) => key), ...taken]); let n = 1; while (known.has(`${one.of}c${n}`)) n++; const key = `${one.of}c${n}`;
  return { key, beats: [...beats.slice(0, index + 1), { ...one, key }, ...beats.slice(index + 1)] };
}
export function moved(beats: readonly Beat[], from: number, to: number): Beat[] { const out = [...beats], [one] = out.splice(from, 1); out.splice(to, 0, one!); return out; }
/** The one that is seen after so many times, going round. */
export function beatAfter(holds: readonly number[], times: number): number {
  const whole = holds.reduce((sum, n) => sum + n, 0); let left = whole ? ((times % whole) + whole) % whole : 0;
  for (const [i, hold] of holds.entries()) { if (left < hold) return i; left -= hold; } return 0;
}

/** Milliseconds for each frame, as so many frames per second and how many of them each one lasts: the game goes at a whole number of them, and this is the one that best tells all. */
export function timed(ms: readonly number[]): { fps: number; holds: number[] } {
  const clean = ms.map((n) => Math.max(10, n)); let best = { fps: 1, holds: clean.map(() => 1) }, least = Infinity;
  for (let fps = 1; fps <= MOST_FPS; fps++) {
    const holds = clean.map((n) => Math.max(1, Math.min(LONGEST_HOLD, Math.round((n * fps) / 1000)))), off = clean.reduce((sum, n, i) => sum + Math.abs((holds[i]! * 1000) / fps - n) / n, 0) / clean.length;
    // As well told by fewer, fewer.
    if (off < least - 0.02) { least = off; best = { fps, holds }; }
  }
  return best;
}
