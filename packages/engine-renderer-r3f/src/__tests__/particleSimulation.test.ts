import { describe, expect, it } from "vitest";
import type { SceneParticleEmitter, SceneLighting } from "@pointclick-engine/engine-core";
import { particleLights, sampleSceneParticles } from "../lighting/particleSimulation";
import { lightsForFrame, resetFrameLights } from "../lighting/frameLights";

const emitter: SceneParticleEmitter = { id: "bugs", kind: "fireflies", count: 32, color: "#d8ff8a", position: [0, 2, 4], spread: [8, 4, 8], size: 0.1,
  speed: 0.5, opacity: 0.8, light: { count: 2, intensity: 0.4, radius: 5 } };
describe("particle lighting", () => {
  it("keeps actual lights on the visible motes, with matching pulses and deterministic motion", () => {
    const samples = sampleSceneParticles([emitter], 1000), lights = particleLights(samples);
    expect(samples).toEqual(sampleSceneParticles([emitter], 1000));
    expect(samples).not.toEqual(sampleSceneParticles([emitter], 2000));
    expect(lights).toHaveLength(2);
    expect(lights[0].position).toEqual(samples[0].position);
    expect(lights[0].intensity).toBeCloseTo(samples[0].brightness * 0.4);
    for (const sample of samples) sample.position.forEach((value, axis) => expect(Math.abs(value - emitter.position[axis])).toBeLessThanOrEqual(emitter.spread[axis] / 2));
    expect(particleLights(sampleSceneParticles([{ ...emitter, light: { ...emitter.light!, intensity: 0 } }], 1000))).toEqual([]);
    expect(sampleSceneParticles([{ ...emitter, speed: 0 }], 0)).toEqual(sampleSceneParticles([{ ...emitter, speed: 0 }], 99999));
  });
  it("uses spare slots without dropping authored sources and removes disabled particles", () => {
    resetFrameLights();
    // Seven sources of the author's: at low quality (8 places) only one is left for the specks.
    const sources = Array.from({ length: 7 }, (_, i) => ({ id: `lantern${i}`, kind: "point" as const, position: [0, 1, 0] as [number, number, number], color: "#ffffff", intensity: 1, radius: 5 }));
    const lighting: SceneLighting = { ambient: { color: "#ffffff", intensity: 0.05 }, lights: sources, particles: [emitter] };
    const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
    const scene = { ground: { y: -2.5, minX: -10, maxX: 10, minZ: -10, maxZ: 10 } };
    expect(lightsForFrame(lighting, scene, ctx, "low", null, 0, [0, 0]).map((l) => l.id)).toEqual([...sources.map((s) => s.id), "particle:bugs:0"]);
    expect(lightsForFrame(lighting, scene, ctx, "high", null, 1000, [0, 0])).toHaveLength(9);
    expect(lightsForFrame({ ...lighting, particles: [] }, scene, ctx, "high", null, 1000, [0, 0])).toEqual(sources);
  });
});
