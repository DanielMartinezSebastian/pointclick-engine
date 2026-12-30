import { getSceneState, type GameVec2 } from "@pointclick-engine/engine-core";
import { getCameraLookState, lookPoint, lookProgress, type CameraLook } from "@pointclick-engine/engine-core/advanced";
import { WORLD_VIEW_HEIGHT } from "./cameraConstants";

/** What `act.lookAt` has asked for in the scene that is seen, with its place in the background; without `point`, it is the player. */
export function currentLook(): (CameraLook & { point: ReturnType<typeof lookPoint> }) | null {
  const { look } = getCameraLookState(), { sceneId, scene, npcPositions } = getSceneState();
  return look && look.sceneId === sceneId ? { ...look, point: lookPoint(look, scene, npcPositions) } : null;
}

/** How far the camera moves for a point of the background to be in the middle, in units of the view (right, up). What is far moves less than the camera. Pure. */
export function lookOffset({ at: [x, y], depth }: { at: GameVec2; depth: number }, aspect: number): GameVec2 {
  const pace = Math.max(0.1, 1 + depth);
  return [((x - 0.5) * WORLD_VIEW_HEIGHT * aspect) / pace, ((0.5 - y) * WORLD_VIEW_HEIGHT) / pace];
}

export interface LookTravel {
  id: number;
  since: number;
  from: GameVec2;
}

/**
 * One step of a camera that is being led: from where it was when it was asked to, to `goal`; once there, it goes wherever the goal goes. `null` when
 * nobody leads it, or when it is back. `travel` remembers where it set off from.
 */
export function lookStep(travel: { current: LookTravel | null }, look: Pick<CameraLook, "id" | "at" | "ms"> | null, at: GameVec2, goal: GameVec2, now: number): GameVec2 | null {
  if (!look) {
    travel.current = null;
    return null;
  }
  if (travel.current?.id !== look.id) travel.current = { id: look.id, since: now, from: at };
  const { since, from } = travel.current, done = lookProgress(now - since, look.ms);
  if (look.at === null && done >= 1) return null;
  return [from[0] + (goal[0] - from[0]) * done, from[1] + (goal[1] - from[1]) * done];
}
