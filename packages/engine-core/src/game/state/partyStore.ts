import { create } from "./createStore";
import type { GameVec3, InventorySlotsState } from "../types";

/** Where a playable character was left, and with what. */
export interface PartyMember {
  sceneId: string;
  position: GameVec3;
  inventory: InventorySlotsState;
}

/**
 * Flag with the character being played, for the conditions of the content (from the first switch on). An NPC with the id of a playable character does
 * not have to be hidden: while they are being played, it is not there.
 */
export const ACTIVE_PLAYER_FLAG = "player.active";

/** partyStore: the playable characters that are not being played (`act.playAs`). `active` is `null` in a game with a single character. */
export type PartyStoreState = {
  active: string | null;
  /** Who starts. */
  first: string | null;
  members: Record<string, PartyMember>;
  setParty: (active: string | null, members: Record<string, PartyMember>) => void;
  /** New game; with `first`, for another one. */
  reset: (first?: string | null) => void;
};

export const usePartyStore = create<PartyStoreState>((set) => ({
  active: null,
  first: null,
  members: {},
  setParty: (active, members) => set({ active, members }),
  reset: (first) => set((s) => { const start = first === undefined ? s.first : first; return { first: start, active: start, members: {} }; }),
}));

/** Reads the playable characters without React. */
export function getPartyState() {
  return usePartyStore.getState();
}
