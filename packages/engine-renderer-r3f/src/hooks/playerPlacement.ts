import type { GameScene, GameVec3 } from "@pointclick-engine/engine-core";

import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";

/** Why the runtime places the player again. */
export type PlayerResetReason = "initial-mount" | "scene-change" | "respawn";

/** Last reset that was applied: scene and `respawnSignal` at the time. */
export type PlayerResetMark = { sceneId: string; respawnSignal: number };

/**
 * Why the player should be placed again when the reset effect runs, or `null` if they should not: with the same scene and the same `respawnSignal`
 * the effect has only been connected again (a Suspense hid the tree and showed it again) and the player must stay where they are. Pure, without
 * React.
 */
export function resolvePlayerResetReason(
  previous: PlayerResetMark | null,
  sceneId: string,
  respawnSignal: number,
): PlayerResetReason | null {
  if (!previous) return "initial-mount";
  if (previous.sceneId !== sceneId) return "scene-change";
  if (previous.respawnSignal !== respawnSignal) return "respawn";
  return null;
}

/**
 * Where to place the player again. Pure, without React.
 * - On first mounting and on a change of scene: where the store has the player on entering (the `spawnPosition` of the exit or of `scene:set`, the
 *   position of the loaded game, or the `playerSpawn` if there was none).
 * - On respawn: the `playerSpawn` of the scene.
 */
export function resolvePlayerResetPosition(
  reason: PlayerResetReason,
  scenePlayerSpawn: GameVec3,
  sceneEntryPosition: GameVec3 | null,
): GameVec3 {
  const source = reason !== "respawn" && sceneEntryPosition ? sceneEntryPosition : scenePlayerSpawn;
  return [source[0], source[1], source[2]];
}

/** Margin between the middle of the player and the edge of the floor. */
export const PLAYER_BOUND_MARGIN = 1.55;
/** Margin (world units) between the player's feet and the lower edge of the view. */
const VIEW_BOTTOM_MARGIN = 0.6;

/**
 * Largest z at which the feet (at height `groundY`) are still inside the view of the fixed camera: orthographic, `WORLD_VIEW_HEIGHT` tall, at
 * `CAMERA_POSITION` turned `CAMERA_ROTATION`.
 */
export function maxVisibleGroundZ(groundY: number): number {
  const angle = CAMERA_ROTATION[0];
  const [, camY, camZ] = CAMERA_POSITION;
  // Height on the screen of (y, z): (y - camY)·cos(a) + (z - camZ)·sin(a); the lower edge is -height/2.
  const bottom = -WORLD_VIEW_HEIGHT / 2 + VIEW_BOTTOM_MARGIN;
  return camZ + (bottom - (groundY - camY) * Math.cos(angle)) / Math.sin(angle);
}

/**
 * Where the middle of the player can be: the floor minus a margin and, at the front, never beyond the lower edge of the fixed view (`inView`). Pure,
 * without React.
 */
export function computePlayableBounds(ground: GameScene["ground"], inView = true) {
  const minX = ground.minX + PLAYER_BOUND_MARGIN;
  const maxX = ground.maxX - PLAYER_BOUND_MARGIN;
  const minZ = ground.minZ + PLAYER_BOUND_MARGIN;
  const maxZ = Math.min(ground.maxZ - PLAYER_BOUND_MARGIN, inView ? maxVisibleGroundZ(ground.y) : Infinity);

  return {
    minX: Math.min(minX, maxX),
    maxX: Math.max(minX, maxX),
    minZ: Math.min(minZ, maxZ),
    maxZ: Math.max(minZ, maxZ),
  };
}
