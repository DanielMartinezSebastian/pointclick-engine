import type { GameVec2, GameVec3 } from "../types";
import { sceneAuthoring, type SceneAuthoring } from "./sceneAuthoring";

/**
 * A point in authoring space (ADR-0019): the pixel of the reference background where it is seen and, if it is not resting on the floor at that very
 * pixel, the row of the floor under it (`floor`, that of its base or its feet). It is what anyone looking at the background can measure, be it a
 * person or a model with vision.
 */
export interface PixelPoint {
  px: GameVec2;
  floor?: number;
}

/** What is being placed: the world Y of each kind follows its own convention (`sceneAuthoring`). */
export type PointKind = "point" | "body" | "item";

const tenth = (n: number) => Math.round(n * 10) / 10;

/**
 * Conversion both ways between authoring space and the world of the engine. Pixels are rounded to tenths and the world to ten-thousandths: going back
 * and forth does not drift. Pure.
 */
export function sceneSpace(kit: SceneAuthoring = sceneAuthoring()) {
  const p = kit.projection;
  const floorRow = (z: number) => tenth(p.floorRow(z, kit.FEET_Y));
  /** Row of the floor -> z (that of `floorZ` in the kit). */
  const floorZ = (row: number) => kit.floorZ(row);
  const toPixels = (position: GameVec3, kind: PointKind = "point"): PixelPoint => {
    const [x, y, z] = position;
    // Bodies are measured by the feet; an item, by its own point. An item on the floor (at `ITEM_Y`) has no row (`itemAt`); one on top of something
    // (the flashlight on the crates) is treated as a point.
    const seen: GameVec3 = kind === "body" ? [x, y - 0.95, z] : position;
    const [px, py] = p.worldToPixel(seen).map(tenth) as GameVec2;
    if (kind === "item" && Math.abs(y - kit.ITEM_Y) < 1e-6) return { px: [px, py] };
    const row = floorRow(z);
    return Math.abs(row - py) < 0.05 ? { px: [px, py] } : { px: [px, py], floor: row };
  };
  // The same conventions as the kit, without its rounding to hundredths (which would move the pixel by up to a half): to ten-thousandths, going back
  // and forth is exact both ways.
  const fine = (v: GameVec3): GameVec3 => v.map((n) => Math.round(n * 10000) / 10000) as GameVec3;
  const toWorld = ({ px: [bx, by], floor }: PixelPoint, kind: PointKind = "point"): GameVec3 => {
    if (kind === "item" && floor === undefined) return fine([p.viewX(bx), kit.ITEM_Y, p.floorZ(by, kit.ITEM_Y)]);
    if (kind === "body" && floor === undefined) return fine([p.viewX(bx), kit.BODY_Y, p.floorZ(by, kit.FEET_Y)]);
    const z = p.floorZ(floor ?? by, kit.FEET_Y);
    const [x, y] = p.pixelToWorld([bx, by], z);
    return fine([x, kind === "body" ? y + 0.95 : y, z]);
  };
  /** Normalised `rect` of the frame <-> rectangle in pixels [x, y, width, height]. */
  const [width, height] = p.camera.frame;
  const rectToPixels = ([x, y, w, h]: readonly number[]): [number, number, number, number] => [tenth(x * width), tenth(y * height), tenth(w * width), tenth(h * height)];
  const pixelsToRect = ([x, y, w, h]: readonly number[]): [number, number, number, number] => [x / width, y / height, w / width, h / height];
  return { kit, floorRow, floorZ, toPixels, toWorld, rectToPixels, pixelsToRect };
}
export type SceneSpace = ReturnType<typeof sceneSpace>;
