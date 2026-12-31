"use client";

import { useMemo, type RefObject } from "react";
import { Matrix3, type Color, type Material, type Matrix4 } from "three";
import { hasSpriteNormalFrame, setSpriteVolumePlace, spriteVolumeBasis, updateSpriteVolume } from "./spriteVolume";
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
import { useEffect, useFrame } from "../game";

import type { LightingQuality } from "./backgroundLights";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { getStudioOverrides } from "../viewport/studioOverrides";
import { lightsForFrame } from "./frameLights";
import { collectLights, getActivePlayerLights } from "./playerLight";
import { getFrameShadows, spriteShadowPoints } from "./planeShadows";
import { FRAME_PHASE } from "./framePhases";

/**
 * Tint of a sprite with its feet at `feet`: the colour of `evaluateLight` times its intensity, with the same lights as the background (the player's
 * included). `null` if the scene has no light (the sprite is painted as usual). Pure.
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

/** Any object with a coloured material (a mesh or a `Sprite`). */
type Tintable = { material: unknown; matrixWorld?: Matrix4; updateWorldMatrix?: (parents: boolean, children: boolean) => void };
const colorOf = (obj: Tintable | null): Color | undefined =>
  (obj?.material as { color?: Color } | undefined)?.color;

/**
 * Tints the material of `meshRef` (mesh or sprite) on every frame with the light at `getFeet`. Without light in the scene it leaves it white
 * (untinted).
 */
export function useSpriteLightTint(
  meshRef: RefObject<Tintable | null>,
  getFeet: () => GameVec3,
  quality: LightingQuality = "medium",
  /**
   * Lights of the sprite's own that only light it in part: the flashlight the player carries must not light their back or their arm when it points
   * away, as the beam is behind the figure. It returns the ids and the factor [0, 1] they arrive with; `null`, all of them whole.
   */
  getSelfLights?: () => { ids: readonly string[]; factor: number } | null,
  /** What the sprite is: only the lights that light it reach it (`SceneLight.affects`, ADR-0020). */
  target: "characters" | "items" = "characters",
  /** `false`: only the ambient, no light (`receivesLight`). */
  receivesLight = true,
  /** Where it stands in the world, if that is not where its mesh is: a drawing on the plane of the background (`standingPlace`). */
  getPlace?: () => Matrix4,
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
    if (!scene.lighting || !getStudioOverrides().lights) {
      updateSpriteVolume(material, basis, null);
      color.setRGB(1, 1, 1);
      return;
    }
    // The same lights as the background on this frame (those of the living planes included), worked out once for the background and every sprite; the
    // same (live) time: they stop with reduced motion.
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
    // Shadows of the planes (ADR-0017): each light arrives as the average of several samples of the body, so the player is left in partial shadow
    // when they peep out from behind a post. No shadows at `low`.
    const feet = getFeet();
    const shadows = quality === "low" ? null : getFrameShadows();
    const points = shadows?.occluders.length ? spriteShadowPoints(feet) : null;
    const own = getSelfLights?.() ?? null;
    const shadowed = shadows && points ? (light: SceneLight) => averageTransmission(light, points, shadows.occluders, shadows.view) : null;
    const transmission = own || shadowed
      ? (light: SceneLight) => (own?.ids.includes(light.id) ? own.factor : 1) * (shadowed ? shadowed(light) : 1)
      : undefined;
    if (mesh?.matrixWorld && hasSpriteNormalFrame(material)) {
      const place = getPlace?.() ?? null; setSpriteVolumePlace(material, place);
      if (!place) mesh.updateWorldMatrix?.(true, false);
      if (updateSpriteVolume(material, spriteVolumeBasis(place ?? mesh.matrixWorld, basis), { ambient: scene.lighting.ambient, lights }, transmission)) {
        color.setRGB(1, 1, 1);
        return;
      }
    }
    const { color: c, intensity } = evaluateLight(lights, feet, scene.lighting.ambient, transmission);
    color.setRGB(c[0] * intensity, c[1] * intensity, c[2] * intensity);
  }, FRAME_PHASE.spriteLight);
}
