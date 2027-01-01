// What is done with one of the frames of an animation: it is repeated, moved, taken away or kept for longer. The editor of a game and the sprite lab do the same. Pure.
import { done, failed, type Result } from "../result";
import { frameCopied, type Layers } from "./layers";
import { frameOf, type Seen } from "./paint";
import { beatsOf, LONGEST_HOLD, moved, MOST_BEATS, repeated, withBeats, type Beat, type Timeline } from "./timeline";

export type FrameChange = { repeat: true } | { remove: true } | { hold: number } | { to: number };
/** Its new order, what is painted in it, and where that frame is now. A repeated one is painted apart from the first. */
export function frameChanged(piece: Pick<Seen, "settings" | "timeline">, paint: Layers | undefined, index: number, what: FrameChange): Result<{ timeline: Timeline | undefined; paint: Layers | undefined; frame: number; frames: number }> {
  const beats = beatsOf(piece); let next: readonly Beat[], at = index, layers = paint; if (!Number.isInteger(index) || index < 0 || index >= beats.length) return failed("no-such-frame", `There is no frame ${String(index)}.`, `It has ${beats.length}, from 0.`);
  if ("repeat" in what) {
    if (beats.length >= MOST_BEATS) return failed("too-many", `An animation has up to ${MOST_BEATS} frames.`); const made = repeated(beats, index, new Set((layers ?? []).flatMap(({ pixels }) => Object.values(pixels).flatMap((frames) => Object.keys(frames).map((name) => name.split("#").pop()!))))); next = made.beats; at = index + 1;
    if (layers) layers = frameCopied(layers, frameOf(piece, index), frameOf({ settings: piece.settings, timeline: withBeats(piece, next) }, at));
  } else if ("remove" in what) { if (beats.length < 2) return failed("only-one", "It is the only frame that it has."); next = beats.filter((_, i) => i !== index); at = Math.min(index, next.length - 1); }
  else if ("hold" in what) { if (!Number.isInteger(what.hold) || what.hold < 1 || what.hold > LONGEST_HOLD) return failed("bad-value", `A frame lasts from 1 to ${LONGEST_HOLD} times.`); next = beats.map((beat, i) => (i === index ? { ...beat, hold: what.hold } : beat)); }
  else { if (!Number.isInteger(what.to) || what.to < 0 || what.to >= beats.length) return failed("bad-value", `Its places go from 0 to ${beats.length - 1}.`); next = moved(beats, index, what.to); at = what.to; }
  return done({ timeline: withBeats(piece, next), paint: layers, frame: at, frames: next.length });
}
