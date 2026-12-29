// The state of *Flight of the Amazon Queen*: the tables of the game and what has changed in them. Only what is no longer as it was at the beginning
// is kept, in numeric flags of the engine (`q.*`), so a saved game brings it without doing anything else.
import { cond, type BoxWalk, type GameVerb, type WalkBox, type WalkBoxPoint } from "@pointclick-engine/engine-core";
import { onWalkBoxes, walkBoxes } from "@pointclick-engine/engine-core/advanced";
import rawTables from "./tables.json";
import rawTexts from "./texts.json";

export interface Command { id: number; verb: QueenVerb; a: number; b: number; song?: number; image?: number; special?: number; states?: number[][]; areas?: number[][]; objects?: number[][]; items?: number[][] }
interface Tables { rooms: string[]; roomStart: number[]; start: number; objects: number[][]; boxes: number[][]; items: number[][]; frames: number[]; still: number[]; areas: number[][][]; walkOffs: number[][]; sayings: number[][]; actors: number[][]; commands: Command[] }
export const TEXTS = rawTexts;

export const VERB = { NONE: "", OPEN: "open", CLOSE: "close", MOVE: "move", GIVE: "give", USE: "use", PICK_UP: "pick-up", TALK: "talk", LOOK: "look", WALK: "walk" } as const;
export type QueenVerb = (typeof VERB)[keyof typeof VERB];
/** The number of each verb in the tables of the game. */
const NUMBERED: Record<number, QueenVerb> = { 1: VERB.OPEN, 2: VERB.CLOSE, 3: VERB.MOVE, 5: VERB.GIVE, 6: VERB.USE, 7: VERB.PICK_UP, 8: VERB.TALK, 9: VERB.LOOK, 10: VERB.WALK };
/** The verbs the game declares, in the order of the panel, and their names. */
export const VERBS: GameVerb[] = [VERB.OPEN, VERB.CLOSE, VERB.MOVE, VERB.GIVE, VERB.LOOK, VERB.PICK_UP, VERB.TALK, VERB.USE, VERB.WALK].map((id) => ({ id }));
export const VERB_NAMES = Object.fromEntries(Object.entries(NUMBERED).map(([n, id]) => [id, TEXTS.verbs[Number(n) - 1]!])) as Record<QueenVerb, string>;
const { commands, ...tables } = rawTables;
export const TABLES = { ...tables, commands: commands.map((c) => ({ ...c, verb: NUMBERED[c.verb] ?? VERB.NONE })) } as unknown as Tables;
/** The floor of each room. The first number of a rectangle says which ones it touches: one bit for each, from the last one. */
const FLOORS: WalkBox[][] = TABLES.areas.map((areas) => areas.map(([map, x0, y0, x1, y1]) => ({ area: [x0!, y0!, x1!, y1!], links: areas.flatMap((_, i) => (Math.abs(map!) & (1 << (areas.length - 1 - i)) ? [i] : [])) })));
export type Facing = "north" | "east" | "west" | "south";
/** Where it is kept: in the game, the flags of the engine. */
export interface Store { get(key: string): number | undefined; set(key: string, value: number): void }
export const memoryStore = (from: Iterable<[string, number]> = []): Store & { all: Map<string, number> } => {
  const all = new Map(from);
  return { all, get: (key) => all.get(key), set: (key, value) => void all.set(key, value) };
};

/** The flag of a piece of floor. */
const areaKey = (room: number, area: number) => `q.a${room}.${area}`;
/** The pieces of floor of a room that are closed, or that an order can close, and when they are. */
export const closable = (room: number) => (TABLES.areas[room - 1] ?? []).flatMap(([map, x0, y0, x1, y1], i) => {
  const area = i + 1, flag = areaKey(room, area);
  if (map! >= 0 && !CLOSING.has(flag)) return [];
  return [{ area, box: [x0!, y0!, x1!, y1!] as const, when: map! >= 0 ? cond.flag(flag, { equals: 0 }) : cond.not(cond.flag(flag, { equals: 1 })) }];
});
const CLOSING = new Set(TABLES.commands.flatMap(({ areas }) => (areas ?? []).filter(([area]) => area! < 0).map(([area, room]) => areaKey(room!, -area!))));

const OBJECT = ["name", "x", "y", "description", "entry", "room", "state", "image"] as const, ITEM = ["name", "description", "state", "frame", "useSaying"] as const;
export type ObjectField = (typeof OBJECT)[number];
type ItemField = (typeof ITEM)[number];
/** The flag that keeps a field of an object. */
export const objectKey = (n: number, field: ObjectField) => `q.o${n}.${field}`;
export const isPerson = (image: number) => image === -3 || image === -4;

const DEFAULT_VERBS: Record<number, QueenVerb> = { 1: VERB.OPEN, 3: VERB.CLOSE, 6: VERB.LOOK, 7: VERB.MOVE, 8: VERB.GIVE, 9: VERB.TALK, 12: VERB.USE, 14: VERB.PICK_UP };
/** States are bit fields: which way one looks, how it is taken, the default verb and whether it is closed. */
export const bits = {
  facing: (state: number): Facing => (["north", "east", "west", "south"] as const)[(state >> 2) & 3]!,
  grab: (state: number) => (["none", "down", "up", "mid"] as const)[state & 3]!,
  verb: (state: number): QueenVerb => DEFAULT_VERBS[(state >> 4) & 15] ?? VERB.NONE,
  shut: (state: number) => (state & 0x100) !== 0,
  talks: (state: number) => (state & 0x200) !== 0,
  /** "Use" asks for another object: "use X with…". */
  needsOther: (state: number) => (state & 0x400) === 0,
  withShut: (state: number, shut: boolean) => (shut ? state | 0x100 : state & ~0x100),
  /** On being opened, a door is left without a default verb; on being closed, it is "open" again. */
  withOpenVerb: (state: number, openable: boolean) => (state & ~0xf0) | (openable ? 0x10 : 0),
};

