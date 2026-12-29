import { getSceneState } from "@pointclick-engine/engine-core";
import { getConditionContext, getSceneAnimationState, visibleSprites } from "@pointclick-engine/engine-core/advanced";

/**
 * Pending animation requests of scene sprites that are not drawn (hidden by `when`, or of another room): nobody will play them, so they have to be
 * taken as finished so as not to leave whoever asked for them waiting. `known` are the ids of the scene sprites seen; other targets (player, NPC) are
 * left alone.
 */
export function orphanedSpriteRequests(
  requests: Readonly<Record<string, { seq: number; done: boolean }>>,
  known: ReadonlySet<string>,
  shown: ReadonlySet<string>,
): [string, number][] {
  return Object.entries(requests).flatMap(([id, request]) => !request.done && known.has(id) && !shown.has(id) ? [[id, request.seq] as [string, number]] : []);
}

/**
 * Finishes the orphan requests by the state of NOW, not that of the last render: a script can show a sprite and animate it in the same step, and
 * React has not painted it yet when the request arrives.
 */
export function releaseHiddenSprites(known: ReadonlySet<string>): void {
  const shown = new Set(visibleSprites(getSceneState().scene.sprites ?? [], getConditionContext()).map((sprite) => sprite.id));
  const { requests, finish } = getSceneAnimationState();
  for (const [id, seq] of orphanedSpriteRequests(requests, known, shown)) finish(id, seq);
}
