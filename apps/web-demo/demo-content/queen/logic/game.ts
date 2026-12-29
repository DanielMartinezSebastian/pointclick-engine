// The 866 orders of the game ("open door", "give flower to princess"), with their effects in the same order as the original.
import rawScenes from "./scenes.json";
import type { WalkBoxPoint as Point } from "@pointclick-engine/engine-core";
import { converse, type TalkStage } from "./talk";
import { bits, isPerson, TABLES, TEXTS, VERB, type Command, type Facing, type QueenVerb, type World } from "./world";

export interface Scene { final?: number; another?: boolean; panel?: number; last?: number; steps: { n: number; room?: number; from?: number; to?: number[]; special?: number; text?: string; song?: number }[]; talk?: string; talkTo?: number; changes: number[][]; joe: number[] }
export const SCENES = rawScenes as unknown as Record<string, Scene>;
/** What is seen and heard. The logic does not depend on how it is done: in a run without a browser it can do nothing. */
export interface Stage extends TalkStage {
  /** Joe comments on something: a description or, with `own`, one of his usual answers ("I can't move it"). */
  comment(text: string, id: number, own: boolean): Promise<void>;
  walk(via: Point[], facing: Facing | null): Promise<void>;
  grab(how: "down" | "up" | "mid"): Promise<void>;
  /** A scene starts. Then, for each step, it is told before (one has to be in its room) and after it changes things. */
  scene(name: string, scene: Scene): Promise<void>;
  beforeStep?(name: string, scene: Scene, index: number): Promise<void>;
  step?(name: string, scene: Scene, index: number): Promise<void>;
  /** A movement with code of its own: the camera, a flash, a drawing that grows. */
  special?(n: number): Promise<void>;
  /** Joe opens his journal. */
  journal?(): void;
  /** It ends: where Joe has been left, if known. */
  sceneOver?(): Point | null;
  /** They are already in `room`: it has to be shown. With `door`, Joe comes in by that object. */
  room(room: number, door?: number): Promise<void>;
  song(id: number): void;
  end(): void;
  /** An integer between 0 and `max`, both included. */
  random(max: number): number;
}
/** An object of the room (positive) or of the inventory (negative). */
export type Subject = number;

/** From when it starts until it stops, there is a background animation in the room: it is saved with the game. */
const BAM = { START: [7, 9], STOP: [8, 10] };
const PINNACLE = 7, TITLE = 95, LOBBY = { room: 73, door: 584 }, ITEM = { DRESS: 56, CLOTHES: 58 }, HOTEL_ITEMS = [54, 56, 58, 59, 60, 61], STATE = { HOTEL_REMOVED: 3, DRESSED: 19, ZOMBIES: 21, RECEPTIONIST: 35, HOTEL_ESCAPE: 93, INTRO: 117 };
/** Joe is in his usual clothes (0), in his underwear or as a dancer. */
const DRESS = { CLOTHES: 0, UNDERWEAR: 1, DRESS: 2 };
const COMMANDS = new Map<string, Command[]>();
for (const c of TABLES.commands) { const key = `${c.verb},${c.a},${c.b}`; COMMANDS.set(key, [...(COMMANDS.get(key) ?? []), c]); }
/** It is one too many in the original, and leaves Joe locked in behind the waterfall; ScummVM skips it too. */
const SKIPPED = 649;
const commandsFor = (verb: QueenVerb, a: Subject, b: Subject) => (COMMANDS.get(`${verb},${a},${b}`) ?? []).filter((c) => c.id !== SKIPPED);
const describe = (id: number) => TEXTS.descriptions[id - 1]!, isScene = (s: string) => /.\.CUT$/i.test(s), isTalk = (s: string) => /.\.DOG$/i.test(s);

