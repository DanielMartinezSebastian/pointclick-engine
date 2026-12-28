"use client";

import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh, Vector3 } from "three";
import { getGameRuntime, useSceneStore, type SceneLight } from "@pointclick-engine/engine-core";
import { getConditionContext, lightTransmission } from "@pointclick-engine/engine-core/advanced";
import { MAX_SHADER_LIGHTS, radiusDepthFactor, type LightingQuality } from "./backgroundLights";
import { lightsForFrame } from "./frameLights";
import { getActivePlayerLights, getHeldItemPose, bodyHidesHeldLight } from "./playerLight";
import { getFrameShadows } from "./planeShadows";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { SpriteLightHalo, type HaloSceneOcclusion } from "./SpriteLightHalo";
import { getRuntimeLights } from "./runtimeLights";

/**
 * Recorte píxel a píxel de un halo con las piezas con sombra de la escena que tapan su luz (el marco de una puerta,
 * una columna delante de un faro). Para los halos propios del host (ADR-0022), igual que los de la escena.
 */
export function sceneHaloOcclusion(light: SceneLight): HaloSceneOcclusion | null {
  const shadows = getFrameShadows();
  if (!shadows?.uniforms || !shadows.casterLights) return null;
  const on = (k: number) => (k < shadows.casterLights!.length && (!shadows.casterLights![k] || shadows.casterLights![k]!.includes(light.id)) ? 1 : 0);
  return { uniforms: shadows.uniforms, mask: [on(0), on(1), on(2), on(3)] };
}

/** Snapshot compartido por el laboratorio y el renderer; no añade luces ni toca la partida. */
export function readLightingFrame(quality: LightingQuality) {
  const { scene } = useSceneStore.getState();
  const lights = scene.lighting ? lightsForFrame(scene.lighting, scene, getConditionContext(), quality,
    getActivePlayerLights(), getLivingTime(), getCameraFollowOffset()) : [];
  return { lights, playerLights: getActivePlayerLights(), held: getHeldItemPose(), occluders: getFrameShadows()?.occluders.length ?? 0 };
}

/** Las mismas luces seleccionadas/perfiladas del fondo, con oclusión del jugador y de los planos. */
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
  // La luz del jugador (y su rebote) solo la tapa su cuerpo cuando lleva el objeto detrás (de espaldas).
  const byActor = (light: SceneLight) => {
    const own = getActivePlayerLights().some((l) => l.id === light.id);
    return !own || bodyHidesHeldLight(getHeldItemPose());
  };
  // Las luces del jugador viajan con él: su halo va a su escala (las de la escena se ajustan donde están).
  const byDepth = (light: SceneLight) => getActivePlayerLights().some((l) => l.id === light.id)
    ? radiusDepthFactor(light.position[2], useSceneStore.getState().scene.depthScale) : 1;
  const configured = lighting && (lighting.lights?.some((light) => light.halo) || getGameRuntime()?.getPlayerLight()?.halo
    || getRuntimeLights().some((light) => light.halo)
    || lighting.particles?.some((p) => p.light && p.light.count > 0 && p.light.intensity > 0 && p.light.halo !== false));
  return quality === "low" || !configured ? null : <>{slots.map((source, i) => <SpriteLightHalo key={i} light={source}
    occluder={meshRef} onlyBehind={false} getTransmission={transmission} getSceneOcclusion={sceneOcclusion} occludedByActor={byActor} radiusScale={byDepth} />)}</>;
}
