// Sprites y personajes de las pantallas 5 (Skorl), 18 (planta motriz) y 9 (vestíbulo): power.json.
import { cond, type Condition, type SceneSprite } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { OPENING_FOSTER } from "../bass-opening/visuals";
import { BULB_OUT, FOSTER_DEATH, GORDON_TRIP, JOEY_PUSH, LIFT_POWER, MOTOR_OFF, POWER_DOOR, POWER_OFF, PUTTY_IN, S18, S5, S9, SCANNING, STEAM } from "./ids";
import { kit } from "./room";
import assets from "./power.json";

const ROOT = "/assets/demos/bass-full";
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: frames.map((f) => `${ROOT}/${f}`), fps: assets.fps, loop });
type ActorId = keyof typeof assets.actors;
const clips = (id: ActorId) => assets.actors[id].clips as Record<string, string[]>;
export const actorHeight = (id: ActorId) => kit.spriteHeight(assets.actors[id].size[1]! * 6);
export const actorFeet = (id: ActorId) => assets.actors[id].feet as [number, number];

/** Personaje que no anda: un reposo para todas las direcciones, su forma de hablar y sus gestos. */
const fixed = (id: ActorId, rest: string, talk: string, actions: string[] = [], extra: Partial<CharacterDefinition> = {}): CharacterDefinition => {
  const c = clips(id), idle = clip(c[rest]!);
  return { id: `power-${id}-${rest}`, clips: { idle, north: idle, south: idle, west: idle, east: idle }, idleLoop: true, speaking: clip(c[talk]!),
    actions: { rest: clip(c[rest]!.slice(0, 1), false), ...Object.fromEntries(actions.map((name) => [name, clip(c[name]!, false)])) }, ...extra };
};
const w = clips("gordon_walk");
const directions = (pick: (name: string) => CharacterClip) => ({ north: pick("up"), south: pick("down"), west: pick("left"), east: pick("right") });
export const POWER_CHARACTERS: Record<string, CharacterDefinition> = {
  // SKORL_LOGIC 8210: según fnRandom(31), vigila, parpadea o espera hasta 31 ciclos y vuelve a tirar.
  skorl: fixed("skorl", "stand", "talk", ["worried"], { idlePause: [0, 38000],
    idleVariants: ["watch", "blink"].map((name) => ({ clip: clip(clips("skorl")[name]!, false), weight: 1 })) }),
  "gordon-asleep": fixed("gordon", "sleep", "talk", ["wake"]),
  "gordon-awake": fixed("gordon", "awake", "talk"),
  "gordon-walker": { id: "power-gordon-walker", clips: { idle: clip(w.st_down!), ...directions((d) => clip(w[d]!)) }, stand: directions((d) => clip(w[`st_${d}`]!)),
    speaking: clip(w.talk_down!), speakingByDirection: directions((d) => clip(w[`talk_${d}`]!)), actions: { rest: clip(w.st_right!, false), irate: clip(w.irate!, false) } },
  dad: fixed("dad", "work", "to_foster", ["to_foster", "to_son", "with_gun", "look_card", "gun_away", "draw_gun"]),
  son: fixed("son", "work", "to_foster", ["to_foster", "to_dad"]),
};
const player = (id: "power_foster" | "lobby_foster"): CharacterDefinition => ({ ...OPENING_FOSTER, id, actions: { ...OPENING_FOSTER.actions,
  ...Object.fromEntries(Object.entries(clips(id)).filter(([name]) => name !== "anchor").map(([name, frames]) => [name, clip(frames, false)])) } });
export const POWER_PLAYER_CHARACTERS: Record<string, CharacterDefinition> = {
  [S5]: OPENING_FOSTER, [S18]: player("power_foster"), [S9]: player("lobby_foster"),
};

type Frames = { image: string; rect: number[] }[];
const source = assets.sprites as Record<string, Record<string, Frames>>;
export const powerFrames = (id: string, name: string) => source[id]![name]!.length;
const sprite = (id: string, name: string, when?: Condition, { loop = false, front = false, last = false } = {}): SceneSprite => ({
  id: `${id}-${name}${last ? "-last" : ""}`, animation: "play", ...(when ? { when } : {}), ...(front ? { baseZ: 1000 } : {}),
  animations: { play: { fps: assets.fps, loop, frames: source[id]![name]!.slice(last ? -1 : 0).map(({ image, rect: [x, y, width, h] }) => ({
    image: `${ROOT}/${image}`, rect: [x! / 320, y! / 192, width! / 320, h! / 192] as [number, number, number, number] })) } },
});
const is = (flag: string, equals: string) => cond.flag(flag, { equals });
const no = (flag: string) => cond.not(cond.flag(flag));
const OPEN = is(POWER_DOOR, "open");
const socket = (name: string, ...when: Condition[]) => sprite("socket", name, cond.all(no(POWER_DOOR), ...when));
export const POWER_SPRITES: SceneSprite[] = [
  sprite("power_door", "idle", no(POWER_DOOR)), sprite("power_door", "blast", is(POWER_DOOR, "blast")), sprite("power_door", "blast", OPEN, { last: true }),
  sprite("left_lever", "on", cond.all(OPEN, no(MOTOR_OFF))), sprite("left_lever", "off", cond.all(OPEN, cond.flag(MOTOR_OFF))),
  sprite("right_lever", "off", cond.all(OPEN, no(LIFT_POWER))), sprite("right_lever", "on", cond.all(OPEN, cond.flag(LIFT_POWER))),
  socket("lit", no(BULB_OUT), no(POWER_OFF)), socket("dark", no(BULB_OUT), cond.flag(POWER_OFF)),
  socket("empty", cond.flag(BULB_OUT), no(PUTTY_IN)), socket("putty", cond.flag(PUTTY_IN)),
  sprite("power_switch", "on", no(POWER_OFF)), sprite("power_switch", "off", cond.flag(POWER_OFF)),
  sprite("power_motor", "spin", no(MOTOR_OFF), { loop: true }), sprite("power_motor", "stop", cond.flag(MOTOR_OFF)),
  sprite("steam_alert", "play", is(GORDON_TRIP, "alert")),
  sprite("joey_push", "push", is(JOEY_PUSH, "push")), sprite("joey_push", "unpush", is(JOEY_PUSH, "unpush")),
  sprite("steam", "off", no(STEAM), { loop: true, front: true }), sprite("steam", "low", is(STEAM, "low"), { loop: true, front: true }),
  sprite("steam", "burst", is(STEAM, "burst"), { loop: true, front: true }),
  sprite("blowoff", "play", is(FOSTER_DEATH, "blowoff"), { front: true }),
];
export const LOBBY_SPRITES: SceneSprite[] = [
  sprite("fans", "idle", undefined, { loop: true }), sprite("lobby_door", "idle"),
  sprite("scanner", "scan", cond.flag(SCANNING), { front: true }), sprite("scandie", "play", is(FOSTER_DEATH, "scandie"), { front: true }),
];
