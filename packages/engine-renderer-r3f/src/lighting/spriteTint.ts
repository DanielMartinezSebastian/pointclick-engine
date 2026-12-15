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
import { getCameraFollowOffset, sceneEmittedLights } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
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
    const ctx = getConditionContext();
    // Mismo tiempo que el fondo (el vivo): los perfiles se paran con movimiento reducido.
    const t = getLivingTime();
    const tint = spriteTintAt(
      scene.lighting,
      getFeet(),
      ctx,
      quality,
      getActivePlayerLight(),
      t,
      // Las luces de los planos vivos tiñen como cualquier otra.
      sceneEmittedLights(scene, ctx, t, getCameraFollowOffset()),
    );
    if (tint) color.setRGB(tint[0], tint[1], tint[2]);
  });
}
