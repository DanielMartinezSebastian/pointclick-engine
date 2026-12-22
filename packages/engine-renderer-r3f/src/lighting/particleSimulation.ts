import type { GameVec3, SceneLight, SceneParticleEmitter } from "@pointclick-engine/engine-core";

const fract = (value: number) => value - Math.floor(value);
const noise = (i: number, seed: number) => fract(Math.sin(i * 127.1 + seed * 311.7) * 43758.5453);
export type ParticleSample = { id: string; position: GameVec3; brightness: number; emitter: SceneParticleEmitter; index: number };

/** Deterministic: visible motes and emitted lights sample the same living clock. */
export function sampleSceneParticles(emitters: readonly SceneParticleEmitter[] | undefined, timeMs: number): ParticleSample[] {
  const samples: ParticleSample[] = [];
  for (const emitter of (emitters ?? []).slice(0, 4)) {
    const seed = emitter.seed ?? 1, t = timeMs / 1000 * emitter.speed;
    for (let i = 0; i < Math.min(128, Math.max(0, Math.floor(emitter.count))); i++) {
      const a = noise(i + 1, seed), b = noise(i + 30, seed), c = noise(i + 70, seed);
      const phase = a * Math.PI * 2;
      const x = (a - 0.5) * 0.7 + Math.sin(t * 0.7 + phase) * 0.14;
      const y = emitter.kind === "embers" ? fract(b + t * 0.12) - 0.5 : (b - 0.5) * 0.65 + Math.sin(t * 0.9 + c * 9) * 0.15;
      const z = (c - 0.5) * 0.7 + Math.cos(t * 0.5 + phase) * 0.14;
      const pulse = emitter.kind === "fireflies" ? 0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.8 + phase), 2) : 0.8;
      samples.push({ id: `particle:${emitter.id}:${i}`, index: i, emitter,
        position: [emitter.position[0] + x * emitter.spread[0], emitter.position[1] + y * emitter.spread[1], emitter.position[2] + z * emitter.spread[2]],
        brightness: pulse * emitter.opacity });
    }
  }
  return samples;
}

export function particleLights(samples: readonly ParticleSample[]): SceneLight[] {
  return samples.filter((p) => p.emitter.light && p.index < p.emitter.light.count && p.emitter.light.intensity > 0).map((p) => ({
    id: p.id, kind: "point", position: p.position, color: p.emitter.color,
    intensity: p.emitter.light!.intensity * p.brightness, radius: p.emitter.light!.radius,
    halo: p.emitter.light!.halo === false ? undefined : { strength: p.brightness * 0.18, radius: p.emitter.size * 5, omnidirectional: true },
  }));
}
