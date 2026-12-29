// *Flight of the Amazon Queen* (freeware, © John Passfield and Steven Stamatiadis): the 126 rooms of the game. They come from `rooms.json`, which the
// extractor writes from the original data; the logic is in `logic/`.
import { act, cond, otherwise, sceneAuthoring, type Condition, type GameContent, type GameSceneConfig, type GameSceneGround, type GameSceneHotspot, type GameVec3, type HotspotWalkInto, type SceneSprite, type SceneToneMap } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, isInsideWalkable, sceneProjection } from "@pointclick-engine/engine-core/advanced";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import data from "./rooms.json";
import tones from "./tones.json";
import voices from "./voices.json";
import { guarded } from "./logic/game";
import { bits, closable, objectKey, TABLES, TEXTS, VERB, VERBS } from "./logic/world";

/** Pixels of the background per pixel of the game: 320x200 on a 4:3 screen. */
export const SCALE: [number, number] = [5, 6];
/** What is seen at once: wide rooms scroll. */
export const VIEW: [number, number] = [320, 150];
/** A cycle of the game lasts 100 ms. */
const FPS = 10;
/** Joe's height at scale 100 (pixels of the game). */
const JOE_HEIGHT = 59;
export const ASSETS = "/assets/demos/queen";

/**
 * `person`, `bank`, `stands`, `at`, `scale` and `ink`: who it is, which drawings they come from, the standing one, their place, their size and the
 * colour of their lettering.
 */
export interface RoomSprite { id: string; foot?: number; /** It does not move: only its colours change. */ still?: boolean; /** [drawing, steps it lasts, x, y, width, height]. */ draws: [string, number, number, number, number, number][]; object?: number; look?: number; person?: string; bank?: string; stands?: number; at?: number[]; scale?: number; ink?: string; state?: number[] }
/** `backstage`: it only appears in scenes, one cannot go to it. `map`: one chooses where to go, without Joe. */
export interface QueenRoom { id: number; name: string; backstage?: boolean; map?: boolean; size: [number, number]; outline: number[][]; holes?: number[][][]; scales: number[][]; sprites: RoomSprite[] }
export const ROOMS = data.rooms as unknown as QueenRoom[];
export const VOICES: string[] = voices;
export const sceneOf = (room: number) => `queen-${room}`;
export const roomOf = (room: number) => ROOMS[room - 1];

/** From pixels of the game to the world and back, in a frame of `columns` x `rows`. */
function frameKit(columns: number, rows: number) {
  const frame: [number, number] = [columns * SCALE[0], rows * SCALE[1]], camera = { ...DEFAULT_SCENE_CAMERA, frame };
  const kit = sceneAuthoring({ camera, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * frame[0]) / frame[1] / 2 }), projection = sceneProjection(camera);
  return {
    kit, frame,
    /** The feet on a pixel of the game. */
    at: (x: number, y: number) => kit.standAt(x * SCALE[0], y * SCALE[1]),
    /** The pixel of the game trodden by whoever is at `position`. */
    footAt: (position: GameVec3) => ({ x: Math.round(projection.worldToPixel(position)[0] / SCALE[0]), y: Math.round(projection.floorRow(position[2], kit.FEET_Y) / SCALE[1]) }),
    /** The depth of a row, to sort the drawings. */
    depthOf: (row: number) => kit.floorZ(row * SCALE[1]),
  };
}
const kits = new Map<string, ReturnType<typeof frameKit>>();
/** The measures of a room. */
export function placeOf(room: number) {
  const size = roomOf(room)?.size ?? VIEW, key = size.join();
  let kit = kits.get(key);
  if (!kit) kits.set(key, kit = frameKit(...size));
  return kit;
}

/** Rows below the room: there Joe measures what his drawing does, which is the engine's reference. */
const BEYOND = 400;
/** How tall Joe is: the game gives it by rectangles of the floor, which are the zones. Outside them, the average of those on that row. */
function depthScale({ id, scales }: QueenRoom) {
  const { kit, depthOf, at } = placeOf(id), sized = (percent: number) => kit.spriteHeight((JOE_HEIGHT * SCALE[1] * percent) / 100), rows = [...new Set(scales.flatMap(([y0, , y1]) => [y0!, y1!]))].sort((a, b) => a - b);
  const points = rows.map((row) => {
    const here = scales.filter(([y0, , y1]) => row >= y0! && row <= y1!).map(([y0, s0, y1, s1]) => s0! + ((s1! - s0!) * (row - y0!)) / Math.max(1, y1! - y0!));
    return { z: depthOf(row), height: sized(here.reduce((sum, s) => sum + s, 0) / here.length) };
  });
  const zones = (TABLES.areas[id - 1] ?? []).map(([, x0, y0, x1, y1], i) => {
    const [top, a, bottom, b] = scales[i]!, [left, , far] = at(x0! - 0.5, y0! - 0.5), [right, , near] = at(x1! + 0.5, y1! + 0.5);
    return { area: [left, far, right, near] as [number, number, number, number], far: { z: depthOf(top!), height: sized(a!) }, near: { z: depthOf(bottom!), height: sized(b!) } };
  });
  return { far: points[0]!, steps: points.slice(1), near: { z: depthOf(rows.at(-1)! + BEYOND), height: sized(100) }, zones };
}

