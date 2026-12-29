import type { GameScene, GameVec3 } from "@pointclick-engine/engine-core";

export type LeaveSceneTransition = {
  transitionId: string;
  fromSceneId: string;
  targetSceneId: string;
};

export type LeaveSceneBlock = { text: string; dialogKey?: string };

/** Optional rule of the game: `true` lets them leave; an object blocks and shows that line. */
export type CanLeaveScene = (transition: LeaveSceneTransition) => true | LeaveSceneBlock;

/** Decides whether the exit can go on. Pure, without React. Without a rule they can leave. */
export function decideLeaveScene(
  canLeaveScene: CanLeaveScene | undefined,
  transition: LeaveSceneTransition,
): { allowed: true } | { allowed: false; text: string; dialogKey?: string } {
  const result = canLeaveScene?.(transition) ?? true;
  if (result === true) return { allowed: true };
  return { allowed: false, text: result.text, dialogKey: result.dialogKey };
}

/** Works out the spawn and where to walk for the exit that was used, from the scene it belongs to. Pure, without React. */
export function resolveUsedTransition(
  fromScene: Pick<GameScene, "transitions">,
  transitionId: string,
): { spawnPosition: GameVec3 | undefined; walkTarget: GameVec3 | undefined } {
  const used = fromScene.transitions?.find((t) => t.id === transitionId);
  if (!used) return { spawnPosition: undefined, walkTarget: undefined };
  const spawnPosition = "spawnPosition" in used ? used.spawnPosition : undefined;
  const walkTarget =
    "targetPosition" in used && used.targetPosition ? used.targetPosition : undefined;
  return { spawnPosition, walkTarget };
}
