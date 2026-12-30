// Between the pixels of a room and those of the screen: the camera shows 320 x 180 of a somewhat bigger room, and moves over it.
import { getSceneState } from "@pointclick-engine/engine-core";
import { roomView } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { FRAME, ROOMS, START } from "../../../demo-content/last-light";

export const roomNow = () => ROOMS[getSceneState().sceneId] ?? ROOMS[START]!;
export const { corner, onScreen, feet, look } = roomView(FRAME, roomNow);
