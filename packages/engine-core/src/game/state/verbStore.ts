import { create } from "./createStore";
import type { GameVerb, Verb } from "../types";

/** The built-in verbs, by preference: the first one with something to do is the one a click does. */
export const DEFAULT_VERBS: readonly GameVerb[] = [{ id: "talk" }, { id: "use" }, { id: "look" }];

/**
 * verbStore: the verbs of the game and the half-said order ("give", "give banana to…").
 *
 * With a chosen verb, the next click on a hotspot does it instead of opening the menu, and the verb is let go. It is what a verb panel needs: write
 * here, and paint what it reads.
 */
export type VerbStoreState = {
  verbs: readonly GameVerb[];
  selected: Verb | null;
  /** The item of the order, if it has already been chosen. */
  itemId: string | null;
  setVerbs: (verbs: readonly GameVerb[]) => void;
  /** Chooses a verb (and the item it is done with); `null` lets it go. */
  select: (verb: Verb | null, itemId?: string | null) => void;
};

export const useVerbStore = create<VerbStoreState>((set) => ({
  verbs: DEFAULT_VERBS,
  selected: null,
  itemId: null,
  setVerbs: (verbs) => set({ verbs, selected: null, itemId: null }),
  select: (selected, itemId = null) => set({ selected, itemId: selected === null ? null : itemId }),
}));

/** Reads the verbs without React. */
export function getVerbState() {
  return useVerbStore.getState();
}