/** What happens on treading a closed floor: a scene, or a phrase of Joe's if it is a number. */
type Blocked = string | number | ((world: World) => { play: string; then?: () => void } | null) | undefined;
/** A different scene each time; the last one repeats. */
const inTurn = (slot: number, ...plays: string[]): Blocked => (world) => {
  const now = world.state(slot), play = plays[now];
  return play ? { play, then: () => { if (now < plays.length - 1) world.setState(slot, now + 1); } } : null;
};
const CLOSED: Record<number, (area: number, step: number) => Blocked> = {
  4: () => 16, 6: () => "C6C.CUT", 14: () => "C14B.CUT", 16: (area) => (area === 3 ? "C16A.CUT" : undefined), 17: (_, step) => ({ 4: "C17A.CUT", 2: "C17B.CUT" })[step],
  22: () => "C22A.CUT", 26: () => "C26B.CUT", 30: () => "C30A.CUT", 32: () => "C32C.CUT", 50: (area) => (area === 6 ? inTurn(STATE.ZOMBIES, "C50D.CUT", "C50H.CUT") : undefined),
  53: () => "C53B.CUT", 55: () => 19, 71: () => 21,
  73: () => (world) => {
    const event = (inTurn(STATE.HOTEL_ESCAPE, "C73A.CUT", "C73B.CUT", "C73C.CUT") as (w: World) => { play: string; then?: () => void } | null)(world);
    return event?.play === "C73A.CUT" ? { ...event, then: () => { world.setState(STATE.DRESSED, DRESS.UNDERWEAR); event.then?.(); } } : event;
  },
  100: (area) => (area === 7 ? 17 : undefined), 101: (area) => (area === 5 ? (world) => (world.state(187) === 0 ? { play: "C101B.CUT" } : null) : undefined),
  103: (area) => (area === 3 ? inTurn(STATE.RECEPTIONIST, "C103B.CUT", "C103E.CUT") : undefined),
};

/** Whether anything happens on treading a closed floor of that room. */
export const guarded = (room: number) => room in CLOSED;

