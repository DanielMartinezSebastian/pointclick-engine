"use client";

import { useEffect, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh, MeshBasicMaterial } from "three";
import {
  evaluateLight,
  getConditionContext,
  selectActiveLights,
  useSceneStore,
  type ConditionContext,
  type GameVec3,
  type SceneLighting,
} from "@pointclick-engine/engine-core";

import { selectLightsForQuality, type LightingQuality } from "./backgroundLights";

/**
 * Tinte de un sprite con los pies en `feet`: el color de `evaluateLight` por su intensidad.
 * `null` si la escena no tiene luz (el sprite se pinta como siempre). Pura.
 */
export function spriteTintAt(
  lighting: SceneLighting | undefined,
  feet: GameVec3,
  ctx: ConditionContext,
  quality: LightingQuality,
): [number, number, number] | null {
  if (!lighting) return null;
  const lights = selectLightsForQuality(selectActiveLights(lighting.lights, ctx), quality);
  const { color, intensity } = evaluateLight(lights, feet, lighting.ambient);
  return [color[0] * intensity, color[1] * intensity, color[2] * intensity];
}

/**
 * Tine cada frame el material del sprite de `meshRef` con la luz en sus pies (`getFeet`).
 * Sin luz en la escena lo deja en blanco (sin tinte).
 */
export function useSpriteLightTint(
  meshRef: RefObject<Mesh | null>,
  getFeet: () => GameVec3,
  quality: LightingQuality = "medium",
): void {
  const hasLighting = useSceneStore((s) => s.scene.lighting !== undefined);

  useEffect(() => {
    if (hasLighting) return;
    const material = meshRef.current?.material as MeshBasicMaterial | undefined;
    material?.color?.setRGB(1, 1, 1);
  }, [hasLighting, meshRef]);

  useFrame(() => {
    if (!hasLighting) return;
    const material = meshRef.current?.material as MeshBasicMaterial | undefined;
    if (!material?.color) return;
    const tint = spriteTintAt(useSceneStore.getState().scene.lighting, getFeet(), getConditionContext(), quality);
    if (tint) material.color.setRGB(tint[0], tint[1], tint[2]);
  });
}
