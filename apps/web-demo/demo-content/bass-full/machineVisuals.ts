// Sprites y personajes del bloque 2 (machine.json). Los estados son declarativos: cada etapa monta su sprite, y al
// volver a la sala o restaurar una partida se ve la etapa guardada sin depender de peticiones de animación.
import { cond, type Condition, type SceneSprite } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { OPENING_FOSTER } from "../bass-opening/visuals";
import { BODY, BOLT, EYE_OPEN, FURNACE_DOOR, JOEY_FURNACE, LIFT_BARREL, LIFT_FAR, LIFT_NEAR, LOADER_PHASE, LOW_LIFT, REICH_SHOT, S3, SLIDE } from "./ids";
import { kit } from "./room";
import assets from "./machine.json";

const ROOT = "/assets/demos/bass-full";
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: frames.map((f) => `${ROOT}/${f}`), fps: assets.fps, loop });
type Clips = Record<string, string[]>;
const MEGAS = ["loader", "loader_full", "sml_loader", "sml_loader_full", "reich"] as const;
const mega = (id: (typeof MEGAS)[number]): CharacterDefinition => {
  const c = assets.actors[id].clips as Clips;
  return { id: `machine-${id}`,
    clips: { idle: clip(c.stand_west!), north: clip(c.north!), south: clip(c.south!), west: clip(c.west!), east: clip(c.east!) },
    stand: { north: clip(c.stand_north!), south: clip(c.stand_south!), west: clip(c.stand_west!), east: clip(c.stand_east!) },
    ...(c.talk ? { speaking: clip(c.talk) } : {}) };
};
const j = assets.actors.joey.clips as Clips;
const pose = (name: string) => clip(j[name]!);
/** Joey con sus dos trabajos (joey_jump_seq y joey_door_seq) en un mismo lienzo. */
const JOEY_WORKER: CharacterDefinition = { id: "joey-worker",
  clips: { idle: pose("st_down"), north: pose("up"), south: pose("down"), west: pose("left"), east: pose("right") },
  stand: { north: pose("st_up"), south: pose("st_down"), west: pose("st_left"), east: pose("st_right") },
  speaking: pose("talk_down"),
  speakingByDirection: { north: pose("talk_up"), south: pose("talk_down"), west: pose("talk_left"), east: pose("talk_right") },
  actions: { jump: clip(j.jump!, false), slot: clip(j.slot!, false) },
};
export const MACHINE_CHARACTERS: Record<string, CharacterDefinition> = {
  ...Object.fromEntries(MEGAS.map((id) => [`machine-${id}`, mega(id)])), joey: JOEY_WORKER,
};
export const JOEY_CANVAS_HEIGHT = assets.actors.joey.size[1]!;
const foster = assets.actors.furnace_foster.clips;
export const FURNACE_PLAYER_CHARACTERS: Record<string, CharacterDefinition> = { [S3]: {
  ...OPENING_FOSTER, id: "furnace-foster",
  actions: { ...OPENING_FOSTER.actions, search: clip(foster.search, false), try_door: clip(foster.try_door, false) },
} };

type Frames = { image: string; rect: number[] }[];
const source = assets.sprites as Record<string, Record<string, Frames>>;
const frames = (id: string, name: string) => source[id]![name]!.map(({ image, rect: [x, y, w, h] }) => ({
  image: `${ROOT}/${image}`, rect: [x! / 320, y! / 192, w! / 320, h! / 192] as [number, number, number, number],
}));
interface StageOptions { loop?: boolean; feet?: number; front?: boolean; first?: boolean }
/** Un sprite visible solo en su etapa: reproduce `name` al aparecer y se queda en el último fotograma. */
const stage = (id: string, sprite: string, name: string, when?: Condition, { loop = false, feet, front, first }: StageOptions = {}): SceneSprite => ({
  id, animation: "play", ...(when ? { when } : {}),
  ...(front ? { baseZ: 1000 } : feet !== undefined ? { baseZ: kit.floorZ(feet * 6) } : {}),
  animations: { play: { frames: first ? frames(sprite, name).slice(0, 1) : frames(sprite, name), fps: assets.fps, loop } },
});
const is = (flag: string, ...values: (string | number)[]) => cond.any(...values.map((equals) => cond.flag(flag, { equals })));
/** Duración de una secuencia en ciclos de juego (un fotograma por ciclo). */
export const framesOf = (sprite: string, name: string) => source[sprite]![name]!.length;

