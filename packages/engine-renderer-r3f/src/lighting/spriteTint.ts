"use client";

import { useEffect, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Color } from "three";
import {
  averageTransmission,
  evaluateLight,
  getConditionContext,
  useSceneStore,
  type ConditionContext,
  type GameVec3,
  type SceneLight,
  type SceneLighting,
} from "@pointclick-engine/engine-core";

import type { LightingQuality } from "./backgroundLights";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { lightsForFrame } from "./frameLights";
import { collectLights, getActivePlayerLights } from "./playerLight";
import { getFrameShadows, spriteShadowPoints } from "./planeShadows";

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
type Tintable = { material: unknown };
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
): void {
  const hasLighting = useSceneStore((s) => s.scene.lighting !== undefined);

  useEffect(() => {
    if (hasLighting) return;
    colorOf(meshRef.current)?.setRGB(1, 1, 1);
  }, [hasLighting, meshRef]);

  useFrame(() => {
    if (!hasLighting) return;
    const color = colorOf(meshRef.current);
    if (!color) return;
    const { scene } = useSceneStore.getState();
    if (!scene.lighting) return;
    // Las mismas luces que el fondo en este frame (las de los planos vivos incluidas), calculadas una
    // vez para el fondo y todos los sprites; mismo tiempo (el vivo): se paran con movimiento reducido.
    const lights = lightsForFrame(
      scene.lighting,
      scene,
      getConditionContext(),
      quality,
      getActivePlayerLights(),
      getLivingTime(),
      getCameraFollowOffset(),
    );
    // Sombras de los planos (ADR-0017): cada luz llega en la media de varias muestras del cuerpo,
    // así que David queda en sombra parcial cuando asoma tras un poste. Sin sombras en `low`.
    const feet = getFeet();
    const shadows = quality === "low" ? null : getFrameShadows();
    const points = shadows?.occluders.length ? spriteShadowPoints(feet) : null;
    const own = getSelfLights?.() ?? null;
    const shadowed = shadows && points ? (light: SceneLight) => averageTransmission(light, points, shadows.occluders, shadows.view) : null;
    const { color: c, intensity } = evaluateLight(lights, feet, scene.lighting.ambient, own || shadowed
      ? (light) => (own?.ids.includes(light.id) ? own.factor : 1) * (shadowed ? shadowed(light) : 1)
      : undefined);
    color.setRGB(c[0] * intensity, c[1] * intensity, c[2] * intensity);
  });
}
