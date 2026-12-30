import { getSceneState, type sceneAuthoring } from "@pointclick-engine/engine-core";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { currentLook } from "../scene/cameraLook";
import type { PixelCameraLook } from "./pixelCamera";

export interface RoomPixels {
  /** What the room measures, in pixels of the game. */
  size: readonly [number, number];
  /** The `sceneAuthoring` it was written with. */
  kit: Pick<ReturnType<typeof sceneAuthoring>, "projection" | "UNIT" | "FEET_Y">;
}
type Point = readonly [number, number];

/**
 * Between the pixels of a room and those of the picture, which shows `frame` of it: for what is placed over the game (letters, lamps, shaders). `roomNow` says which
 * room is seen. It is always up to date with the camera: ask again on every frame.
 */
export function roomView(frame: Point, roomNow: () => RoomPixels) {
  /** Where the corner of the picture falls in the room. */
  const corner = (): [number, number] => { const { kit, size } = roomNow(), [right, up] = getCameraFollowOffset(); return [(size[0] - frame[0]) / 2 + right / kit.UNIT, (size[1] - frame[1]) / 2 - up / kit.UNIT]; };
  /** A point of the room, in the picture; with a `depth`, it moves like the planes that are as far as it is. */
  const onScreen = ([x, y]: Point, depth = 0): [number, number] => { const { kit } = roomNow(), [left, top] = corner(), [right, up] = getCameraFollowOffset(); return [x - left - (depth * right) / kit.UNIT, y - top + (depth * up) / kit.UNIT]; };
  /** The feet of the player, in the picture. */
  const feet = (): [number, number] => { const { playerPosition: [x, , z] } = getSceneState(), { projection, FEET_Y } = roomNow().kit; return onScreen([projection.worldToPixel([x, FEET_Y, z])[0], projection.floorRow(z, FEET_Y)]); };
  /** What a script wants to be seen (`act.lookAt`), for the `follow` of `usePixelStage`. */
  const look = (): PixelCameraLook | null => {
    const asked = currentLook(), { size } = roomNow();
    return asked && { id: asked.id, ms: asked.ms, zoom: asked.zoom, back: asked.at === null, at: asked.point ? onScreen([asked.point.at[0] * size[0], asked.point.at[1] * size[1]], asked.point.depth) : undefined };
  };
  return { corner, onScreen, feet, look };
}
