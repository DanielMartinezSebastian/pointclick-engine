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

/** Un dibujo puesto a mano: qué imagen, dónde y a qué profundidad. */
export interface SpritePose {
  image: string;
  /** [x, y, ancho, alto] normalizados al encuadre del fondo, como en un sprite de escena. */
  rect: [number, number, number, number];
  /** Reflejado en horizontal. */
  flip?: boolean;
  /** z de mundo de sus pies, como `SceneSprite.baseZ`. */
  baseZ?: number;
  /** Lo que se suma a cada canal de color, de -255 a 255 (ver `toneAt`). */
  tone?: [number, number, number] | null;
}

export type SceneAnimationStoreState = {
  requests: Record<string, SceneAnimationRequest>;
  walks: Record<string, NpcWalkRequest>;
  /** Dibujos que el juego coloca instante a instante, por objetivo (`setPoses`). */
  poses: Record<string, SpritePose | null>;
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
  /**
   * Coloca dibujos a mano: el de `"player"`, el de un sprite de la escena o uno nuevo con cualquier otro id. Sustituyen a lo
   * que el motor dibujaría; `null` lo esconde y `undefined` se lo devuelve al motor. Para escenas con animación propia.
   */
  setPoses: (poses: Record<string, SpritePose | null | undefined>) => void;
  /** Devuelve al motor todos los dibujos. */
  clearPoses: () => void;
  reset: () => void;
};

let nextSeq = 0;

export const useSceneAnimationStore = create<SceneAnimationStoreState>((set, get) => ({
  requests: {},
  walks: {},
  poses: {},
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
  setPoses: (poses) => {
    const next = { ...get().poses };
    for (const [id, pose] of Object.entries(poses)) if (pose === undefined) delete next[id]; else next[id] = pose;
    set({ poses: next });
  },
  clearPoses: () => { if (Object.keys(get().poses).length) set({ poses: {} }); },
  reset: () => set({ requests: {}, walks: {}, poses: {}, face: null }),
}));

export function getSceneAnimationState() {
  return useSceneAnimationStore.getState();
}