export type World = ReturnType<typeof createWorld>;
export function createWorld(store: Store) {
  const read = (key: string, initial: number) => store.get(key) ?? initial;
  const write = (key: string, value: number, initial: number) => { if (read(key, initial) !== value) store.set(key, value); };
  const areaOpen = (room: number, area: number) => (TABLES.areas[room - 1]![area - 1]![0]! >= 0 ? 1 : 0);
  const world = {
    state: (slot: number) => read(`q.g${slot}`, 0),
    setState: (slot: number, value: number) => write(`q.g${slot}`, value, 0),
    room: () => read("q.room", 0),
    setRoom: (n: number) => write("q.room", n, 0),
    joe: () => ({ x: read("q.joe.x", 0), y: read("q.joe.y", 0) }),
    placeJoe: (x: number, y: number) => { write("q.joe.x", x, 0); write("q.joe.y", y, 0); },
    get: (n: number, field: ObjectField) => read(objectKey(n, field), TABLES.objects[n - 1]![OBJECT.indexOf(field)]!),
    set: (n: number, field: ObjectField, value: number) => write(objectKey(n, field), value, TABLES.objects[n - 1]![OBJECT.indexOf(field)]!),
    item: (n: number, field: ItemField) => read(`q.i${n}.${field}`, TABLES.items[n - 1]![ITEM.indexOf(field)]!),
    setItem: (n: number, field: ItemField, value: number) => write(`q.i${n}.${field}`, value, TABLES.items[n - 1]![ITEM.indexOf(field)]!),
    objectsOf(room: number): number[] {
      const first = TABLES.roomStart[room - 1]! + 1, last = room === TABLES.rooms.length ? TABLES.objects.length : TABLES.roomStart[room]!;
      return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
    },
    /** A hidden object has a negative name; a deleted one, zero. */
    visible: (n: number) => world.get(n, "name") > 0,
    show: (n: number) => world.set(n, "name", Math.abs(world.get(n, "name"))),
    hide: (n: number) => world.set(n, "name", -Math.abs(world.get(n, "name"))),
    has: (n: number) => world.item(n, "name") > 0,
    give: (n: number) => world.setItem(n, "name", Math.abs(world.item(n, "name"))),
    take: (n: number) => world.setItem(n, "name", -Math.abs(world.item(n, "name"))),
    inventory: () => TABLES.items.map((_, i) => i + 1).filter((n) => world.has(n)),
    copyItem(from: number, to: number) { for (const field of ITEM) world.setItem(to, field, world.item(from, field)); },
    /** A piece of open floor. If it is closed, something stops Joe on treading it. */
    open: (room: number, area: number) => read(areaKey(room, area), areaOpen(room, area)) === 1,
    /** A scene (`C47A`) opens a floor that does not exist: it does not count. */
    setOpen: (room: number, area: number, open: boolean) => void (TABLES.areas[room - 1]![area - 1] && write(areaKey(room, area), open ? 1 : 0, areaOpen(room, area))),
    /** Joe's way to a point, or `null` if there is none. `closed` is the closed floor (from 1) where he stops. */
    walk(target: WalkBoxPoint): BoxWalk | null {
      const room = world.room(), way = walkBoxes(FLOORS[room - 1]!, world.joe(), target, (box) => world.open(room, box + 1));
      return way?.closed === undefined ? way : { ...way, closed: way.closed + 1 };
    },
    /** The closest point of the open floor from which Joe can start walking: the same one, if it already is. */
    onFloor: (at: WalkBoxPoint) => onWalkBoxes(FLOORS[world.room() - 1]!, at, (box) => world.open(world.room(), box + 1)),
    /** Where Joe leaves the room if the exit `n` takes him beyond where it is looked at from. */
    walkOff(n: number) {
      const i = TABLES.walkOffs.findIndex(([entry], k) => read(`q.w${k}`, entry!) === n);
      return i < 0 ? null : { x: TABLES.walkOffs[i]![1]!, y: TABLES.walkOffs[i]![2]! };
    },
    /**
     * Puts the data of `from` into `to`: that is how the game swaps one object for another (the open door, the cut plant). If the new one has more
     * frames than the old one, they are exchanged.
     */
    copy(from: number, to: number) {
      const hidden = world.get(from, "name") < 0, frames = (image: number) => (image > 0 ? TABLES.frames[(image % 5000) - 1] ?? 1 : 1);
      const real = OBJECT.map((f) => world.get(to, f)), dummy = OBJECT.map((f) => world.get(from, f)), swap = real[7]! > 0 && frames(dummy[7]!) > frames(real[7]!);
      OBJECT.forEach((f, i) => { world.set(to, f, dummy[i]!); if (swap) world.set(from, f, real[i]!); });
      world.show(to);
      if (hidden) world.hide(from);
      const i = TABLES.walkOffs.findIndex(([entry], k) => read(`q.w${k}`, entry!) === from);
      if (i >= 0) write(`q.w${i}`, to, TABLES.walkOffs[i]![0]!);
    },
    /** On leaving a room, what was removed while it was seen is gone for good. */
    leaveRoom() {
      for (const n of world.room() ? world.objectsOf(world.room()) : []) {
        const image = world.get(n, "image");
        if (world.get(n, "name") === 0) world.set(n, "image", 0);
        else if (image > -4000 && image <= -10) world.set(n, "image", TABLES.still[Math.abs(image + 10) - 1] ? -1 : -2);
      }
    },
    remember: (key: string, value: number) => store.set(`q.${key}`, value),
    recall: (key: string) => store.get(`q.${key}`),
  };
  return world;
}
