import { create } from "zustand";

/**
 * sceneAnimationStore — animaciones pedidas por los guiones (`act.animate`).
 *
 * El secuenciador anota aquí, por objetivo (`"player"`, el id de un NPC o el de un sprite de escena), qué
 * animación debe reproducir; el renderer la reproduce y la marca como terminada (`finish`), que es lo que
 * espera `act.animate(..., { wait: true })`. Cada petición lleva un `seq` para no confundir una con la
 * siguiente del mismo objetivo. No se guarda en la partida: es estado de presentación.
 */
export interface SceneAnimationRequest {
  animation: string;
  seq: number;
  done: boolean;
}

export type SceneAnimationStoreState = {
  requests: Record<string, SceneAnimationRequest>;
  /** Pide `animation` a `target` y devuelve su `seq`. */
  play: (target: string, animation: string) => number;
  /** Marca terminada la petición `seq` de `target` (si sigue siendo la vigente). */
  finish: (target: string, seq: number) => void;
  reset: () => void;
};

let nextSeq = 0;

export const useSceneAnimationStore = create<SceneAnimationStoreState>((set, get) => ({
  requests: {},
  play: (target, animation) => {
    const seq = ++nextSeq;
    set({ requests: { ...get().requests, [target]: { animation, seq, done: false } } });
    return seq;
  },
  finish: (target, seq) => {
    const current = get().requests[target];
    if (!current || current.seq !== seq || current.done) return;
    set({ requests: { ...get().requests, [target]: { ...current, done: true } } });
  },
  reset: () => set({ requests: {} }),
}));

export function getSceneAnimationState() {
  return useSceneAnimationStore.getState();
}
