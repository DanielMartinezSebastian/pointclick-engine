// What the editor needs to know of a game, worked out from the game itself: whoever has no debug menu of their own only has to call this.
import { act, getInventoryState, getRandomPhrase, getSceneState, sceneAuthoring, type GameRuntime } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";
import { setStudioGame, type StudioGame } from "./studioGame";
import { editorAsked } from "./studioSlot";

export type EditedGame = Pick<StudioGame, "name"> & Partial<Omit<StudioGame, "name" | "rooms" | "items">>;
/** Rows of a room that is not pixel art, as the editor counts them. */
const PLAIN = [640, 360] as const;

/** The rooms, the objects and where one is, taken from the game that is running. */
export function editedGame(runtime: GameRuntime, more: EditedGame): StudioGame {
  return {
    rooms: Object.values(runtime.getScenes()).map(({ id, label }) => ({ id, label: getRandomPhrase(label) })), items: Object.values(runtime.getItems()).map(({ id, name }) => ({ id, label: getRandomPhrase(name) })),
    held: () => getInventoryState().slots.flatMap((slot) => (slot ? [slot.id] : [])), give: (item) => { runtime.runScript([act.giveItem(item)], { lane: "studio" }); },
    go: (room, at) => runtime.executeCommand({ type: "scene:set", sceneId: room, ...(at ? { spawnPosition: kitOf(room, runtime).standAt(...at) } : {}) }),
    where: () => { const { sceneId, playerPosition: [x, y, z] } = getSceneState(); if (!sceneId) return null; const kit = kitOf(sceneId, runtime), [px, py] = kit.projection.worldToPixel([x, y - (kit.BODY_Y - kit.FEET_Y), z]); return { room: sceneId, x: Math.round(px), y: Math.round(py) }; },
    ...more,
  };
}
function kitOf(room: string, runtime: GameRuntime) {
  const { scene, sceneId } = getSceneState(), { pixelArt, ground } = room === sceneId ? scene : runtime.getScenes()[room]!, frame: [number, number] = pixelArt ? [pixelArt.frame[0] / pixelArt.scale[0], pixelArt.frame[1] / pixelArt.scale[1]] : [...PLAIN];
  return sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame }, groundY: ground.y });
}
/** Tells the editor about this game while it is open; `asked`, whether somebody is editing it (by default, if the address asks for it). `runtime: null`, there is none yet. */
export function useEditedGame(runtime: GameRuntime | null, more: EditedGame, asked?: boolean): void {
  useEffect(() => {
    if (!runtime || !(asked ?? editorAsked(window.location.search))) return; setStudioGame(editedGame(runtime, more)); return () => setStudioGame(null);
    // What is told of it is written anew each time that it is drawn, and it is always the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtime, asked, more.project]);
}
