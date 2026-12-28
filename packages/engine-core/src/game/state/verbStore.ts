import { create } from "./createStore";
import type { GameVerb, Verb } from "../types";

/** Los verbos de fábrica, por preferencia: el primero que tenga algo que hacer es el de un clic. */
export const DEFAULT_VERBS: readonly GameVerb[] = [{ id: "talk" }, { id: "use" }, { id: "look" }];

/**
 * verbStore — los verbos del juego y la orden a medio decir («dar», «dar plátano a…»).
 *
 * Con un verbo elegido, el siguiente clic en un hotspot lo ejecuta en lugar de abrir el menú, y se suelta. Es lo que
 * necesita un panel de verbos: escribe aquí y pinta lo que lea.
 */
export type VerbStoreState = {
  verbs: readonly GameVerb[];
  selected: Verb | null;
  /** El ítem de la orden, si ya se ha elegido. */
  itemId: string | null;
  setVerbs: (verbs: readonly GameVerb[]) => void;
  /** Elige un verbo (y el ítem con el que se hace); `null` lo suelta. */
  select: (verb: Verb | null, itemId?: string | null) => void;
};

export const useVerbStore = create<VerbStoreState>((set) => ({
  verbs: DEFAULT_VERBS,
  selected: null,
  itemId: null,
  setVerbs: (verbs) => set({ verbs, selected: null, itemId: null }),
  select: (selected, itemId = null) => set({ selected, itemId: selected === null ? null : itemId }),
}));

/** Lee los verbos sin React. */
export function getVerbState() {
  return useVerbStore.getState();
}
