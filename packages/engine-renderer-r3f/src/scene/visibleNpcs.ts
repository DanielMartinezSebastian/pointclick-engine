import { evaluateCondition, getPartyState, type ConditionContext, type GameSceneNpc } from "@pointclick-engine/engine-core";

/** NPCs whose `visibleWhen` holds in `ctx` (without `visibleWhen`, always), except the playable character being played. */
export function filterVisibleNpcs(
  npcs: readonly GameSceneNpc[] | undefined,
  ctx: ConditionContext,
): GameSceneNpc[] {
  const { active } = getPartyState();
  return (npcs ?? []).filter((npc) => npc.id !== active && evaluateCondition(npc.visibleWhen, ctx));
}

/** Id of the visible NPC who is speaking now, or `null` if the bubble is the player's (no `speaker`, "player", an unknown id or a hidden NPC). */
export function resolveSpeakingNpcId(
  visibleNpcs: readonly GameSceneNpc[],
  speaker: string | undefined,
  speechVisible: boolean,
): string | null {
  if (!speechVisible || speaker === undefined || speaker === "player") return null;
  return visibleNpcs.some((npc) => npc.id === speaker) ? speaker : null;
}
