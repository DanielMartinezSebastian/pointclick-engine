import { create } from "./createStore";

import type { NpcFacing } from "../types";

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

/** Destino de un NPC (`act.npcWalkTo`): `position` null vuelve a seguir al jugador. */
export interface NpcWalkRequest {
  position: [number, number, number] | null;
  seq: number;
  done: boolean;
}

export type SceneAnimationStoreState = {
  requests: Record<string, SceneAnimationRequest>;
  walks: Record<string, NpcWalkRequest>;
  /** Última orden de girar al jugador (`act.face`): el renderer lo deja de pie mirando a `facing`. */
  face: { facing: NpcFacing; seq: number } | null;
  facePlayer: (facing: NpcFacing) => void;
  /** Manda al NPC `id` a `position` (o a seguir al jugador con null) y devuelve su `seq`. */
  walkNpc: (id: string, position: [number, number, number] | null) => number;
  /** Marca llegado el destino `seq` de `id` (si sigue siendo el vigente). */
  arrive: (id: string, seq: number) => void;
  /** Pide `animation` a `target` y devuelve su `seq`. */
  play: (target: string, animation: string) => number;
  /** Marca terminada la petición `seq` de `target` (si sigue siendo la vigente). */
  finish: (target: string, seq: number) => void;
  reset: () => void;
};

let nextSeq = 0;

export const useSceneAnimationStore = create<SceneAnimationStoreState>((set, get) => ({
  requests: {},
  walks: {},
  face: null,
  facePlayer: (facing) => set({ face: { facing, seq: ++nextSeq } }),
  walkNpc: (id, position) => {
    const seq = ++nextSeq;
    set({ walks: { ...get().walks, [id]: { position, seq, done: position === null } } });
    return seq;
  },
  arrive: (id, seq) => {
    const current = get().walks[id];
    if (!current || current.seq !== seq || current.done) return;
    set({ walks: { ...get().walks, [id]: { ...current, done: true } } });
  },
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
  reset: () => set({ requests: {}, walks: {}, face: null }),
}));

export function getSceneAnimationState() {
  return useSceneAnimationStore.getState();
}
