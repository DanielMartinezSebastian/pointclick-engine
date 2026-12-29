import { MathUtils } from "three";
import { type SceneDepthScale } from "@pointclick-engine/engine-core";
import { characterHeightAt } from "@pointclick-engine/engine-core/advanced";

import { DEFAULT_CHARACTER_SIZE } from "./character";

/** World z where the sprite has the smallest / largest size of the character. */
export const DEPTH_FAR_Z = -16;
export const DEPTH_NEAR_Z = 8;

/** Scale of the sprite by depth (`z`). It is the player's formula: an NPC with the same `size` and the same `z` is exactly as big. */
export function spriteScaleAtDepth(
  z: number,
  size: readonly [number, number] = DEFAULT_CHARACTER_SIZE,
): number {
  const depthFactor = MathUtils.clamp(MathUtils.inverseLerp(DEPTH_FAR_Z, DEPTH_NEAR_Z, z), 0, 1);
  return MathUtils.lerp(size[0], size[1], depthFactor);
}

/**
 * Scale of the sprite in the scene: with `depthScale`, half of `characterHeightAt` (the plane of the sprite is 2 tall) times `size[1] /
 * DEFAULT_CHARACTER_SIZE[1]`; without it, `spriteScaleAtDepth`.
 */
export function sceneSpriteScale(
  depthScale: SceneDepthScale | undefined,
  z: number,
  size: readonly [number, number] = DEFAULT_CHARACTER_SIZE,
  /** The x of the feet: it counts if the scale goes by zones. */
  x?: number,
): number {
  if (!depthScale) return spriteScaleAtDepth(z, size);
  return (characterHeightAt(depthScale, z, x) / 2) * (size[1] / DEFAULT_CHARACTER_SIZE[1]);
}
