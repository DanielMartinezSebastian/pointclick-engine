import type { SceneDepthScale } from "../types";
import { DEFAULT_SCENE_CAMERA } from "./sceneProjection";

/** Smallest height of a character, in world units. */
export const MIN_CHARACTER_HEIGHT = 0.5;

/** Default limit of height: 0.62 of what the fixed camera sees (`DEFAULT_SCENE_CAMERA`). A character in the foreground fits on the screen. */
export const DEFAULT_MAX_CHARACTER_HEIGHT = 0.62 * DEFAULT_SCENE_CAMERA.viewHeight;

/** Size of a character with its feet at `z` (and `x`, if there are `zones`) relative to the one it has at `near` (1). */
export const depthRatioAt = (depthScale: SceneDepthScale | undefined, z: number, x?: number): number =>
  depthScale ? characterHeightAt(depthScale, z, x) / depthScale.near.height : 1;

/**
 * World height of the sprite of a default-sized character with its feet at `z`: linear between `far` and `near` (in stretches, if there are `steps`),
 * extrapolated outside, and limited to [`MIN_CHARACTER_HEIGHT`, `maxHeight`]. With `x`, the first of `zones` that contains the feet decides.
 */
export function characterHeightAt(depthScale: SceneDepthScale, z: number, x?: number): number {
  const max = depthScale.maxHeight ?? DEFAULT_MAX_CHARACTER_HEIGHT;
  const zone = x === undefined ? undefined : depthScale.zones?.find(({ area: [x0, z0, x1, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  if (zone) {
    const depth = zone.near.z - zone.far.z, t = depth > 0 ? (z - zone.far.z) / depth : 0;
    return Math.min(Math.max(zone.far.height + (zone.near.height - zone.far.height) * t, MIN_CHARACTER_HEIGHT), max);
  }
  let { far, near } = depthScale;
  for (const step of depthScale.steps ?? []) {
    if (z < step.z) { near = step; break; }
    far = step;
  }
  const t = (z - far.z) / (near.z - far.z);
  const height = far.height + (near.height - far.height) * t;
  return Math.min(Math.max(height, MIN_CHARACTER_HEIGHT), max);
}
