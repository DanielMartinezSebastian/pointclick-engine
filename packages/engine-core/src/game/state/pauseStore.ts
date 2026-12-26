import { create } from "./createStore";

/**
 * pauseStore — la partida está detenida (menú de pausa).
 *
 * Lo escribe el runtime (`runtime.pause()` / `runtime.resume()`) y lo lee el renderer para
 * dejar de avanzar la escena.
 */
export type PauseStoreState = {
  paused: boolean;
  setPaused: (paused: boolean) => void;
};

export const usePauseStore = create<PauseStoreState>((set) => ({
  paused: false,
  setPaused: (paused) => set({ paused }),
}));

/** Lee la pausa sin React. */
export function getPauseState() {
  return usePauseStore.getState();
}
