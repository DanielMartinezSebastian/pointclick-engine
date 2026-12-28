"use client";

import { useEffect, useMemo, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix3, type Color, type Material, type Matrix4 } from "three";
import { hasSpriteNormalFrame, spriteVolumeBasis, updateSpriteVolume } from "./spriteVolume";
import {
  useSceneStore,
  type ConditionContext,
  type GameVec3,
  type SceneLight,
  type SceneLighting,
} from "@pointclick-engine/engine-core";
import {
  averageTransmission,
  evaluateLight,
  lightAffects,
  getConditionContext,
} from "@pointclick-engine/engine-core/advanced";

import type { LightingQuality } from "./backgroundLights";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { lightsForFrame } from "./frameLights";
import { collectLights, getActivePlayerLights } from "./playerLight";
import { getFrameShadows, spriteShadowPoints } from "./planeShadows";
import { FRAME_PHASE } from "./framePhases";

/**
 * Tinte de un sprite con los pies en `feet`: el color de `evaluateLight` por su intensidad, con
 * las mismas luces que el fondo (la del jugador incluida). `null` si la escena no tiene luz (el
 * sprite se pinta como siempre). Pura.
 */
export function spriteTintAt(
  lighting: SceneLighting | undefined,
  feet: GameVec3,
  ctx: ConditionContext,
  quality: LightingQuality,
  playerLight: SceneLight | null = null,
  timeMs = 0,
  emitted: readonly SceneLight[] = [],
): [number, number, number] | null {
  if (!lighting) return null;
  const lights = collectLights(lighting, ctx, quality, playerLight, timeMs, emitted);
  const { color, intensity } = evaluateLight(lights, feet, lighting.ambient);
  return [color[0] * intensity, color[1] * intensity, color[2] * intensity];
}

/** Cualquier objeto con un material de color (malla o `Sprite`). */
type Tintable = { material: unknown; matrixWorld?: Matrix4; updateWorldMatrix?: (parents: boolean, children: boolean) => void };
const colorOf = (obj: Tintable | null): Color | undefined =>
  (obj?.material as { color?: Color } | undefined)?.color;

/**
 * Tine cada frame el material de `meshRef` (malla o sprite) con la luz en `getFeet`.
 * Sin luz en la escena lo deja en blanco (sin tinte).
 */
export function useSpriteLightTint(
  meshRef: RefObject<Tintable | null>,
  getFeet: () => GameVec3,
  quality: LightingQuality = "medium",
  /**
   * Luces del propio sprite que lo alumbran solo en parte (20.21): la linterna que lleva el jugador
   * no debe iluminar su espalda ni su brazo cuando apunta hacia el fondo, porque el foco queda por
   * detrás de la figura. Devuelve los ids y el factor [0, 1] con que llegan; `null`, todas enteras.
   */
  getSelfLights?: () => { ids: readonly string[]; factor: number } | null,
  /** Qué es el sprite: solo le llegan las luces que lo iluminan (`SceneLight.affects`, ADR-0020). */
  target: "characters" | "items" = "characters",
  /** `false`: solo el ambiente, ninguna luz (`receivesLight`). */
  receivesLight = true,
): void {
  const hasLighting = useSceneStore((s) => s.scene.lighting !== undefined);
  const basis = useMemo(() => new Matrix3(), []);

  useEffect(() => {
    if (hasLighting) return;
    colorOf(meshRef.current)?.setRGB(1, 1, 1);
  }, [hasLighting, meshRef]);

  useFrame(() => {
    const mesh = meshRef.current;
    const material = mesh?.material as Material | undefined;
    const color = colorOf(meshRef.current);
    if (!color || !material) return;
    const { scene } = useSceneStore.getState();
    if (!scene.lighting) {
      updateSpriteVolume(material, basis, null);
      color.setRGB(1, 1, 1);
      return;
    }
    // Las mismas luces que el fondo en este frame (las de los planos vivos incluidas), calculadas una
    // vez para el fondo y todos los sprites; mismo tiempo (el vivo): se paran con movimiento reducido.
    const frame = lightsForFrame(
      scene.lighting,
      scene,
      getConditionContext(),
      quality,
      getActivePlayerLights(),
      getLivingTime(),
      getCameraFollowOffset(),
    );
    const lights = !receivesLight ? [] : frame.every((l) => lightAffects(l, target)) ? frame : frame.filter((l) => lightAffects(l, target));
    // Sombras de los planos (ADR-0017): cada luz llega en la media de varias muestras del cuerpo,
    // así que David queda en sombra parcial cuando asoma tras un poste. Sin sombras en `low`.
    const feet = getFeet();
    const shadows = quality === "low" ? null : getFrameShadows();
    const points = shadows?.occluders.length ? spriteShadowPoints(feet) : null;
    const own = getSelfLights?.() ?? null;
    const shadowed = shadows && points ? (light: SceneLight) => averageTransmission(light, points, shadows.occluders, shadows.view) : null;
    const transmission = own || shadowed
      ? (light: SceneLight) => (own?.ids.includes(light.id) ? own.factor : 1) * (shadowed ? shadowed(light) : 1)
      : undefined;
    if (mesh?.matrixWorld && hasSpriteNormalFrame(material)) {
      mesh.updateWorldMatrix?.(true, false);
      if (updateSpriteVolume(material, spriteVolumeBasis(mesh.matrixWorld, basis), { ambient: scene.lighting.ambient, lights }, transmission)) {
        color.setRGB(1, 1, 1);
        return;
      }
    }
    const { color: c, intensity } = evaluateLight(lights, feet, scene.lighting.ambient, transmission);
    color.setRGB(c[0] * intensity, c[1] * intensity, c[2] * intensity);
  }, FRAME_PHASE.spriteLight);
}
