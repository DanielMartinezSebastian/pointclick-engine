import type { GameSceneWalkable, GameSceneWall, GameVec2, GameVec3, SceneDepthScale } from "../types";
import { characterHeightAt } from "./depthScale";
import { DEFAULT_SCENE_CAMERA, sceneProjection, type SceneCamera } from "./sceneProjection";

/** A point of the reference background, in pixels (origin at the top left). */
export type BgPoint = [bx: number, by: number];

export interface SceneAuthoringOptions {
  camera?: SceneCamera;
  /** Height of the floor (that of the collider; the feet are 0.2 above it). -2.5 by default. */
  groundY?: number;
  /** Margin between the middle of the player and the edge of the floor (`PLAYER_BOUND_MARGIN` in the renderer). */
  playerMargin?: number;
  /** Half the width of the floor, centred on x = 0, and its front edge. */
  groundHalfWidth?: number;
  nearZ?: number;
}

/**
 * Authoring kit: write a scene in pixels of the background and get world units. What Y means: the feet are 0.2 above `groundY`; `playerSpawn` and the
 * NPCs use the middle of the body (+1.15 above `groundY`); items on the floor, +0.85. Values are rounded to hundredths (readable content). Pure.
 */
export function sceneAuthoring(options: SceneAuthoringOptions = {}) {
  const projection = sceneProjection(options.camera ?? DEFAULT_SCENE_CAMERA);
  const GROUND_Y = options.groundY ?? -2.5;
  const FEET_Y = GROUND_Y + 0.2, BODY_Y = GROUND_Y + 1.15, ITEM_Y = GROUND_Y + 0.85;
  /** From the feet to the middle of the body (BODY_Y - FEET_Y, written as it is so as not to carry floating point errors). */
  const BODY_ABOVE_FEET = 0.95;
  const PLAYER_MARGIN = options.playerMargin ?? 1.55, HALF_WIDTH = options.groundHalfWidth ?? 17, NEAR_Z = options.nearZ ?? 40;
  const UNIT = projection.unit, COS = projection.cos;
  const [BG_WIDTH, BG_HEIGHT] = projection.camera.frame;
  const round = (n: number) => Math.round(n * 100) / 100;
  const { viewX, heightAt } = projection;

  /** z of the point of the floor (at height `y`, the feet by default) that is seen on row `by`. */
  const floorZ = (by: number, y = FEET_Y) => round(projection.floorZ(by, y));
  /** A floor centred on x = 0 whose feet reach row `backBy` (where the floor meets the wall). */
  const groundBehind = (backBy: number) => ({ minX: -HALF_WIDTH, maxX: HALF_WIDTH, minZ: round(floorZ(backBy) - PLAYER_MARGIN), maxZ: NEAR_Z, y: GROUND_Y });
  /** Walkable area drawn in pixels: outline and holes (the floor is a plane, so polygons stay polygons). */
  const walkArea = (outline: BgPoint[], holes: BgPoint[][] = []): GameSceneWalkable => {
    const toFloor = ([bx, by]: BgPoint): GameVec2 => [round(viewX(bx)), floorZ(by)];
    return { outline: outline.map(toFloor), ...(holes.length ? { holes: holes.map((hole) => hole.map(toFloor)) } : {}) };
  };
  /** The floor of `groundBehind` (at the highest row of the outline) with its walkable area. */
  const groundWalk = (outline: BgPoint[], holes: BgPoint[][] = []) => ({
    ...groundBehind(Math.min(...outline.map(([, by]) => by))), walkable: walkArea(outline, holes),
  });
  /** Polygon in pixels -> normalised frame (masks, silhouettes, shadow walls). */
  const bgPolygon = (points: BgPoint[]): GameVec2[] => points.map(([bx, by]) => [bx / BG_WIDTH, by / BG_HEIGHT]);
  /** Feet on the pixel (bx, by): player, NPC or arrival (the middle of the body). */
  const standAt = (bx: number, by: number): GameVec3 => [round(viewX(bx)), BODY_Y, floorZ(by)];
  /** Up on something: feet on (bx, by) at the depth of the floor on row `baseBy`. */
  const standOn = (bx: number, by: number, baseBy: number): GameVec3 => {
    const z = floorZ(baseBy);
    return [round(viewX(bx)), round(heightAt(by, z) + BODY_ABOVE_FEET), z];
  };
  /** Item on the floor at the pixel (bx, by). */
  const itemAt = (bx: number, by: number): GameVec3 => [round(viewX(bx)), ITEM_Y, floorZ(by, ITEM_Y)];
  /** Click box that covers the rectangle of pixels, at the depth of the floor on row `baseBy`. */
  const boxOver = (bx0: number, by0: number, bx1: number, by1: number, baseBy: number, depth = 0.5) => {
    const z = floorZ(baseBy);
    return {
      position: [round(viewX((bx0 + bx1) / 2)), round(heightAt((by0 + by1) / 2, z)), z] as GameVec3,
      halfSize: [round(((bx1 - bx0) / 2) * UNIT), round(((by1 - by0) / 2) * UNIT / COS), depth] as GameVec3,
    };
  };
  /** Zone of the floor under the rectangle of pixels (exits). */
  const floorZone = (bx0: number, by0: number, bx1: number, by1: number, height = 2.5) => {
    const z0 = floorZ(by0), z1 = floorZ(by1);
    return {
      position: [round(viewX((bx0 + bx1) / 2)), BODY_Y, round((z0 + z1) / 2)] as GameVec3,
      halfSize: [round(((bx1 - bx0) / 2) * UNIT), height, round(Math.abs(z1 - z0) / 2)] as GameVec3,
    };
  };
  /** Invisible wall on the floor under the rectangle of pixels (furniture, obstacles). */
  const floorBlock = (bx0: number, by0: number, bx1: number, by1: number): GameSceneWall => {
    const zone = floorZone(bx0, by0, bx1, by1, 2);
    return { position: [zone.position[0], GROUND_Y + 2, zone.position[2]], rotationY: 0, halfSize: zone.halfSize };
  };
  /** World height of a standing sprite that measures `px` pixels of the background. */
  const spriteHeight = (px: number) => round((px * UNIT) / COS);
  /** `depthScale` from what the character measures on two rows of the background (and an optional limit). */
  const depthScaleRows = (far: { by: number; px: number }, near: { by: number; px: number }, maxPx?: number): SceneDepthScale => ({
    far: { z: floorZ(far.by), height: spriteHeight(far.px) },
    near: { z: floorZ(near.by), height: spriteHeight(near.px) },
    ...(maxPx === undefined ? {} : { maxHeight: spriteHeight(maxPx) }),
  });
  /** Click box of a default-sized NPC, covering its sprite at the scale of the scene. */
  const npcClickBox = (depthScale: SceneDepthScale, position: GameVec3) => {
    const h = characterHeightAt(depthScale, position[2]);
    return { halfSize: [round((1.1 * h) / 5.8), round(h / 2), 0.5] as GameVec3, offset: [0, round(h / 2 - BODY_ABOVE_FEET), 0] as GameVec3 };
  };
  /** The point seen at the pixel (bx, by) at the depth of the floor on row `baseBy` (a painted light). */
  const lightAt = (bx: number, by: number, baseBy: number): GameVec3 => {
    const z = floorZ(baseBy);
    return [round(viewX(bx)), round(heightAt(by, z)), z];
  };
  /** World size of an area light that covers `w` x `h` pixels (an upright rectangle). */
  const areaSize = (w: number, h: number): [number, number] => [round(w * UNIT), round((h * UNIT) / COS)];

  return { projection, UNIT, GROUND_Y, FEET_Y, BODY_Y, ITEM_Y, floorZ, groundBehind, walkArea, groundWalk, bgPolygon, standAt, standOn,
    itemAt, boxOver, floorZone, floorBlock, spriteHeight, depthScaleRows, npcClickBox, lightAt, areaSize };
}
export type SceneAuthoring = ReturnType<typeof sceneAuthoring>;
