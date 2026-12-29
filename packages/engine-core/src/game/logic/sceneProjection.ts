import type { GameVec2, GameVec3 } from "../types";

/**
 * The fixed camera of a scene: orthographic, at `position`, tilted `tilt` radians in x, with `viewHeight` world units visible from top to bottom and
 * the reference background of `frame` pixels filling the whole view. It is the only definition in the engine: renderer, content and tools read it
 * from here.
 */
export interface SceneCamera {
  position: GameVec3;
  tilt: number;
  viewHeight: number;
  frame: GameVec2;
}

export const DEFAULT_SCENE_CAMERA: SceneCamera = { position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [1920, 1080] };

/**
 * Conversions between pixels of the background (origin at the top left) and world, for a camera. `offset` is how far the camera has moved from its
 * rest along its right/up axes (following the player).
 */
export interface SceneProjection {
  camera: SceneCamera;
  /** World units per pixel of the background (the same in x and in y). */
  unit: number;
  /** Visible width in the world. */
  viewWidth: number;
  cos: number;
  sin: number;
  /** World x of the column `px` (with the camera at rest). */
  viewX(px: number): number;
  /** Vertical coordinate of the view (upwards, centred) of the row `py`. */
  viewY(py: number): number;
  /** z of the point at height `y` that is seen on row `row`. */
  floorZ(row: number, y: number): number;
  /** Row where the point at height `y` and depth `z` is seen. */
  floorRow(z: number, y: number): number;
  /** Height of the point that is seen on row `row` at depth `z`. */
  heightAt(row: number, z: number): number;
  /** World height of something upright that measures `pixels` on the background (the tilt shortens it). */
  pixelsToHeight(pixels: number): number;
  heightToPixels(height: number): number;
  worldToPixel(point: GameVec3, offset?: GameVec2): GameVec2;
  pixelToWorld(pixel: GameVec2, z: number, offset?: GameVec2): GameVec3;
}

/** Pure. The formulas are those of `adventure-content/layout.ts` (same order of operations). */
export function sceneProjection(camera: SceneCamera = DEFAULT_SCENE_CAMERA): SceneProjection {
  const [cx, cy, cz] = camera.position;
  const [width, height] = camera.frame;
  const cos = Math.cos(camera.tilt), sin = Math.sin(camera.tilt), unit = camera.viewHeight / height;
  const viewX = (px: number) => (px - width / 2) * unit + cx;
  const viewY = (py: number) => (height / 2 - py) * unit;
  return {
    camera, unit, viewWidth: width * unit, cos, sin, viewX, viewY,
    floorZ: (row, y) => cz + (viewY(row) - (y - cy) * cos) / sin,
    floorRow: (z, y) => height / 2 - ((y - cy) * cos + (z - cz) * sin) / unit,
    heightAt: (row, z) => cy + (viewY(row) - (z - cz) * sin) / cos,
    pixelsToHeight: (pixels) => (pixels * unit) / cos,
    heightToPixels: (h) => (h * cos) / unit,
    worldToPixel: ([x, y, z], offset = [0, 0]) =>
      [width / 2 + (x - cx - offset[0]) / unit, height / 2 - ((y - cy) * cos + (z - cz) * sin - offset[1]) / unit],
    pixelToWorld: ([px, py], z, offset = [0, 0]) =>
      [(px - width / 2) * unit + cx + offset[0], cy + ((height / 2 - py) * unit + offset[1] - (z - cz) * sin) / cos, z],
  };
}
