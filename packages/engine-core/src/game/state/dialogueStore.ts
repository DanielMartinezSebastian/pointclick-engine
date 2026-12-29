import { create } from "./createStore";

/**
 * dialogueStore: state of the active conversation (dialogue tree).
 *
 * Not to be confused with dialogStore (the bubble of a single line). The dialogue engine (narrative/dialogue.ts) writes it; the store has no logic.
 */
export type DialogueChoiceView = {
  /** ORIGINAL position in `node.choices` (stable even if others are hidden). */
  index: number;
  /** i18n key of the text. */
  textKey: string;
};

export type DialogueStoreState = {
  activeDialogueId: string | null;
  nodeId: string | null;
  speaker?: string;
  lineKey?: string;
  /** Visible choices (already filtered by `when` and `once`). */
  choices: DialogueChoiceView[];
  enterNode: (dialogueId: string, nodeId: string, speaker?: string, lineKey?: string) => void;
  setChoices: (choices: DialogueChoiceView[]) => void;
  clear: () => void;
};

export const useDialogueStore = create<DialogueStoreState>((set) => ({
  activeDialogueId: null,
  nodeId: null,
  choices: [],
  enterNode: (dialogueId, nodeId, speaker, lineKey) =>
    set({ activeDialogueId: dialogueId, nodeId, speaker, lineKey, choices: [] }),
  setChoices: (choices) => set({ choices }),
  clear: () =>
    set({
      activeDialogueId: null,
      nodeId: null,
      speaker: undefined,
      lineKey: undefined,
      choices: [],
    }),
}));

/** Reads the state of the conversation without React. */
export function getDialogueState() {
  return useDialogueStore.getState();
}
