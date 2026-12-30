import { create } from "./createStore";

/**
 * What is being said now: one line, with or without a bubble. Conversations, with their answers, are in `dialogueStore`.
 *
 * Where `dialog:trigger`/`dialog:dismiss` go by default, when the runtime gets no `dialogAdapter`.
 */
export type SpeechStoreState = {
  text: string;
  key: string | undefined;
  /** Who speaks (optional; only the script sequencer sets it). */
  speaker?: string;
  /** Name of its recording (the renderer looks it up in its voices). */
  voice?: string;
  /** How long it lasts if it is not heard (ms); without it, as its text needs. */
  ms?: number;
  visible: boolean;
  /** Goes up on every `show()`, so that the speech bubble animates again. */
  triggerCount: number;
  show: (text: string, key?: string, speaker?: string, line?: { voice?: string; ms?: number }) => void;
  dismiss: () => void;
};

export const useSpeechStore = create<SpeechStoreState>((set) => ({
  text: "",
  key: undefined,
  visible: false,
  triggerCount: 0,
  show: (text, key, speaker, line) =>
    set((s) => ({
      text,
      key,
      speaker,
      voice: line?.voice,
      ms: line?.ms,
      visible: true,
      triggerCount: s.triggerCount + 1,
    })),
  dismiss: () => set({ visible: false }),
}));

/** The same, without React. */
export function getSpeechState() {
  return useSpeechStore.getState();
}

/** @deprecated It is `useSpeechStore`: too close to `useDialogueStore`, the conversations. It goes in 1.0. */
export const useDialogStore = useSpeechStore;
/** @deprecated It is `getSpeechState`. */
export const getDialogState = getSpeechState;
/** @deprecated It is `SpeechStoreState`. */
export type DialogStoreState = SpeechStoreState;
