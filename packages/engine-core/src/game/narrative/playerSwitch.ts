import type { CommandHandler } from "../commands/CommandHandler";
import type { GameEvent } from "../events/types";
import type { GamePlayerConfig } from "../runtime/types";
import { createEmptySlots, getInventoryState } from "../state/inventoryStore";
import { npcMotionKey, useNpcMotionStore } from "../state/npcMotionStore";
import { ACTIVE_PLAYER_FLAG, getPartyState, type PartyMember } from "../state/partyStore";
import { useSceneStore } from "../state/sceneStore";
import type { GameItemConfig } from "../runtime/types";

export interface PlayerSwitchDeps {
  players: readonly GamePlayerConfig[];
  getItem(id: string): GameItemConfig | undefined;
  emit(event: GameEvent): void;
}

/**
 * Registers `player:switch`: it stores where the one being played is and what they carry, and puts another where they were left (or where they start,
 * the first time; or where a script took them while they were an NPC). The one left behind stays in place: if the scene has an NPC with that id, it
 * shows up there.
 */
export function registerPlayerSwitch(commands: CommandHandler, { players, getItem, emit }: PlayerSwitchDeps): void {
  commands.register("player:switch", ({ playerId }) => {
    const party = getPartyState(), previous = party.active;
    if (previous === null || playerId === previous) return;
    const scene = useSceneStore.getState(), inventory = getInventoryState();
    const start = players.find(({ id }) => id === playerId);
    if (!start) { console.warn(`[runtime] player:switch: unknown playable character: ${playerId}`); return; }
    const fresh = (): PartyMember => {
      const slots = createEmptySlots(inventory.slots.length);
      (start.items ?? []).forEach((itemId, i) => { const item = getItem(itemId); if (item && i < slots.length) slots[i] = { id: item.id, name: item.name, spriteUrl: item.spriteUrl, quantity: 1 }; });
      return { sceneId: start.sceneId ?? scene.sceneId, position: start.position ?? [...scene.playerPosition], inventory: slots };
    };
    const known = party.members[playerId] ?? fresh(), actors = useNpcMotionStore.getState().actors;
    // While they were an NPC, a script may have taken them elsewhere.
    const moved = actors[npcMotionKey(known.sceneId, playerId)]?.position ?? (known.sceneId === scene.sceneId ? scene.npcPositions[playerId] : undefined);
    const next = moved ? { ...known, position: moved } : known, { [playerId]: _, ...others } = party.members;
    party.setParty(playerId, { ...others, [previous]: { sceneId: scene.sceneId, position: [...scene.playerPosition], inventory: inventory.slots } });
    inventory.setSlots(next.inventory);
    commands.execute({ type: "state:setFlag", name: ACTIVE_PLAYER_FLAG, value: playerId });
    if (scene.scene.npcs?.some(({ id }) => id === previous)) {
      const actor = actors[npcMotionKey(scene.sceneId, previous)];
      useNpcMotionStore.getState().setActor(scene.sceneId, previous, { facing: actor?.facing ?? "south", position: [...scene.playerPosition], moving: false });
    }
    if (next.sceneId !== scene.sceneId) commands.execute({ type: "scene:set", sceneId: next.sceneId, spawnPosition: next.position });
    else { scene.setPlayerWalkingState(null); commands.execute({ type: "player:place", position: next.position }); }
    emit({ type: "player:switched", playerId, previous });
  });
}
