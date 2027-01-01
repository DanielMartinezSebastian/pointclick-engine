import { create } from "./createStore";
import type { GameCharacter } from "../types";

/** characterStore: who is written in the content of the game, by their id. The runtime fills it in when it is created. */
export type CharacterStoreState = {
  characters: Readonly<Record<string, GameCharacter>>;
  setCharacters: (characters: Readonly<Record<string, GameCharacter>>) => void;
};

export const useCharacterStore = create<CharacterStoreState>((set) => ({
  characters: {},
  setCharacters: (characters) => set({ characters }),
}));

/** Reads them without React. */
export function getCharacterState() {
  return useCharacterStore.getState();
}
