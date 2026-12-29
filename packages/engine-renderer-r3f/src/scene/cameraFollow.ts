import { Euler, Vector3 } from "three";
import {
  type ConditionContext,
  type GameScene,
  type GameVec2,
  type GameVec3,
  type SceneLight,
  type ScenePixelArt,
  type ScenePlane,
  type SceneSprite,
} from "@pointclick-engine/engine-core";
import { scoped, planeEmittedLights, planeParallaxShift, visiblePlanes } from "@pointclick-engine/engine-core/advanced";

import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "./cameraConstants";

/** "Up" vector of the fixed camera, in the world (the camera is tilted by `CAMERA_ROTATION`). */
export const CAMERA_UP: GameVec3 = (() => {
  const v = new Vector3(0, 1, 0).applyEuler(new Euler(...CAMERA_ROTATION));
  return [v.x, v.y, v.z];
})();

// How far the camera of this frame is from `CAMERA_POSITION`, in units of the view (right, up). The camera controller writes it, and the planes and
// whatever goes in them read it.
const followOffset = scoped<GameVec2>(() => [0, 0]);

export function getCameraFollowOffset(): GameVec2 {
  return followOffset.get();
}

export function setCameraFollowOffset(offset: GameVec2): void {
  followOffset.set(offset);
}

/** What a pixel of the game measures in the world, across and up; `null` if the scene is not pixel art. `height` is that of the background. Pure. */
export const pixelStep = (pixelArt: ScenePixelArt | undefined, height: number): GameVec2 | null =>
  pixelArt ? [(height / pixelArt.frame[1]) * pixelArt.scale[0], (height / pixelArt.frame[1]) * pixelArt.scale[1]] : null;

/** A shift in whole pixels of the game: in pixel art nothing moves by halves. Without a step, as it is. Pure. */
export const toPixels = (shift: GameVec2, step: GameVec2 | null): GameVec2 => (step ? [Math.round(shift[0] / step[0]) * step[0], Math.round(shift[1] / step[1]) * step[1]] : shift);

/** An offset in the view (right, up) taken to the world. Pure. */
export function viewToWorld(shift: GameVec2): GameVec3 {
  return [shift[0], CAMERA_UP[1] * shift[1], CAMERA_UP[2] * shift[1]];
}

/** Where `point` is in the view relative to the camera at rest (right from `centerX`, up). Pure. */
export function worldToView(point: GameVec3, centerX: number): GameVec2 {
  const up =
    (point[0] - CAMERA_POSITION[0]) * CAMERA_UP[0] +
    (point[1] - CAMERA_POSITION[1]) * CAMERA_UP[1] +
    (point[2] - CAMERA_POSITION[2]) * CAMERA_UP[2];
  return [point[0] - centerX, up];
}

/**
 * World offset of whatever belongs to the plane `planeId` (hotspots, zones, items), with the camera shifted by `offset`: the `planeParallaxShift` of
 * its `depth`, taken to the world. Without a plane (or if it does not exist), [0, 0, 0]. Pure.
 */
export function planeWorldOffset(
  planes: readonly ScenePlane[] | undefined,
  planeId: string | undefined,
  offset: GameVec2,
): GameVec3 {
  if (!planeId) return [0, 0, 0];
  const plane = planes?.find((p) => p.id === planeId);
  if (!plane) return [0, 0, 0];
  return viewToWorld(planeParallaxShift(plane.depth, offset));
}

/** Direction the fixed camera looks in, in the world. */
const CAMERA_DIR: GameVec3 = (() => {
  const v = new Vector3(0, 0, -1).applyEuler(new Euler(...CAMERA_ROTATION));
  return [v.x, v.y, v.z];
})();
/** Distance from the plane of the background to the camera (`SceneBackgroundPlane`). */
const BACKGROUND_DISTANCE = 10;
/** World width and height of the background (1920×1080 at `WORLD_VIEW_HEIGHT`). */
const BACKGROUND_SIZE: GameVec2 = [WORLD_VIEW_HEIGHT * (16 / 9), WORLD_VIEW_HEIGHT];

/**
 * The point of the world seen at the normalised point `point` of a plane (origin at the top left), at the depth of the plane (`baseZ`, or the back of
 * the floor `ground.minZ`), with the parallax offset of the plane. Whatever is painted or lit at that point of the plane falls there: it is the
 * `mapToWorld` of `planeEmittedLights`. Pure.
 */
