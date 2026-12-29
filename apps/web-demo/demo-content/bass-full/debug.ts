// For the debug menu (`?debug`): every room, a game set in any of them, and every object.
import type { GameSnapshot, GameVec3 } from "@pointclick-engine/engine-core";
import { SAVE_FORMAT_VERSION } from "@pointclick-engine/engine-core/advanced";
import { S0_HIGH, S0_LOW } from "../bass-opening/ids";
import { BASS_FULL_CONTENT } from "./index";
import { placeOf, type Place } from "./places";
import { at } from "./room";
import { SKIES } from "./sky";

const NAMED: Record<string, string> = { [S0_LOW]: "0", [S0_HIGH]: "0-alto" }, SMALL = new Set(SKIES.flatMap(({ block }) => Object.entries(block.rooms).filter(([, room]) => room.small).map(([key]) => key)));
/** The number of the room in the game. */
export const roomNumber = (sceneId: string) => NAMED[sceneId] ?? sceneId.replace("bass-s", "");
const ROOMS = new Map(BASS_FULL_CONTENT.scenes.map(({ id }) => [roomNumber(id), id]));
export const bassRooms = (names: Record<Place, string>) => [...ROOMS].sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([id, scene]) => ({ id, label: `${id} · ${names[placeOf(scene)]}` }));

/** The objects by their name, which `phrase` gives in the chosen language. */
export const bassItems = (phrase: (key: string) => string | undefined) =>
  BASS_FULL_CONTENT.items!.map(({ id, name }) => ({ id, label: phrase(name) || id })).sort((a, b) => a.label.localeCompare(b.label));

// From corner to corner: `at` rounds, and a single pixel does not give the scale.
const [W, H] = [320, 192], [ORIGIN, FAR] = [at(0, 0), at(W, H)];
/** The pixels of the game that Foster treads. */
export const pixelOf = ([x, , z]: GameVec3) => ({ x: Math.round(((x - ORIGIN[0]) / (FAR[0] - ORIGIN[0])) * W), y: Math.round(((z - ORIGIN[2]) / (FAR[2] - ORIGIN[2])) * H) });

/** Without a game: the way out of the furnace, with Joey and what is carried by then. */
const START: Pick<GameSnapshot, "flags" | "inventory"> = {
  flags: {
    "opening.started": true, "opening.escaped": true, "opening.guardGone": true, "opening.jobsGone": true, "opening.smallDoorClosed": true, "door.open": true, "joey.back": true, "joey.greeted": true,
    "walkway.joey": true, "v.seen_lock": 42, "v.joey_section": 2, "v.joey_text": 7, "v.monitor_watching": 42, "v.steam_flag": 3, "l.monitor": 18, "v.gordon_back": 42, "v.lamb_section": 2,
  },
  inventory: ["spanner", "card", "shades", "sandwich", "bar"].map((id) => ({ ...BASS_FULL_CONTENT.items!.find((item) => item.id === id)!, quantity: 1 })) as unknown as GameSnapshot["inventory"],
};
/** The game `from` (or the default one), in that room and with the Foster that goes with it. */
export function bassAt(room: string, spot?: [number, number], from?: GameSnapshot | null): GameSnapshot | null {
  const sceneId = ROOMS.get(room), scene = BASS_FULL_CONTENT.scenes.find(({ id }) => id === sceneId);
  if (!sceneId || !scene) return null;
  const base = from ?? { version: SAVE_FORMAT_VERSION, placedItems: [], seededSceneIds: [], visitedSceneIds: [], ...START } as unknown as GameSnapshot;
  return { ...base, sceneId, playerPosition: spot ? at(...spot) : scene.playerSpawn, flags: { ...base.flags, "foster.set": placeOf(sceneId) === "linc" ? 3 : SMALL.has(room) ? 0 : 1, "foster.deck": false } };
}
