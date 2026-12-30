import type { ConditionContext, GameScene, GameVec2, SceneLight, SceneLighting } from "@pointclick-engine/engine-core";

import type { LightingQuality } from "./backgroundLights";
import { collectLights } from "./playerLight";
import { sceneEmittedLights } from "../scene/cameraFollow";
import { particleLights, sampleSceneParticles } from "./particleSimulation";
import { scoped, applyLightProfile } from "@pointclick-engine/engine-core/advanced";
import { selectLightsForQuality } from "./backgroundLights";
import { getRuntimeLights } from "./runtimeLights";
import { getStudioOverrides } from "../viewport/studioOverrides";

// Last list of lights worked out. The background and the tint of each sprite ask for the same one on the same frame: it is worked out once. The key
// is made of references of the stores and scalars, so it changes as soon as the state, the live time, the camera or the player's light do.
const lastLights = scoped<{ key: unknown[]; lights: SceneLight[] } | null>(() => null);

/**
 * The lights of the frame (`collectLights` with those emitted by the living planes, `sceneEmittedLights`), reusing the last result if nothing that
 * decides them has changed.
 */
export function lightsForFrame(
  lighting: SceneLighting,
  scene: Pick<GameScene, "planes" | "ground">,
  ctx: ConditionContext,
  quality: LightingQuality,
  playerLight: SceneLight | null | readonly SceneLight[],
  timeMs: number,
  offset: GameVec2,
): SceneLight[] {
  const runtime = getRuntimeLights(), { lights: wanted } = getStudioOverrides();
  const key: unknown[] = [
    lighting, scene.planes, scene.ground, ctx.flags, ctx.inventory, ctx.placedItems, ctx.sceneId,
    ctx.visitedSceneIds, quality, playerLight, runtime, timeMs, offset[0], offset[1], wanted,
  ];
  const cache = lastLights.get();
  if (cache && cache.key.every((v, i) => v === key[i])) return cache.lights;
  const emitted = sceneEmittedLights(scene, ctx, timeMs, offset);
  // The host's (`setRuntimeLights`, ADR-0022) go with the emitted ones: after the player's.
  const authored = collectLights(lighting, ctx, quality, playerLight, timeMs, runtime.length ? [...runtime, ...emitted] : emitted);
  // Author-controlled lights keep priority; motes use only the remaining slots.
  const particles = particleLights(sampleSceneParticles(lighting.particles, timeMs));
  const all = [...authored, ...particles.map((light) => applyLightProfile(light, timeMs))], lights = selectLightsForQuality(wanted === true ? all : Array.isArray(wanted) ? all.filter(({ id }) => wanted.includes(id)) : [], quality);
  lastLights.set({ key, lights });
  return lights;
}

/** Forgets the last list (tests). */
export function resetFrameLights(): void {
  lastLights.set(null);
}