export const CONVEYOR_SPRITES: SceneSprite[] = [
  stage("lift_far", "lift_far", "idle", cond.not(cond.flag(LIFT_FAR))),
  stage("lift_far-down", "lift_far", "down", is(LIFT_FAR, "down")), stage("lift_far-up", "lift_far", "up", is(LIFT_FAR, "up")),
  stage("lift_near", "lift_near", "idle", cond.not(cond.flag(LIFT_NEAR))),
  stage("lift_near-down", "lift_near", "down", is(LIFT_NEAR, "down")), stage("lift_near-up", "lift_near", "up", is(LIFT_NEAR, "up")),
  stage("top_barrel", "top_barrel", "idle", is(LIFT_BARREL, "on"), { feet: 129 }), stage("top_barrel-down", "top_barrel", "down", is(LIFT_BARREL, "down")),
  stage("loader-unload", "loader_unload", "seq1", is(LOADER_PHASE, 6), { feet: 128 }),
  stage("loader-unloaded", "loader_unload", "seq2", is(LOADER_PHASE, 7), { feet: 128 }),
  stage("loader-reverse", "loader_unload", "reverse", is(LOADER_PHASE, 8), { feet: 128 }),
  stage("foster-slide", "foster_slide", "play", is(SLIDE, "top"), { front: true }),
];
export const FACTORY_LOADER_SPRITE = stage("loader-load", "loader_load", "play", is(LOADER_PHASE, 3), { feet: 160 });

// STEVE_SPY_LOGIC: el ascensor bajo tapa a Foster salvo que pise la franja de delante. En el juego es la fila 184; aquí se anda sin rejilla, y la franja
// empieza en la 180.
const LOW = { feet: 179 };
const EYE_CLIPS = [["play", "open"], ["blink", "blink"], ["shoot", "shoot"]] as const;
export const FURNACE_SPRITES: SceneSprite[] = [
  stage("lights1", "lights1", "idle", undefined, { loop: true }), stage("furnace", "furnace", "idle", undefined, { loop: true }),
  ...["low_lift_2", "low_lift_3", "low_lift"].flatMap((id) => [
    stage(`${id}-rest`, id, "up", is(LOW_LIFT, "rest"), { ...LOW, first: true }), stage(`${id}-up`, id, "up", is(LOW_LIFT, "up"), LOW),
    stage(`${id}-down`, id, "down", is(LOW_LIFT, ...(id === "low_lift_3" ? ["down"] : []), "down-near", "unload", "land"), LOW),
  ]),
  stage("convey", "convey", "idle", is(LOW_LIFT, "unload"), { ...LOW, loop: true }),
  stage("low_barrel-down", "low_barrel", "down", is(LOW_LIFT, "down-near"), LOW), stage("low_barrel-in", "low_barrel", "in", is(LOW_LIFT, "unload"), LOW),
  stage("joey-fly", "joey_fly", "play", is(JOEY_FURNACE, "flying"), { front: true }),
  stage("eye-closed", "eye_ball", "idle", cond.not(cond.flag(EYE_OPEN)), { front: true }),
  { ...stage("eye_ball", "eye_ball", "open", cond.flag(EYE_OPEN), { front: true }),
    animations: Object.fromEntries(EYE_CLIPS.map(([name, clipName]) => [name, { frames: frames("eye_ball", clipName), fps: assets.fps }])) },
  stage("furnace_door", "furnace_door", "idle", cond.not(cond.flag(FURNACE_DOOR))), stage("furnace_door-open", "furnace_door", "open", is(FURNACE_DOOR, "opening")),
  stage("smoulder", "smoulder", "idle", cond.flag(BODY), { loop: true, feet: 161 }),
  stage("reich-shot1", "reich_shot", "shot1", is(REICH_SHOT, 1), { feet: 168 }), stage("reich-shot2", "reich_shot", "shot2", is(REICH_SHOT, 2), { feet: 168 }),
  stage("eye-bolt1", "eye_bolt", "bolt1", is(BOLT, 1), { front: true }), stage("eye-bolt2", "eye_bolt", "bolt2", is(BOLT, 2), { front: true }),
  stage("foster-land", "foster_slide2", "play", is(SLIDE, "bottom"), { front: true }),
];
