export interface IdleTiming { weight: number; durationMs: number }

/** Reposo aleatorio independiente del renderer; `random` devuelve un valor en [0, 1). */
export function createIdleScheduler(variants: readonly IdleTiming[], pause: readonly [number, number], random = Math.random) {
  if (pause.some((n) => !Number.isFinite(n) || n < 0) || pause[1] < pause[0]
    || variants.some((v) => !Number.isFinite(v.weight) || v.weight < 0 || !Number.isFinite(v.durationMs) || v.durationMs <= 0)) {
    throw new Error("Reposo: pesos, duraciones o pausas inválidos");
  }
  const total = variants.reduce((sum, v) => sum + v.weight, 0);
  let clip: number | null = null;
  let remaining: number | null = null;
  const wait = () => pause[0] + random() * (pause[1] - pause[0]);
  return {
    /** Interrumpir por habla, movimiento o acción descarta el gesto y reinicia la pausa. */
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
