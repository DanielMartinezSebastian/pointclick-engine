import { create } from "./createStore";

import type { NpcFacing } from "../types";

/**
 * sceneAnimationStore: animations asked for by the scripts (`act.animate`).
 *
 * The sequencer writes down here, by target (`"player"`, the id of an NPC or that of a scene sprite), which animation it should play; the renderer
 * plays it and marks it as finished (`finish`), which is what `act.animate(..., { wait: true })` waits for. Each request carries a `seq`, so as not
 * to take one for the next one of the same target. It is not saved with the game: it is only how things look.
 */
export interface SceneAnimationRequest {
  animation: string;
  seq: number;
  done: boolean;
}

/** Destination of an NPC (`act.npcWalkTo`): a null `position` goes back to following the player. */
export interface NpcWalkRequest {
  position: [number, number, number] | null;
  seq: number;
  done: boolean;
}

/** A drawing placed by hand: which image, where and at what depth. */
export interface SpritePose {
  image: string;
  /** [x, y, width, height] normalised to the frame of the background, as in a scene sprite. */
  rect: [number, number, number, number];
  /** Mirrored left to right. */
  flip?: boolean;
  /** World z of its feet, like `SceneSprite.baseZ`. */
  baseZ?: number;
  /** What is added to each colour channel, from -255 to 255 (see `toneAt`). */
  tone?: [number, number, number] | null;
  /** The lights of the scene light it, as in `SceneSprite.receivesLight`; and its normals, if it has them. */
  receivesLight?: boolean;
  normal?: string;
  rimLight?: { strength: number; width?: number };
  castShadow?: boolean;
}

export type SceneAnimationStoreState = {
  requests: Record<string, SceneAnimationRequest>;
  walks: Record<string, NpcWalkRequest>;
  /** Drawings that the game places instant by instant, by target (`setPoses`). */
  poses: Record<string, SpritePose | null>;
  /** Last order to turn the player (`act.face`): the renderer leaves them standing, looking at `facing`. */
  face: { facing: NpcFacing; seq: number } | null;
  facePlayer: (facing: NpcFacing) => void;
  /** Sends the NPC `id` to `position` (or to follow the player, with null) and returns its `seq`. */
  walkNpc: (id: string, position: [number, number, number] | null) => number;
  /** Marks the destination `seq` of `id` as reached (if it is still the current one). */
  arrive: (id: string, seq: number) => void;
  /** Asks `target` for `animation` and returns its `seq`. */
  play: (target: string, animation: string) => number;
  /** Marks the request `seq` of `target` as finished (if it is still the current one). */
  finish: (target: string, seq: number) => void;
  /**
   * Places drawings by hand: that of `"player"`, that of a sprite of the scene or a new one with any other id. They replace what the engine would
   * draw; `null` hides it and `undefined` gives it back to the engine. For scenes with an animation of their own.
   */
  setPoses: (poses: Record<string, SpritePose | null | undefined>) => void;
  /** Gives every drawing back to the engine. */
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