/** When a drawing is seen: its object is in sight with that look or, if it is someone, the flag gives them that role. */
function visibleWhen({ object, look, state }: RoomSprite) {
  const here = cond.flag(objectKey(object!, "name"), { gte: 1 });
  return look === undefined ? cond.all(here, cond.flag(`q.g${state![0]}`, { equals: state![1]! })) : cond.all(here, cond.flag(objectKey(object!, "image"), { equals: look }));
}
/** On the same row, Joe is painted before the others: he stays behind. */
export const BEHIND = 0.5;
function sprite(room: QueenRoom, s: RoomSprite): SceneSprite {
  const [columns, rows] = room.size;
  const frames = s.draws.flatMap(([name, hold, x, y, w, h]) => Array.from({ length: hold }, () => ({ image: `${ASSETS}/r${room.id}/${name}.png`, rect: [x / columns, y / rows, w / columns, h / rows] as [number, number, number, number] })));
  return { id: s.id, animation: "play", ...(s.foot === undefined ? {} : { baseZ: placeOf(room.id).depthOf(s.foot + BEHIND) }), ...(s.object ? { when: visibleWhen(s) } : {}), animations: { play: { fps: FPS, loop: true, frames } } };
}
/** What the drawings of a room look at: it has to be written on entering, even if it is still as it was at the beginning. */
export const watchedBy = (room: QueenRoom) => ({ objects: [...new Set(room.sprites.flatMap(({ object }) => object ?? []))], slots: [...new Set(room.sprites.flatMap(({ state }) => state?.[0] ?? []))] });

/** The light of each room on Joe. The cells come grouped: «12a3b» is twelve of the first tone and three of the second. */
export const TONES = Object.fromEntries(Object.entries(tones as unknown as Record<string, { columns: number; map: string; tones: [number, number, number][] }>).map(([room, { columns, map, tones }]): [string, SceneToneMap] =>
  [room, { cell: [4, 4], columns, tones, map: map.replace(/([0-9]+)([a-h])/g, (_, n, tone) => String(tone.charCodeAt(0) - 97).repeat(Number(n))) }]));

