import { sceneProjection } from "../logic/sceneProjection";
import type { GameScene, GameVec2, GameVec3 } from "../types";
import { create } from "./createStore";

/** Where a script has the camera looking (`act.lookAt`), or its way back. */
export interface CameraLook {
  /** Another one for each order: that is how a camera knows that it has to set off. */
  id: number;
  sceneId: string;
  /** `"player"`, a character, a sprite or a hotspot of the scene, or a point of it (0 to 1, across and down). `null`: back to whoever it was following. */
  at: string | GameVec2 | null;
  /** How far a point is, like the planes. That of a sprite is its own. */
  depth?: number;
  /** How much closer than usual: 2 is twice as big. */
  zoom?: number;
  /** How long it takes to get there. */
  ms: number;
}

export type CameraLookStoreState = { look: CameraLook | null; order: (look: Omit<CameraLook, "id">) => number };

export const useCameraLookStore = create<CameraLookStoreState>((set, get) => ({
  look: null,
  order: (look) => {
    const id = (get().look?.id ?? 0) + 1;
    set({ look: { ...look, id } });
    return id;
  },
}));

export const getCameraLookState = () => useCameraLookStore.getState();

type LookScene = Pick<GameScene, "ground"> & Partial<Pick<GameScene, "npcs" | "sprites" | "hotspots">>;

/**
 * Where what is looked at is in the background (0 to 1, across and down), with the camera at rest, and how far. `null` for the player, who has a
 * following of their own, and for what is not there. Pure.
 */
export function lookPoint({ at, depth = 0 }: Pick<CameraLook, "at" | "depth">, scene: LookScene, npcPositions: Readonly<Record<string, GameVec3>> = {}): { at: GameVec2; depth: number } | null {
  if (at === null || at === "player") return null;
  if (typeof at !== "string") return { at, depth };
  const inBackground = ([x, y, z]: GameVec3): GameVec2 => {
    const projection = sceneProjection(), [width, height] = projection.camera.frame;
    const [px, py] = projection.worldToPixel([x - (scene.ground.minX + scene.ground.maxX) / 2, y, z]);
    return [px / width, py / height];
  };
  const npc = npcPositions[at] ?? scene.npcs?.find(({ id }) => id === at)?.position;
  if (npc) return { at: inBackground(npc), depth: 0 };
  const sprite = scene.sprites?.find(({ id }) => id === at);
  // Its first animation may be empty: something that is not seen until it falls.
  const rect = sprite && [sprite.animations[sprite.animation], ...Object.values(sprite.animations)].find((one) => one?.frames[0])?.frames[0]?.rect;
  if (rect) return { at: [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2], depth: sprite.depth ?? 0 };
  const hotspot = scene.hotspots?.find(({ id }) => id === at);
  return hotspot ? { at: inBackground(hotspot.position), depth: 0 } : null;
}

/** How much of the way has been done after `elapsed` of `ms`: it sets off and arrives gently. Pure. */
export function lookProgress(elapsed: number, ms: number): number {
  const t = ms > 0 ? Math.min(1, Math.max(0, elapsed / ms)) : 1;
  return t * t * (3 - 2 * t);
}
