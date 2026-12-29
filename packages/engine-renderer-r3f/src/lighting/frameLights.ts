import type { ConditionContext, GameScene, GameVec2, SceneLight, SceneLighting } from "@pointclick-engine/engine-core";

import type { LightingQuality } from "./backgroundLights";
import { collectLights } from "./playerLight";
import { sceneEmittedLights } from "../scene/cameraFollow";
import { particleLights, sampleSceneParticles } from "./particleSimulation";
import { scoped, applyLightProfile } from "@pointclick-engine/engine-core/advanced";
import { selectLightsForQuality } from "./backgroundLights";
import { getRuntimeLights } from "./runtimeLights";

// Última lista de luces calculada. El fondo y el tinte de cada sprite piden la misma en el mismo
// frame: se calcula una vez (20.11). La clave son referencias de los stores y valores escalares,
// así que cambia en cuanto cambia el estado, el tiempo vivo, la cámara o la luz del jugador.
const lastLights = scoped<{ key: unknown[]; lights: SceneLight[] } | null>(() => null);

/**
 * Las luces del frame (`collectLights` con las emitidas por los planos vivos, `sceneEmittedLights`),
 * reutilizando el último resultado si nada de lo que las determina ha cambiado.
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
  const runtime = getRuntimeLights();
  const key: unknown[] = [
    lighting, scene.planes, scene.ground, ctx.flags, ctx.inventory, ctx.placedItems, ctx.sceneId,
    ctx.visitedSceneIds, quality, playerLight, runtime, timeMs, offset[0], offset[1],
  ];
  const cache = lastLights.get();
  if (cache && cache.key.every((v, i) => v === key[i])) return cache.lights;
  const emitted = sceneEmittedLights(scene, ctx, timeMs, offset);
  // Las del host (`setRuntimeLights`, ADR-0022) van con las emitidas: después de la del jugador.
  const authored = collectLights(lighting, ctx, quality, playerLight, timeMs, runtime.length ? [...runtime, ...emitted] : emitted);
  // Author-controlled lights keep priority; motes use only the remaining slots.
  const particles = particleLights(sampleSceneParticles(lighting.particles, timeMs));
  const lights = selectLightsForQuality([...authored, ...particles.map((light) => applyLightProfile(light, timeMs))], quality);
  lastLights.set({ key, lights });
  return lights;
}

/** Olvida la última lista (tests). */
export function resetFrameLights(): void {
  lastLights.set(null);
}
