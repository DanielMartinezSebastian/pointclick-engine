import { create } from "./createStore";
import type { GameVec3, InventorySlotsState } from "../types";

/** Dónde se quedó un personaje jugable, y con qué. */
export interface PartyMember {
  sceneId: string;
  position: GameVec3;
  inventory: InventorySlotsState;
}

/**
 * Marca con el personaje que se maneja, para las condiciones del contenido (desde el primer cambio). Un NPC con el id de un personaje
 * jugable no hace falta esconderlo: mientras se le maneja, no está.
 */
export const ACTIVE_PLAYER_FLAG = "player.active";

/**
 * partyStore — los personajes jugables que no se están manejando (`act.playAs`). `active` es `null` en un juego de un solo personaje.
 */
export type PartyStoreState = {
  active: string | null;
  /** Con quién se empieza. */
  first: string | null;
  members: Record<string, PartyMember>;
  setParty: (active: string | null, members: Record<string, PartyMember>) => void;
  /** Partida nueva; con `first`, para otro juego. */
  reset: (first?: string | null) => void;
};

export const usePartyStore = create<PartyStoreState>((set) => ({
  active: null,
  first: null,
  members: {},
  setParty: (active, members) => set({ active, members }),
  reset: (first) => set((s) => { const start = first === undefined ? s.first : first; return { first: start, active: start, members: {} }; }),
}));

/** Lee los personajes jugables sin React. */
export function getPartyState() {
  return usePartyStore.getState();
}
