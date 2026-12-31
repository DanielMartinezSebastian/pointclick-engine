import { chance } from "./chance";

export interface IdleTiming { weight: number; durationMs: number }

/** Random fidgeting, independent of the renderer; `random` returns a value in [0, 1). */
export function createIdleScheduler(variants: readonly IdleTiming[], pause: readonly [number, number], random = chance) {
  if (pause.some((n) => !Number.isFinite(n) || n < 0) || pause[1] < pause[0]
    || variants.some((v) => !Number.isFinite(v.weight) || v.weight < 0 || !Number.isFinite(v.durationMs) || v.durationMs <= 0)) {
    throw new Error("Idle: invalid weights, durations or pauses");
  }
  const total = variants.reduce((sum, v) => sum + v.weight, 0);
  let clip: number | null = null;
  let remaining: number | null = null;
  const wait = () => pause[0] + random() * (pause[1] - pause[0]);
  return {
    /** Speech, movement or an action drops the gesture and starts the pause again. */
    advance(deltaMs: number, active = true): number | null {
      if (!active || total <= 0) { clip = null; remaining = null; return null; }
      if (remaining === null) remaining = wait();
      remaining -= Math.max(0, deltaMs);
      if (remaining <= 0) {
        if (clip !== null) { clip = null; remaining = wait(); }
        else {
          let pick = random() * total;
          clip = variants.findIndex((v) => { pick -= v.weight; return v.weight > 0 && pick < 0; });
          remaining = variants[clip]!.durationMs;
        }
      }
      return clip;
    },
  };
}
