import { scoped } from "@pointclick-engine/engine-core/advanced";

/** How a body gets going and how it stops (`ground.momentum`): seconds from still to walking, and back. Running takes longer, as it is faster. */
export interface Momentum { start: number; stop: number }

/** So close to a stop, it is one. In parts of the walking speed. */
export const AT_REST = 0.22;
/** While there is somewhere to get to, it never goes slower than this. */
const CREEP = 0.2;
/** What it may brake over the usual: to follow the curve that ends at its place, and while it is still running. */
const HARD = 1.6;

export interface GaitStep {
  /** World units per second: how fast it goes, how fast it would like to (0, to stop), and how fast it walks. */
  now: number; want: number; walk: number;
  /** What is left to where it is going: it slows down in time to stop there. */
  left?: number;
  momentum: Momentum; delta: number;
}
/** How fast it goes after `delta` seconds. Pure. */
export function gaitAfter({ now, want, walk, left, momentum, delta }: GaitStep): number {
  const up = walk / Math.max(0.01, momentum.start), down = walk / Math.max(0.01, momentum.stop), goal = left === undefined ? want : Math.min(want, Math.max(walk * CREEP, Math.sqrt(2 * down * Math.max(0, left))));
  return goal > now ? Math.min(goal, now + up * delta) : Math.max(goal, now - down * (left === undefined && now <= walk ? 1 : HARD) * delta);
}

/** How fast who is played goes, and whether they are in a hurry to get where they were sent: whoever moves them, a click or a script, goes on from there. */
export const gaitOf = scoped(() => ({ speed: 0, hurry: false }));
