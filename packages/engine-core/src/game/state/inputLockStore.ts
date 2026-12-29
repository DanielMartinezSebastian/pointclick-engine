import { create } from "./createStore";

/**
 * inputLockStore: the player's input is locked while a script runs.
 *
 * The sequencer writes it (action `lockInput`) and the renderer reads it to ignore clicks and joystick. The sequencer always releases it when the
 * script that locked it ends or is cancelled.
 */
export type InputLockStoreState = {
  inputLocked: boolean;
  setInputLocked: (locked: boolean) => void;
};

export const useInputLockStore = create<InputLockStoreState>((set) => ({
  inputLocked: false,
  setInputLocked: (locked) => set({ inputLocked: locked }),
}));

/** Reads the input lock without React. */
export function getInputLockState() {
  return useInputLockStore.getState();
}
