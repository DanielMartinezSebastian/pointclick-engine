// Points of the story from which to begin, for `?debug`: what has already happened, what he carries and where he is. Each one goes on from the one before.
import type { FlagValue } from "@pointclick-engine/engine-core";
import { ENGINE_ROOM, FUSE_BOX, LANTERN_ROOM, PIER } from "./index";

export type Moment = { id: string; /** In Spanish, like the rest of the debug menu. */ label: string; room: string; /** Where he stands, if it is not where one comes in: as the places of the paintings. */ at?: [number, number]; flags: Record<string, FlagValue>; items: string[] };

const STORY: { id: string; label: string; room: string; at?: [number, number]; adds?: Record<string, FlagValue>; items?: string[] }[] = [
  { id: "awake", label: "Muelle, ya despierto", room: PIER, adds: { awake: true } },
  { id: "east", label: "Al otro lado del hueco", room: PIER, at: [228, 133], adds: { jumped: true, "pier.east": true } },
  { id: "oil", label: "Con la aceitera", room: PIER, at: [262, 131], adds: { "oil.fallen": true, "oil.taken": true }, items: ["oil"] },
  { id: "hall", label: "Entrada a la sala de máquinas", room: ENGINE_ROOM, at: [21, 140], adds: { door: 5 } },
  { id: "box", label: "Cuadro de fusibles, cerrado", room: FUSE_BOX, adds: { "room.seen": true } },
  { id: "fuse", label: "Con el fusible", room: ENGINE_ROOM, adds: { box: 5, "fuse.needed": true, "radio.met": true, "radio.off": true }, items: ["fuse"] },
  { id: "power", label: "Generador en marcha", room: ENGINE_ROOM, adds: { fused: true, power: true } },
  { id: "stairs", label: "Subida a la linterna", room: LANTERN_ROOM, at: [78.2, 136.4], adds: { "robot.pose": "below" } },
  { id: "lantern", label: "Linterna, antes de encender", room: LANTERN_ROOM, at: [112, 156], adds: { "robot.pose": "standing", "top.seen": true } },
  { id: "light", label: "Faro encendido", room: LANTERN_ROOM, at: [112, 156], adds: { lens: true, lever: 4 } },
  { id: "free", label: "Después del final", room: LANTERN_ROOM, at: [182, 158], adds: { "story.done": true, "ship.gone": true } },
];
export const MOMENTS: readonly Moment[] = STORY.map(({ id, label, room, at, items = [] }, i) => ({ id, label, room, at, items, flags: Object.assign({}, ...STORY.slice(0, i + 1).map((s) => s.adds)) as Record<string, FlagValue> }));
