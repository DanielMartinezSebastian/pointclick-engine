// An adventure that has not been made yet: one room, somebody to walk in it, and nothing else.
import { act, otherwise, sceneAuthoring, type GameContent } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();
/** A wall and a floor, in flat colours, as those of the rooms that are made in the editor. */
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" shape-rendering="crispEdges"><rect width="640" height="360" fill="#26324a"/><rect y="223" width="640" height="137" fill="#3a3346"/><rect y="215" width="640" height="8" fill="#1a2234"/></svg>')}`;

export const FIRST = "start";
export const BLANK: GameContent = {
  scenes: [{ id: FIRST, label: "room.start", background: PICTURE, playerSpawn: at.standAt(960, 900), ground: at.groundWalk([[60, 700], [1860, 700], [1860, 1045], [60, 1045]]), walls: [], hotspots: [], npcs: [], transitions: [] }],
  items: [], dialogues: [],
  verbs: [{ id: "use", fallback: [otherwise(act.say("cant.use"))] }, { id: "look", fallback: [otherwise(act.say("cant.look"))] }, { id: "talk" }],
};
const said = (all: Record<string, string>) => Object.fromEntries(Object.entries(all).map(([key, text]) => [key, { phrases: [text] }]));
export const TEXTS = {
  es: said({ "room.start": "Primera sala", "cant.use": "Eso no serviría de nada.", "cant.look": "No tiene nada de especial." }),
  en: said({ "room.start": "First room", "cant.use": "That would not help.", "cant.look": "Nothing special about it." }),
};
