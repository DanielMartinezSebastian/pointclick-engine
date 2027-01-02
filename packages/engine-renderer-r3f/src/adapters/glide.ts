/** What a drag leaves behind when the finger lifts: the view goes on by itself, and slows down. Pure: times in ms, distances in px. */

/** The last stretch of the gesture is the one that counts: a finger that stops before lifting leaves nothing. */
const RECENT_MS = 90, STILL_MS = 50;
/** Slower than `LEAST` (px/ms) it was a careful drag, not a flick; faster than `MOST`, nobody follows it with their eyes. */
const LEAST = 0.18, MOST = 4.5;
/** How long it takes to slow down (to a third), and when it has stopped. */
const SLOWS_MS = 340, STOPPED = 0.02;
/** Faster than this, touching it is stopping it, and not choosing what is underneath. */
const CAUGHT = 0.25;

export interface Glide {
  /** The finger has moved that much. */
  moved(dx: number, dy: number, now: number): void;
  /** It has lifted: whether the view goes on. What was left of a flick the same way is added, so several in a row go further and further. */
  released(now: number): boolean;
  /** How much it moves in that time; `null`, it has stopped. */
  step(ms: number): [number, number] | null;
  /** A finger has landed: it stops. Whether it was going fast enough for that to be all that the finger wanted. */
  caught(): boolean;
  stop(): void;
}

export function createGlide(): Glide {
  let samples: { at: number; dx: number; dy: number }[] = [], speed: [number, number] = [0, 0], left: [number, number] = [0, 0], going = false;
  return {
    moved(dx, dy, now) { samples.push({ at: now, dx, dy }); while (samples.length && now - samples[0]!.at > RECENT_MS) samples.shift(); },
    released(now) {
      const recent = samples.filter(({ at }) => now - at <= RECENT_MS), last = recent[recent.length - 1]; samples = []; going = false;
      const carried = left; left = [0, 0]; if (!last || recent.length < 2 || now - last.at > STILL_MS) return false;
      // The first one tells when it began, not how far it had gone by then.
      const ms = Math.max(8, last.at - recent[0]!.at), sum = recent.slice(1).reduce<[number, number]>(([x, y], { dx, dy }) => [x + dx, y + dy], [0, 0]); let [x, y] = [sum[0] / ms, sum[1] / ms];
      if (Math.hypot(x, y) < LEAST) return false;
      const along = (x * carried[0] + y * carried[1]) / (Math.hypot(x, y) * (Math.hypot(...carried) || 1)); if (along > 0.7) { x += carried[0]; y += carried[1]; }
      const brake = Math.min(1, MOST / Math.hypot(x, y)); speed = [x * brake, y * brake]; going = true; return true;
    },
    step(ms) {
      if (!going) return null; const keep = Math.exp(-Math.max(0, ms) / SLOWS_MS), reach = SLOWS_MS * (1 - keep), moved: [number, number] = [speed[0] * reach, speed[1] * reach];
      speed = [speed[0] * keep, speed[1] * keep]; if (Math.hypot(...speed) < STOPPED) going = false; return moved;
    },
    caught() { const fast = going && Math.hypot(...speed) > CAUGHT; left = going ? speed : [0, 0]; going = false; return fast; },
    stop() { going = false; samples = []; left = [0, 0]; },
  };
}