/** What the director does on reaching a place with the keyboard or the joystick: `{ object }` crosses that exit and `{ at }` goes to that point. */
export const PUSH = "queen.push";
const HEADING = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;
/** How close one has to get to a watched floor, besides its size (world units). */
const NEARBY = [1.5, 4] as const;
/** How far beyond an exit to look, to know whether the floor ends there. */
const EDGE = [1.2, 2] as const;
/** When walking with the keyboard, exits and watched floors work by pushing towards them: the same as a click. */
function pushed(room: QueenRoom, ground: GameSceneGround): GameSceneHotspot[] {
  if (room.map || room.backstage) return [];
  const { at } = placeOf(room.id), first = TABLES.roomStart[room.id - 1]! + 1, last = TABLES.roomStart[room.id] ?? TABLES.objects.length;
  const hotspot = (id: string, position: GameVec3, args: Record<string, unknown>, when: Condition, walkInto: HotspotWalkInto): GameSceneHotspot =>
    ({ id, label: "", position, halfSize: [0.1, 0.1, 0.1], visibleWhen: when, walkInto: { verb: VERB.WALK, ...walkInto }, verbs: { [VERB.WALK]: [otherwise(act.call(PUSH, args))] } });
  const exits = Array.from({ length: last - first + 1 }, (_, i) => first + i).flatMap((n) => {
    const [name, x, y, , entry, , state] = TABLES.objects[n - 1]!, [x0, , x1, y1] = TABLES.boxes[n - 1] as [number, number, number, number];
    if (!entry && !DOORS.has(n)) return [];
    // Which way it is: where it is drawn or, if it is crossed by standing on it, where they look on crossing it.
    const foot = at(x!, y!), facing = x! < x0 ? "east" : x! > x1 ? "west" : y! > y1 ? "north" : bits.facing(state!), [dx, dz] = HEADING[facing];
    // Almost all of them are where the floor ends, and they walk off it. The others, in the middle, have to be faced, and walked over.
    const edge = !isInsideWalkable([foot[0] + dx * EDGE[0], foot[2] + dz * EDGE[1]], ground.walkable!), side = Math.sign((x0 + x1) / 2 - x!), deep = Math.sign(y1 - y!);
    const seen = name! > 0 ? cond.not(cond.flag(objectKey(n, "name"), { lte: 0 })) : cond.flag(objectKey(n, "name"), { gte: 1 });
    return [hotspot(`exit-${n}`, [foot[0] + (dx * 2 + side) * 3, foot[1], foot[2] + (dz * 2 + deep) * 15], { object: n }, seen, edge ? { at: foot } : { at: foot, facing, reach: [1.6, 4] })];
  });
  const guards = guarded(room.id) ? closable(room.id).map(({ area, box: [x0, y0, x1, y1], when }) => {
    const x = (x0 + x1) >> 1, y = (y0 + y1) >> 1, middle = at(x, y), corner = at(x1, y1);
    return hotspot(`guard-${area}`, middle, { at: [x, y] }, when, { at: middle, reach: [corner[0] - middle[0] + NEARBY[0], corner[2] - middle[2] + NEARBY[1]] });
  }) : [];
  // In the same place, the first one, as when looking under the mouse: the engine keeps the last.
  return [...exits.reverse(), ...guards];
}
/** What becomes an exit when the game copies one over it. */
const DOORS = new Set(TABLES.commands.flatMap(({ objects }) => (objects ?? []).filter(([to, from]) => to! > 0 && from! > 0 && TABLES.objects[from! - 1]![4]).map(([to]) => to!)));
const scaled = (points: number[][]) => points.map(([x, y]) => [x! * SCALE[0], y! * SCALE[1]] as [number, number]);
const scenes = ROOMS.map((room): GameSceneConfig => {
  const { kit, at, frame } = placeOf(room.id), ground = kit.groundWalk(scaled(room.outline), (room.holes ?? []).map(scaled));
  // The floor is already where the game lets the feet go: there is no need to keep away from its edge.
  ground.walkable = { ...ground.walkable!, clearance: [0.05, 0.05] };
  // The closed floor, which keeps changing, cannot be trodden with the keyboard either.
  const shut = room.map || room.backstage ? [] : closable(room.id).map(({ area, box: [x0, y0, x1, y1], when }) => {
    const [left, , far] = at(x0, y0), [right, , near] = at(x1, y1);
    return { id: `shut-${area}`, blocked: true, when, outline: [[left, far], [right, far], [right, near], [left, near]] as [number, number][] };
  });
  if (shut.length) Object.assign(ground, { areas: shut });
  const [x, y] = room.outline[0]!;
  return {
    id: sceneOf(room.id), label: `queen.${room.name}`, background: `${ASSETS}/r${room.id}/back.png`, playerSpawn: at(x!, y!), ground,
    pixelArt: { frame, scale: SCALE, depthScaled: true, walkSpeed: 60, playerTones: TONES[room.id] }, depthScale: depthScale(room), walls: [], interactions: [], hotspots: pushed(room, ground), sprites: room.sprites.map((s) => sprite(room, s)),
  };
});
export const QUEEN_CONTENT: GameContent = { scenes, items: [], verbs: VERBS };

/** The mouse zone of each object, which does not change even if the object is another. */
export const boxOf = (object: number) => TABLES.boxes[object - 1] as [number, number, number, number];
export const nameOf = (id: number) => TEXTS.names[Math.abs(id) - 1] ?? "";
export const iconOf = (frame: number) => `${ASSETS}/ui/item-${frame}.png`;

/** Joe in his clothes, in his underwear or as a dancer: the order is that of the game's flag. */
export const COATS = ["joe", "joeu", "joed"] as const;
type Frames = Record<"north" | "south" | "east" | "west" | `stand_${"north" | "south" | "east" | "west"}`, string[]>;
const clip = (frames: string[]): CharacterClip => ({ frames, fps: FPS, loop: true });
const four = (joe: Frames, prefix: "" | "stand_") => ({ north: clip(joe[`${prefix}north`]), south: clip(joe[`${prefix}south`]), east: clip(joe[`${prefix}east`]), west: clip(joe[`${prefix}west`]) });
export const JOES = COATS.map((coat): CharacterDefinition => { const joe = (data.joe as unknown as Record<string, Frames>)[coat]!; return { id: coat, clips: { idle: clip(joe.stand_south), ...four(joe, "") }, stand: four(joe, "stand_") }; });