export type Game = ReturnType<typeof createGame>;
export function createGame(world: World, stage: Stage) {
  /** The exit being crossed and the room it leads to; a scene can cancel it. */
  let entry = 0, destination = 0;
  const say = (id: number) => stage.comment(describe(id), id, false), reply = (id: number) => stage.comment(TEXTS.joe[id - 1]!, id, true);

  /** Enters a room: by the object `through` or, if not, at the place `at`. Joe already has his place when it is shown. */
  const enter = async (room: number, through = 0, at: Point | null = null) => {
    world.leaveRoom(); world.setRoom(room);
    if (through) world.placeJoe(world.get(through, "x"), world.get(through, "y")); else if (at) world.placeJoe(at.x, at.y);
    await stage.room(room, through || undefined);
  };

  /** What some scenes do with code of their own, if it changes the game. */
  const special = async (n: number) => {
    if (BAM.START.includes(n) || BAM.STOP.includes(n)) world.remember("bam", BAM.START.includes(n) ? 1 : 0);
    await stage.special?.(n);
    if (n === 2) { world.take(ITEM.DRESS); world.setState(STATE.DRESSED, DRESS.DRESS); }
    else if (n === 3) { world.take(ITEM.CLOTHES); world.setState(STATE.DRESSED, DRESS.CLOTHES); }
    else if (n === 4) world.setState(STATE.DRESSED, DRESS.UNDERWEAR);
    else if (n === 9) world.setState(148, 1);
    else if (n === 11) { for (const o of [521, 526]) world.show(o); for (const o of [522, 523, 525]) world.hide(o); world.setState(157, 1); }
    else if (n === 12) { for (const o of [524, 526]) world.hide(o); }
    else if (n === 14) stage.end();
    else if (n === 19) world.setState(167, 1);
    else if (n === 23) world.setOpen(103, 7, true);
    else if (n === 25) world.setState(85, 1);
    else if (n === 33) { const tries = (world.recall("tries") ?? 0) + 1; world.remember("tries", tries % 4); if (tries === 4) await say(226); }
  };

  const play = async (name: string) => { for (let next: string | null = name.toUpperCase(); next;) next = await playOne(next); };
  /** A scene. Returns the one that follows, if any. */
  const playOne = async (name: string): Promise<string | null> => {
    const scene = SCENES[name];
    if (!scene) throw Error(`no existe la escena ${name}`);
    const before = world.room(), start = world.joe(), stands = scene.steps.findLast(({ to }) => to)?.to;
    if (scene.final) entry = 0;
    await stage.scene(name, scene);
    for (const [i, { n, from, special: move }] of scene.steps.entries()) {
      await stage.beforeStep?.(name, scene, i);
      if (move) await special(move);
      if (from === n) world.show(n); else if (from) world.copy(from, n);
      await stage.step?.(name, scene, i);
    }
    const left = stage.sceneOver?.() ?? (stands ? { x: stands[0]!, y: stands[1]! } : null);
    const [joeRoom, x, y] = scene.joe as [number, number, number], ends = joeRoom || scene.last || before, at = joeRoom && (x || y) ? { x, y } : left;
    if (ends !== world.room()) await enter(ends, 0, at); else if (at) world.placeJoe(at.x, at.y);
    for (const [slot, value, object, room, area, from] of scene.changes as [number, number, number, number, number, number][]) {
      if (slot > 0 && world.state(slot) !== value) continue;
      if (slot <= 0) world.setState(-slot, value);
      if (object > 0) { world.show(object); if (from > 0) world.copy(from, object); } else if (object < 0) world.hide(-object);
      if (room > 0) world.setOpen(room, Math.abs(area), area > 0);
    }
    const next = scene.talk ? await talk(scene.talk, scene.talkTo!) : null;
    if (next || scene.another) return next;
    if (scene.final) destination = entry = 0;
    else if (entry > 0) { const to = world.get(entry, "room"); if (to !== world.room()) await enter(to, entry); if (destination === to) destination = 0; }
    else if (before !== world.room()) await enter(before, 0, start);
    // On reaching the jungle he loses what he was carrying in the hotel.
    if (world.room() === 1 && !world.state(STATE.HOTEL_REMOVED)) { for (const item of HOTEL_ITEMS) world.take(item); world.setState(STATE.HOTEL_REMOVED, 1); }
    return null;
  };

  const talk = async (name: string, person: number): Promise<string | null> => {
    if (person <= 0 || !world.visible(person) || world.get(person, "entry") > 0) return null;
    if (!bits.talks(world.get(person, "state"))) { await reply(24 + stage.random(2)); return null; }
    return converse(world, name, stage);
  };
  /** A description may really be the name of a scene or a conversation. */
  const perform = async (id: number, person: number): Promise<"scene" | "talk" | null> => {
    const name = describe(id);
    if (isScene(name)) { await play(name); return "scene"; }
    if (!isTalk(name)) return null;
    const next = await talk(name.toUpperCase(), person);
    if (next) await play(next);
    return "talk";
  };

  /** Joe goes to a point. `false` if he does not get there: there is no way, or something stops him. */
  const go = async (target: Point, facing: Facing | null): Promise<boolean> => {
    if (world.room() === PINNACLE) return true; // from up high one only chooses where to go
    const way = world.walk(target);
    if (!way) { destination = 0; await reply(4); return false; }
    await stage.walk(way.via, way.closed ? null : facing);
    world.placeJoe(way.to.x, way.to.y);
    if (!way.closed) return true;
    entry = destination = 0;
    const found = CLOSED[world.room()]?.(way.closed, way.step!), event = typeof found === "function" ? found(world) : typeof found === "string" ? { play: found } : null;
    if (typeof found === "number") await reply(found);
    if (event) { await play(event.play); event.then?.(); }
    return false;
  };

  /** The conditions of an order: what Joe will say if they hold, `null` if they do not, and `false` if they do not and he has already said why. */
  const check = async (states: number[][], last: boolean, person: number): Promise<number | null | false> => {
    const failed = states.find(([slot, value]) => slot! > 0 && world.state(slot!) !== value);
    if (failed) {
      const id = failed[2]!;
      if (!id || !last) return null;
      if (!(await perform(id, person))) await say(id);
      return false;
    }
    let speech = 0;
    for (const [slot, value, id] of states) if (slot! <= 0) { world.setState(-slot!, value!); speech = id!; }
    return speech;
  };

  /** Opens or closes `n`. `false` if it already was. */
  const turn = (verb: QueenVerb, n: number): boolean => {
    const state = world.get(n, "state"), shut = verb === VERB.CLOSE, door = Math.abs(world.get(n, "entry"));
    if (bits.shut(state) === shut) return false;
    world.set(n, "state", bits.withOpenVerb(bits.withShut(state, shut), shut));
    if (door) world.set(n, "entry", shut ? -door : door);
    return true;
  };
  /** The door also opens or closes from the other side, if it has the same order there. */
  const turnOther = (verb: QueenVerb, n: number) => {
    const command = TABLES.commands.find((c) => c.verb === verb && c.a === n && !c.b && (!c.states || c.states.some(([slot, value]) => slot! > 0 && world.state(slot!) === value)));
    if (!command) return;
    if (command.image) world.set(n, "image", command.image);
    turn(verb, n);
  };

  const run = async (command: Command, said: number, verb: QueenVerb, a: Subject, b: Subject, person: number): Promise<number> => {
    let speech = said, cut = false;
    for (const [area, room] of command.areas ?? []) world.setOpen(room!, Math.abs(area!), area! > 0);
    if (verb !== VERB.TALK && verb !== VERB.WALK) for (const n of [a, b]) { const how = n > 0 ? bits.grab(world.get(n, "state")) : "none"; if (how !== "none") await stage.grab(how); }
    const done = speech > 0 ? await perform(speech, person) : null;
    if (done) { speech = 0; cut = done === "scene"; }
    for (const [to, from] of command.objects as [number, number][] ?? []) {
      const n = Math.abs(to);
      if (to < 0) { if (world.visible(n)) world.hide(n); continue; }
      world.show(n);
      if (from === -1 && world.visible(n)) {
        const image = world.get(n, "image");
        world.set(n, "name", 0);
        if (n !== a && world.get(n, "room") === world.room() && !isPerson(image)) world.set(n, "image", -(image + 10));
      }
      if (from > 0) world.copy(from, n);
    }
    for (const [to, from] of command.items as [number, number][] ?? []) {
      const n = Math.abs(to);
      if (from > 0) world.copyItem(from, n);
      if (to > 0) world.give(n); else world.take(n);
    }
    if (command.image && a > 0) { const image = world.get(a, "image"); if (command.image > 0) world.set(a, "image", command.image); else if (image > 0) world.set(a, "image", -(image + 10)); }
    if ((command.song ?? 0) > 0 && verb !== VERB.OPEN && verb !== VERB.CLOSE) stage.song(command.song!);
    if (command.special === 2) { if (world.state(STATE.DRESSED) === DRESS.CLOTHES) { await play("CDRES.CUT"); world.give(ITEM.CLOTHES); } else await play("CUDRS.CUT"); }
    if (command.special === 3) { await play("CDCLO.CUT"); world.give(ITEM.DRESS); }
    if (command.special === 1) stage.journal?.(); else if (command.special) await special(command.special);
    if (a > 0 && (verb === VERB.OPEN || verb === VERB.CLOSE) && !cut) {
      if (!turn(verb, a)) await reply(verb === VERB.OPEN ? 9 : 10);
      else { if (command.song) stage.song(Math.abs(command.song)); const other = Math.abs(world.get(a, "entry")); if (other) turnOther(verb, other); }
    } else if (a > 0 && verb === VERB.MOVE) world.set(a, "state", bits.withShut(world.get(a, "state"), false));
    if (speech > 0) await say(speech);
    return speech;
  };

  /** Looking at something. Some things have several descriptions: at random, in turns or until they run out. */
  const look = async (n: Subject) => {
    if (n > 0 && !world.visible(n)) return;
    const first = n < 0 ? world.item(-n, "description") : world.get(n, "description"), i = TABLES.sayings.findIndex(([object]) => object === n);
    let id = first;
    if (i >= 0) {
      const [, type, last, initial] = TABLES.sayings[i] as [number, number, number, number], seen = world.recall(`s${i}`) ?? initial;
      if (type === 2) id = seen + 1 > last ? first : seen + 1;
      else if (type === 3) id = seen === last ? seen : seen + 1;
      else if (type === 1 || seen) { id = seen; while (last > first && id === seen) id = first + stage.random(last - first); }
      world.remember(`s${i}`, id);
    }
    if (id) await say(id);
  };

  /** There is no order for that: Joe says why not. */
  const refuse = async (verb: QueenVerb, a: Subject, b: Subject) => {
    const person = (n: Subject) => n > 0 && isPerson(world.get(n, "image"));
    if (verb === VERB.LOOK) await look(a);
    else if (verb === VERB.OPEN) await reply(1);
    else if (verb === VERB.CLOSE) await reply(2);
    else if (verb === VERB.USE) { const own = a < 0 ? world.item(-a, "useSaying") : 0; await (own > 0 ? say(own) : reply(2)); }
    else if (verb === VERB.TALK) await reply(24 + stage.random(2));
    else if (verb === VERB.MOVE) await reply(person(a) ? 18 : 3);
    else if (verb === VERB.GIVE) { if (a > 0) await reply(12); else if (b <= 0) await reply(11); else if (person(b)) await reply(27 + stage.random(2)); }
    else if (verb === VERB.PICK_UP) await reply(a < 0 ? 14 : person(a) ? 20 : 5 + stage.random(3));
  };

  const act = async (asked: QueenVerb, a: Subject, b: Subject) => {
    const target = b > 0 ? b : a > 0 ? a : 0;
    if ([a, b].some((n) => n > 0 && !world.visible(n))) return;
    const verb = asked === VERB.USE && a > 0 && world.get(a, "entry") > 0 ? VERB.WALK : asked;
    if (target) {
      let to: Point = { x: world.get(target, "x"), y: world.get(target, "y") };
      if (!to.x && !to.y) { const [x0, y0, x1, y1] = TABLES.boxes[target - 1] as [number, number, number, number]; to = { x: Math.trunc((x0 + x1) / 2), y: Math.trunc((y0 + y1) / 2) }; }
      if (verb === VERB.WALK) { entry = world.get(target, "entry"); if (entry > 0) { destination = world.get(entry, "room"); to = world.walkOff(target) ?? to; } }
      if (!(await go(to, bits.facing(world.get(target, "state"))))) return;
      if (verb === VERB.WALK && world.get(target, "entry") < 0) return; // a closed door
    }
    const list = commandsFor(verb, a, b);
    if (!list.length) return refuse(verb, a, b);
    let speech = 0, last = list[0]!;
    for (const [i, command] of list.entries()) {
      last = command;
      const passed = command.states ? await check(command.states, i === list.length - 1, target) : 0;
      if (passed === false) return;
      if (passed !== null) { speech = await run(command, passed, verb, a, b, target); break; }
    }
    if (speech <= 0 && verb === VERB.LOOK) await look(a); else if ((last.song ?? 0) < 0) stage.song(-last.song!);
  };

  return {
    enter, play,
    /** Does `verb` with `a` (and `b`), and changes room if that takes him through an exit. */
    async do(verb: QueenVerb, a: Subject, b: Subject = 0) {
      entry = destination = 0;
      await act(verb, a, b);
      if (destination) await enter(destination, Math.max(0, entry));
      entry = destination = 0;
    },
    /** Walks to a point of the floor, and nothing else. */
    async walkTo(point: Point) { entry = destination = 0; await go(point, null); },
    /** The introduction: the robbery, the credits and the arrival in Rio. */
    async intro() { await enter(TITLE); for (const name of ["CLOGO.CUT", "CDINT.CUT", "CRED.CUT"]) await play(name); },
    /** It starts like the game after the introduction: Joe at the hotel's reception. */
    async start() { await enter(LOBBY.room, LOBBY.door); await play("C70D.CUT"); world.setState(STATE.INTRO, 1); },
  };
}
