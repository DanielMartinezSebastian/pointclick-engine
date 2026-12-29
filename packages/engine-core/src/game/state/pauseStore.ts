import { create } from "./createStore";

/**
 * pauseStore: the game is stopped (pause menu).
 *
 * The runtime writes it (`runtime.pause()` / `runtime.resume()`) and the renderer reads it to stop moving the scene.
 */
export type PauseStoreState = {
  paused: boolean;
  setPaused: (paused: boolean) => void;
};

export const usePauseStore = create<PauseStoreState>((set) => ({
  paused: false,
  setPaused: (paused) => set({ paused }),
}));

/** Reads the pause without React. */
export function getPauseState() {
  return usePauseStore.getState();
}
