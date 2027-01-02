import type { GameVec3 } from "@pointclick-engine/engine-core";

type Triple = readonly [number, number, number];
export interface Box { min: Triple; max: Triple }
/** What gives in when she goes by: where on the floor it notices her (x, z and how far), and the box that breaks. */
export interface Receptor extends Box { id: string; near: Triple }

/** How a room is seen: as if it were a picture 3:2 (`width` x `height`, measured where z = 0) painted from a fixed place. */
export interface SignalRoom {
  picture: { width: number; height: number };
  /** What she takes of the height of the screen at z = 0, in %, before anybody goes closer. */
  size: number;
  receptors: readonly Receptor[];
  /** What never breaks: the clues. */
  safe?: readonly Box[];
}
/** The same place to look from in every room: eye, how far from z = 0, and how far down the picture the horizon is. */
export const LENS = { eye: 4.6, distance: 26, horizon: 0.56 } as const;
/** The camera that a scene declares: the pass takes it from there. */
export const SIGNAL_CAMERA = { view: { position: [0, LENS.eye, LENS.distance] as GameVec3, target: [0, LENS.eye, 0] as GameVec3 } };
