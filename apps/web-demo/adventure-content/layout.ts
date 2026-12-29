// Layout of the adventure: positions written in pixels of the background (1920x1080) and taken to world coordinates with the engine's authoring kit
// (the core's `sceneAuthoring`), which uses the fixed camera (`sceneProjection`). Only what belongs to the demo is left here.
import { sceneAuthoring } from "@pointclick-engine/engine-core";

export type { BgPoint } from "@pointclick-engine/engine-core";

export const {
  UNIT, GROUND_Y, BODY_Y, floorZ, groundBehind, walkArea, groundWalk, bgPolygon, standAt, standOn, itemAt,
  boxOver, floorZone, floorBlock, depthScaleRows, npcClickBox, lightAt, areaSize,
} = sceneAuthoring();

/** Pixel of the background -> point of the smoke test's 1280x720 screen. */
export const screenOf = (bx: number, by: number): [number, number] => [Math.round((bx * 2) / 3), Math.round((by * 2) / 3)];
