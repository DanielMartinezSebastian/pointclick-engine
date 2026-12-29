import { create } from "./createStore";

/**
 * dialogStore: state of the active line (speech bubble).
 *
 * Where `dialog:trigger`/`dialog:dismiss` go by default, when the runtime gets no `dialogAdapter`.
 */
export type DialogStoreState = {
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

export const useDialogStore = create<DialogStoreState>((set) => ({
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

/** Reads the state of the line without React. */
export function getDialogState() {
  return useDialogStore.getState();
}
