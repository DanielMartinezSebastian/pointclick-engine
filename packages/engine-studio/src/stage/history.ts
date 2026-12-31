// What has been done to each piece, step by step: any of them can be gone back to, without touching the rest. Pure.
import { DEFAULTS } from "../pixel/settings";
import { asLayers } from "../paint/layers";
import type { Piece } from "./stage";

/** What a step keeps: where it stands and how it is drawn. Its name, its group and whether it is hidden are not part of it. */
const LOOK = ["x", "y", "depthRow", "height", "angle", "lit", "settings", "paint", "timeline", "roomColours"] as const;
export type PieceLook = Pick<Piece, (typeof LOOK)[number]>;
export interface Step { /** What changed: `angle`, `paint`, `settings.outline`… None, how it came. */ keys: readonly string[]; /** When, in milliseconds. */ at: number; look: PieceLook; /** The one that was given to it, to find it again. */ name?: string }
/** `at`: the step where it is now. Those after it are still there until something else is done. */
export interface History { steps: readonly Step[]; at: number }

export const MOST_STEPS = 100;
/** Whatever is not said is told too, so that going back takes away what came later. */
export const lookOf = (piece: PieceLook): PieceLook => Object.fromEntries(LOOK.map((key) => [key, piece[key]])) as unknown as PieceLook;
const same = (a: PieceLook, b: PieceLook) => LOOK.every((key) => a[key] === b[key] || (key === "lit" && Boolean(a.lit) === Boolean(b.lit)));
/** What is different between two looks. */
export function changed(before: PieceLook, after: PieceLook): string[] {
  return LOOK.flatMap((key) => (before[key] === after[key] ? [] : key === "settings" ? (Object.keys(after.settings) as (keyof Piece["settings"])[]).filter((one) => before.settings[one] !== after.settings[one]).map((one) => `settings.${one}`) : [key]));
}

/** One step more. `merge`: it goes on with the last one (something that is being dragged). */
export function noted(history: History | undefined, piece: Piece, merge: boolean, at = Date.now()): History {
  const look = lookOf(piece); if (!history?.steps.length) return { steps: [{ keys: [], at, look }], at: 0 };
  const now = history.steps[history.at]!, before = history.steps[history.at - 1]; if (same(now.look, look)) return history;
  if (merge && before && !now.name) { const steps = history.steps.slice(0, history.at); return { steps: [...steps, { keys: changed(before.look, look), at, look }], at: steps.length }; }
  const steps = [...history.steps.slice(0, history.at + 1), { keys: changed(now.look, look), at, look }];
  // How it came and those with a name are never forgotten.
  while (steps.length > MOST_STEPS) { const old = steps.findIndex(({ name }, i) => i > 0 && !name); if (old < 0 || old === steps.length - 1) break; steps.splice(old, 1); }
  return { steps, at: steps.length - 1 };
}
/** After undoing in the whole editor, a piece may be at another of its steps. */
export function followed(history: History, piece: Piece): History {
  if (same(history.steps[history.at]!.look, piece)) return history;
  for (let i = history.steps.length - 1; i >= 0; i--) if (same(history.steps[i]!.look, piece)) return { ...history, at: i }; return history;
}
export function named(history: History, step: number, name: string): History {
  return { ...history, steps: history.steps.map(({ name: old, ...one }, i) => (i === step ? { ...one, ...(name ? { name } : {}) } : { ...one, ...(old ? { name: old } : {}) })) };
}
/** As it was saved, for the piece that has just been opened: what is the same is the same object again. */
export function revived(history: History | undefined, piece: Piece): History | undefined {
  if (!Array.isArray(history?.steps) || !history.steps.length || !history.steps[history.at]) return undefined;
  const known = new Map<string, unknown>([[JSON.stringify(piece.settings), piece.settings], ...(piece.paint ? [[JSON.stringify(piece.paint), piece.paint] as const] : []), ...(piece.timeline ? [[JSON.stringify(piece.timeline), piece.timeline] as const] : [])]), one = <T>(value: T): T => { const key = JSON.stringify(value); if (!known.has(key)) known.set(key, value); return known.get(key) as T; };
  return followed({ at: history.at, steps: history.steps.map((step) => ({ ...step, look: lookOf({ ...step.look, settings: one({ ...DEFAULTS, ...step.look.settings }), paint: one(asLayers(step.look.paint)), ...(step.look.timeline ? { timeline: one(step.look.timeline) } : {}) }) })) }, piece);
}
