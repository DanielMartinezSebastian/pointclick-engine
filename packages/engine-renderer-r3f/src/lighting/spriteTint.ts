"use client";

import { useEffect, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Color } from "three";
import {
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
import { collectLights, getActivePlayerLight } from "./playerLight";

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
      getActivePlayerLight(),
      getLivingTime(),
      getCameraFollowOffset(),
    );
    const { color: c, intensity } = evaluateLight(lights, getFeet(), scene.lighting.ambient);
    color.setRGB(c[0] * intensity, c[1] * intensity, c[2] * intensity);
  });
}
