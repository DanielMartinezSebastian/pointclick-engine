import type { GameSceneConfig, GameVec2, GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import { UNIT } from "../../adventure-content/layout";
import { floorRow, pixelToWorld, rowToZ } from "./model";

/** The feet: the upper side of the floor (the row of the background David treads). */
export const FEET_Y = -2.3;
const W = 1920, H = 1080;
export type Vertex = { position: GameVec3; uv: GameVec2 };

/** Depth of the back wall: where the feet end (walkable area); if not, the floor. */
export function backZ(source: GameSceneConfig): number {
  const outline = source.ground?.walkable?.outline;
  if (outline?.length) return Math.min(...outline.map(([, z]) => z));
  return source.ground?.minZ !== undefined ? source.ground.minZ + 1.55 : rowToZ(H * .55);
}
export const frontZ = () => rowToZ(H);
/** Row of the background where the floor meets the wall, inside the frame. */
export const horizonRow = (back: number) => Math.max(0, Math.min(H, floorRow(back)));
const uv = ([px, py]: [number, number]): GameVec2 => [px / W, 1 - py / H];
/** A point of the background taken to the floor (below the horizon) or to the back wall (above it). */
export function backdropPoint(pixel: [number, number], back: number): GameVec3 {
  return pixel[1] >= horizonRow(back) ? pixelToWorld(pixel, rowToZ(pixel[1])) : pixelToWorld(pixel, back);
}
/**
 * Floor and back wall textured with the image of the scene. The game's camera is orthographic: the projection is affine, and it is enough to set the
 * UV at the corners.
 */
export function backdropQuads(back: number): { floor: Vertex[]; wall: Vertex[] } {
  const row = horizonRow(back);
  const quad = (top: number, bottom: number, z?: number) => ([[0, bottom], [W, bottom], [W, top], [0, top]] as [number, number][])
    .map((p) => ({ position: z === undefined ? pixelToWorld(p, rowToZ(p[1])) : pixelToWorld(p, z), uv: uv(p) }));
  return { floor: quad(row, H), wall: quad(0, row, back) };
}
/** Depth of the cardboard of a plane: its floor line; without one, against the background or in front of everything. */
export function planeZ(plane: ScenePlane, back: number, front: number): number {
  if (plane.baseZ !== undefined) return plane.baseZ;
  if (plane.depth < 0) return back + plane.depth * 10;
  return plane.depth > 0 ? front + 1 : back;
}
/** Outline of the plane in the frame (normalised): its mask, or its `rect`, or the whole frame. */
export function planeOutline(plane: ScenePlane): GameVec2[] {
  if (plane.mask && plane.mask.length >= 3) return plane.mask;
  const [x, y, w, h] = plane.rect ?? [0, 0, 1, 1];
  return [[x, y + h], [x + w, y + h], [x + w, y], [x, y]];
}
/** Vertices of the upright cardboard at `z`; the UV is that of its image (relative to `rect`) or of the background. */
export function planeCard(plane: ScenePlane, z: number): Vertex[] {
  const [rx, ry, rw, rh] = plane.rect ?? [0, 0, 1, 1];
  return planeOutline(plane).map(([fx, fy]) => ({ position: pixelToWorld([fx * W, fy * H], z),
    uv: plane.image ? [(fx - rx) / rw, 1 - (fy - ry) / rh] : [fx, 1 - fy] }));
}
/** Frame of the game's camera: visible width and height in the world. */
export const VIEW_SIZE: [number, number] = [W * UNIT, H * UNIT];
