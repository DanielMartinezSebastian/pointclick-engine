import type { GameSceneHotspot, GameSceneNpc, GameVec3, Verb } from "../types";
import type { Branch } from "./actions";

/**
 * Default click box of an NPC turned into a hotspot (half extents in the world). It covers a default-sized sprite from head to toe; `npc.clickBox`
 * replaces it.
 */
export const NPC_HOTSPOT_HALF_SIZE: GameVec3 = [1.1, 2.9, 0.5];
/** Default offset of the centre of the box from `npc.position` (which is at hip height). */
export const NPC_HOTSPOT_OFFSET: GameVec3 = [0, 2, 0];

/**
 * Turns an NPC into a hotspot to reuse `hotspot:interact` (verbs, branches, approach). Pure. `dialogueId` is the same as `verbs.talk = [{ do: [{
 * startDialogue }] }]`; an explicit `verbs.talk` of the NPC comes before the shortcut.
 */
export function npcToHotspot(npc: GameSceneNpc): GameSceneHotspot {
  let verbs: Partial<Record<Verb, Branch[]>> | undefined = npc.verbs;
  if (npc.dialogueId !== undefined && !npc.verbs?.talk) {
    verbs = { ...npc.verbs, talk: [{ do: [{ startDialogue: npc.dialogueId }] }] };
  }
  const defaultOffset: GameVec3 = npc.height === undefined ? NPC_HOTSPOT_OFFSET : [0, npc.height / 2 - 0.95, 0];
  const defaultSize: GameVec3 = npc.height === undefined ? NPC_HOTSPOT_HALF_SIZE : [1.1 * npc.height / 5.8, npc.height / 2, 0.5];
  const offset = npc.clickBox?.offset ?? defaultOffset;
  const conditions = [npc.visibleWhen, npc.clickableWhen].filter((c) => c !== undefined);
  return {
    id: npc.id,
    label: npc.name,
    position: [npc.position[0] + offset[0], npc.position[1] + offset[1], npc.position[2] + offset[2]],
    halfSize: npc.clickBox?.halfSize ?? defaultSize,
    ...(conditions.length ? { visibleWhen: conditions.length > 1 ? { all: conditions } : conditions[0] } : {}),
    ...(npc.hasCollision !== undefined ? { hasCollision: npc.hasCollision } : {}),
    ...(npc.approach !== undefined ? { approach: npc.approach } : {}),
    ...(npc.approachFacing !== undefined ? { approachFacing: npc.approachFacing } : {}),
    ...(verbs !== undefined ? { verbs } : {}),
    ...(npc.defaultVerb !== undefined ? { defaultVerb: npc.defaultVerb } : {}),
    ...(npc.withItem !== undefined ? { withItem: npc.withItem } : {}),
    ...(npc.useItem !== undefined ? { useItem: npc.useItem } : {}),
    ...(npc.useItemDefault !== undefined ? { useItemDefault: npc.useItemDefault } : {}),
  };
}
