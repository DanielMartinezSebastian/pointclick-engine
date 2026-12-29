// Between the pixels of a room and those of the screen: the camera shows 320 x 180 of a somewhat bigger room, and moves over it.
import { getSceneState } from "@pointclick-engine/engine-core";
import { getCameraFollowOffset } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { FRAME, ROOMS, START } from "../../../demo-content/last-light";

export const roomNow = () => ROOMS[getSceneState().sceneId] ?? ROOMS[START]!;
/** Where the corner of the screen falls in the room. */
export function corner(): [number, number] {
  const { kit, size } = roomNow(), [right, up] = getCameraFollowOffset();
  return [(size[0] - FRAME[0]) / 2 + right / kit.UNIT, (size[1] - FRAME[1]) / 2 - up / kit.UNIT];
}
/** Something of the room, on the screen; with a `depth`, it moves like the planes that are as far as it is. */
export function onScreen([x, y]: readonly [number, number], depth = 0): [number, number] {
  const { kit } = roomNow(), [left, top] = corner(), [right, up] = getCameraFollowOffset();
  return [x - left - (depth * right) / kit.UNIT, y - top + (depth * up) / kit.UNIT];
}
/** The feet of the robot, on the screen. */
export function feet(): [number, number] {
  const { playerPosition: [x, , z] } = getSceneState(), { projection, FEET_Y } = roomNow().kit;
  return onScreen([projection.worldToPixel([x, FEET_Y, z])[0], projection.floorRow(z, FEET_Y)]);
}
