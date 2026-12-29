"use client";

import { useMemo, useRef, type RefObject } from "react";
import type { Mesh, Vector3 } from "three";
import { getGameRuntime, useSceneStore, type SceneLight } from "@pointclick-engine/engine-core";
import { getConditionContext, lightTransmission } from "@pointclick-engine/engine-core/advanced";
import { useFrame } from "../game";
import { MAX_SHADER_LIGHTS, radiusDepthFactor, type LightingQuality } from "./backgroundLights";
import { lightsForFrame } from "./frameLights";
import { getActivePlayerLights, getHeldItemPose, bodyHidesHeldLight } from "./playerLight";
import { getFrameShadows } from "./planeShadows";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { SpriteLightHalo, type HaloSceneOcclusion } from "./SpriteLightHalo";
import { getRuntimeLights } from "./runtimeLights";

/**
 * Clips a halo pixel by pixel with the pieces of the scene that cast a shadow and cover its light (a door frame, a column in front of a headlight).
 * For halos of the host's own (ADR-0022), like those of the scene.
 */
export function sceneHaloOcclusion(light: SceneLight): HaloSceneOcclusion | null {
  const shadows = getFrameShadows();
  if (!shadows?.uniforms || !shadows.casterLights) return null;
  const on = (k: number) => (k < shadows.casterLights!.length && (!shadows.casterLights![k] || shadows.casterLights![k]!.includes(light.id)) ? 1 : 0);
  return { uniforms: shadows.uniforms, mask: [on(0), on(1), on(2), on(3)] };
}

/** Snapshot shared by the lab and the renderer; it adds no lights and does not touch the game. */
export function readLightingFrame(quality: LightingQuality) {
  const { scene } = useSceneStore.getState();
  const lights = scene.lighting ? lightsForFrame(scene.lighting, scene, getConditionContext(), quality,
    getActivePlayerLights(), getLivingTime(), getCameraFollowOffset()) : [];
  return { lights, playerLights: getActivePlayerLights(), held: getHeldItemPose(), occluders: getFrameShadows()?.occluders.length ?? 0 };
}

/** The same lights, chosen and profiled, as the background's, covered by the player and the planes. */
export function RuntimeLightHalos({ meshRef, quality }: { meshRef: RefObject<Mesh | null>; quality: LightingQuality }) {
  const lighting = useSceneStore((s) => s.scene.lighting);
  const sources = useRef<SceneLight[]>([]);
  const slots = useMemo(() => Array.from({ length: MAX_SHADER_LIGHTS }, (_, i) => () => sources.current[i] ?? null), []);
  useFrame(() => {
    const player = getGameRuntime()?.getPlayerLight();
    const missingTip = player?.from === "held-tip" && !getHeldItemPose();
    sources.current = quality === "low" ? [] : readLightingFrame(quality).lights.filter((light) => light.halo && !(missingTip && light.id === player?.id));
  });
  const transmission = (light: SceneLight, toward: Vector3) => {
    const shadows = getFrameShadows();
    return shadows ? lightTransmission(light, [light.position[0] + toward.x * 200, light.position[1] + toward.y * 200,
      light.position[2] + toward.z * 200], shadows.occluders, shadows.view) : 1;
  };
  const sceneOcclusion = sceneHaloOcclusion;
  // The player's light (and its bounce) is only covered by their body when they carry the object behind it (seen from behind).
  const byActor = (light: SceneLight) => {
    const own = getActivePlayerLights().some((l) => l.id === light.id);
    return !own || bodyHidesHeldLight(getHeldItemPose());
  };
  // The player's lights travel with them: their halo goes at their scale (those of the scene fit where they are).
  const byDepth = (light: SceneLight) => getActivePlayerLights().some((l) => l.id === light.id)
    ? radiusDepthFactor(light.position[2], useSceneStore.getState().scene.depthScale) : 1;
  const configured = lighting && (lighting.lights?.some((light) => light.halo) || getGameRuntime()?.getPlayerLight()?.halo
    || getRuntimeLights().some((light) => light.halo)
    || lighting.particles?.some((p) => p.light && p.light.count > 0 && p.light.intensity > 0 && p.light.halo !== false));
  return quality === "low" || !configured ? null : <>{slots.map((source, i) => <SpriteLightHalo key={i} light={source}
    occluder={meshRef} onlyBehind={false} getTransmission={transmission} getSceneOcclusion={sceneOcclusion} occludedByActor={byActor} radiusScale={byDepth} />)}</>;
}
