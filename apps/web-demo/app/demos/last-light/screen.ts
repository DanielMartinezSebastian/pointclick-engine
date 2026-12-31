// Between the pixels of a room and those of the screen: the camera shows 320 x 180 of a somewhat bigger room, and moves over it.
import { getSceneState, sceneAuthoring } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { roomView, type RoomPixels } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { FRAME, ROOMS, START } from "../../../demo-content/last-light";

/** One that has been made in the editor is not in the list: it is what it says that it measures. */
export const roomNow = (): RoomPixels => { const { sceneId, scene } = getSceneState(), own = ROOMS[sceneId]; if (own || !scene?.pixelArt) return own ?? ROOMS[START]!; const { frame, scale } = scene.pixelArt, size: [number, number] = [frame[0] / scale[0], frame[1] / scale[1]]; return { size, kit: sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: size }, groundY: scene.ground.y }) }; };
export const { corner, onScreen, feet, look } = roomView(FRAME, roomNow);