export function planePointToWorld(
  plane: ScenePlane,
  point: GameVec2,
  ground: Pick<GameScene["ground"], "minX" | "maxX" | "minZ">,
  offset: GameVec2,
): GameVec3 {
  const centerX = (ground.minX + ground.maxX) / 2;
  // `point` is in coordinates of the image of the plane: `rect` places it in the frame.
  const [rx, ry, rw, rh] = plane.rect ?? [0, 0, 1, 1];
  const right = (rx + point[0] * rw - 0.5) * BACKGROUND_SIZE[0];
  const up = (0.5 - (ry + point[1] * rh)) * BACKGROUND_SIZE[1];
  const p0: GameVec3 = [
    centerX + right,
    CAMERA_POSITION[1] + CAMERA_DIR[1] * BACKGROUND_DISTANCE + CAMERA_UP[1] * up,
    CAMERA_POSITION[2] + CAMERA_DIR[2] * BACKGROUND_DISTANCE + CAMERA_UP[2] * up,
  ];
  // The same point of the screen (orthographic camera) at the depth of the plane.
  const t = ((plane.baseZ ?? ground.minZ) - p0[2]) / CAMERA_DIR[2];
  const shift = viewToWorld(planeParallaxShift(plane.depth, offset));
  return [p0[0] + CAMERA_DIR[0] * t + shift[0], p0[1] + CAMERA_DIR[1] * t + shift[1], p0[2] + CAMERA_DIR[2] * t + shift[2]];
}

/**
 * Lights that the visible living planes of the scene emit at `timeMs` (`planeEmittedLights`), in the world and with the offset of their plane.
 * Without living planes, `[]`. Pure.
 */
export function sceneEmittedLights(
  scene: Pick<GameScene, "planes" | "ground">,
  ctx: ConditionContext,
  timeMs: number,
  offset: GameVec2,
): SceneLight[] {
  if (!scene.planes?.some((p) => p.living?.emit)) return [];
  return visiblePlanes(scene.planes, ctx)
    .filter((plane) => plane.living?.emit)
    .flatMap((plane) => planeEmittedLights(plane, timeMs, (p) => planePointToWorld(plane, p, scene.ground, offset)));
}

/** Painting order of an actor (player, NPC, item) with its feet at `z`: its z if the scene sorts by the feet. */
export function actorRenderOrder(scene: Pick<GameScene, "planes" | "sprites">, z: number): number {
  return scene.planes?.some((p) => p.baseZ !== undefined) || scene.sprites?.some((s) => s.baseZ !== undefined) ? z : 0;
}

/** Painting order right above the background (-100) for the planes behind without `baseZ`. */
const BEHIND_ORDER = -99.6;
/** Painting order of the planes in front without `baseZ`: above everything except the bubbles (20000). */
const FRONT_ORDER = 10000;

/**
 * Painting order of a plane (index `index` in the scene), on the same axis as `actorRenderOrder`: with `baseZ`, a little before an actor at that z
 * (the actor on the line stays in front); without it, right above the background or above everything. Pure.
 */
export function planeRenderOrder(plane: ScenePlane, index: number): number {
  if (plane.baseZ !== undefined) return plane.baseZ - 0.001;
  return plane.depth > 0 ? FRONT_ORDER + index : BEHIND_ORDER + index / 1000;
}

/**
 * Painting order of a scene sprite: that of a plane at the same place. With a `depth` it goes right after the planes that are as far as it is, or
 * further, and before the closer ones. Pure.
 */
export function spriteRenderOrder(sprite: Pick<SceneSprite, "id" | "baseZ" | "depth">, index: number, planes: readonly ScenePlane[] = []): number {
  if (sprite.depth === undefined || sprite.baseZ !== undefined || sprite.depth > 0) return planeRenderOrder({ id: sprite.id, depth: sprite.depth ?? 0, baseZ: sprite.baseZ } as ScenePlane, index);
  const last = planes.reduce((found, plane, i) => (plane.baseZ === undefined && plane.depth <= sprite.depth! ? i : found), -1);
  return BEHIND_ORDER + (last + 0.5 + index / 1000) / 1000;
}
