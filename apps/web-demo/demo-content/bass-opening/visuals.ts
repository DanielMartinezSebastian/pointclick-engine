import { cond, sceneAuthoring, type Condition, type SceneSprite, type SceneSpriteFrame } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import assets from "./actors.json";

const ROOT = "/assets/demos/bass-opening";
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: frames.map((f) => `${ROOT}/${f}`), fps: assets.fps, loop });
const character = (id: "foster" | "mini"): CharacterDefinition => {
  const c = assets.actors[id].clips as Record<string, string[]>;
  const walk = c.walk!;
  const pose = (i: number) => clip([walk[i]!]);
  return {
    id: `opening-${id}`,
    clips: { idle: pose(40), north: clip(walk.slice(0, 10)), south: clip(walk.slice(10, 20)), west: clip(walk.slice(20, 30)), east: clip(walk.slice(30, 40)) },
    stand: { south: pose(40), west: pose(42), north: pose(44), east: pose(46) },
    ...(c.talk_down ? {
      speaking: clip(c.talk_down),
      speakingByDirection: { south: clip(c.talk_down), north: clip(c.talk_up!), west: clip(c.talk_left!), east: clip(c.talk_right!) },
    } : { speaking: pose(40), speakingByDirection: { south: pose(40), north: pose(44), west: pose(42), east: pose(46) } }),
    actions: Object.fromEntries(Object.entries(c).filter(([name]) => name !== "walk" && !name.startsWith("talk_")).map(([name, frames]) => [name, clip(frames, false)])),
  };
};
export const OPENING_FOSTER = character("foster");
export const MINI_FOSTER = character("mini");
const guardCharacter = (id: "guard" | "jobsworth" | "full_guard"): CharacterDefinition => {
  const c = assets.actors[id].clips as Record<string, string[]>;
  return { id: `opening-${id}`,
    clips: { idle: clip(c.stand_south!), north: clip(c.north!), south: clip(c.south!), west: clip(c.west!), east: clip(c.east!) },
    stand: { north: clip(c.stand_north!), south: clip(c.stand_south!), west: clip(c.stand_west!), east: clip(c.stand_east!) },
    speaking: clip(c.talk!),
    actions: Object.fromEntries(Object.entries(c).filter(([name]) => ["kick", "kick2", "lean_out", "lean_back"].includes(name)).map(([name, list]) => [name, clip(list, false)])),
  };
};
const guard = guardCharacter("guard");
const smoke = assets.actors.guard.clips;
export const OPENING_CHARACTERS: Record<string, CharacterDefinition> = {
  guard, jobsworth: guardCharacter("jobsworth"), full_guard: guardCharacter("full_guard"),
  watchman: { ...guard, id: "opening-watchman", stand: undefined, idleLoop: true,
    clips: { ...guard.clips, idle: clip([...smoke.smoke1, ...smoke.smoke2, ...smoke.smoke3, ...smoke.smoke2, ...smoke.smoke4]) } },
};
export const GUARD_HEIGHTS = Object.fromEntries(["guard", "jobsworth", "full_guard"].map((id) => [id, (assets.actors as Record<string, { size: number[] }>)[id]!.size[1]!]));
export const FOSTER_HEIGHT = assets.actors.foster.size[1]!;
export const MINI_HEIGHT = assets.actors.mini.size[1]!;
export const OPENING_PLAYER_CHARACTERS = { "bass-s0-high": OPENING_FOSTER, "bass-s0-low": MINI_FOSTER, "bass-s1": OPENING_FOSTER, "bass-s2": OPENING_FOSTER };
const crouchedPose = clip(assets.actors.foster.clips.crouch.slice(-1));
export const CROUCHED_PLAYER_CHARACTERS = { ...OPENING_PLAYER_CHARACTERS, "bass-s0-high": {
  ...OPENING_FOSTER, id: "opening-crouched", stand: undefined,
  clips: { idle: crouchedPose, north: crouchedPose, south: crouchedPose, east: crouchedPose, west: crouchedPose },
  speaking: crouchedPose, speakingByDirection: undefined,
} };
const blank = clip(["blank.png"]);
export const HIDDEN_PLAYER: CharacterDefinition = { id: "opening-hidden", clips: { idle: blank, north: blank, south: blank, east: blank, west: blank } };
export const CLIMBING_PLAYER_CHARACTERS = Object.fromEntries(Object.keys(OPENING_PLAYER_CHARACTERS).map((scene) => [scene, HIDDEN_PLAYER]));

type Frames = { image: string; rect: number[] }[];
const frames = (list: Frames): SceneSpriteFrame[] => list.map(({ image, rect: [x, y, w, h] }) => ({ image: `${ROOT}/${image}`, rect: [x! / 320, y! / 192, w! / 320, h! / 192] }));
const source = assets.sprites as Record<string, Record<string, Frames>>;
const layers = assets.layers as Record<string, { foreground: boolean; baseY?: number }>;
const { floorZ } = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] } });
const sprite = (id: string, loop = false, when?: Condition): SceneSprite => ({
  id, animation: "idle", ...(when ? { when } : {}),
  ...(layers[id]?.foreground ? { baseZ: 1000 } : layers[id]?.baseY !== undefined ? { baseZ: floorZ(layers[id]!.baseY! * 6) } : {}),
  animations: Object.fromEntries(Object.entries(source[id]!).map(([name, list]) => [name, { frames: frames(list), fps: assets.fps, loop: name === "idle" && loop }])),
});
const stairs = (): SceneSprite => ({ id: "stairs-animation", animation: "hidden", baseZ: 1000, when: cond.flag("opening.stairs"),
  animations: { hidden: { frames: [] }, down: { frames: frames(source.stairs!.down!), fps: assets.fps }, down_start: { frames: frames(source.stairs!.down!).slice(0, 64), fps: assets.fps }, up: { frames: frames(source.stairs!.up!), fps: assets.fps } },
});
const factory = (): SceneSprite[] => [
  ...Array.from({ length: 7 }, (_, i) => sprite(`fan${i + 1}`, true)),
  sprite("press", true), sprite("small_door", false, cond.not(cond.flag("opening.smallDoorClosed"))), sprite("load_point"),
  { ...sprite("small_door"), id: "small-door-closed", when: cond.flag("opening.smallDoorClosed"), animations: { idle: { frames: frames(source.small_door!.close!).slice(-1) } } },
  sprite("bar", false, cond.not(cond.flag("bar.taken"))),
  sprite("door", false, cond.not(cond.flag("door.open"))),
  { ...sprite("door"), id: "door-open", when: cond.flag("door.open"), animations: { ...sprite("door").animations, idle: { frames: frames(source.door!.open!).slice(-1) } } },
  stairs(),
  { ...sprite("guard_shoot"), animation: "hidden", baseZ: 1000, when: cond.flag("opening.shot"), animations: { hidden: { frames: [] }, ...sprite("guard_shoot").animations } },
  { ...sprite("guard_shoot"), id: "guard-laser", animation: "hidden", baseZ: 1002, when: cond.flag("opening.shot"), animations: { hidden: { frames: [] }, ...sprite("guard_shoot").animations } },
  { ...sprite("foster_shot"), animation: "hidden", baseZ: 1001, when: cond.flag("opening.shot"), animations: { hidden: { frames: [] }, ...sprite("foster_shot").animations } },
];
export const OPENING_SPRITES: Record<string, SceneSprite[]> = {
  "s0-high": factory(), "s0-low": factory(),
  s1: [...["lfan1", "lfan2", "smoke1", "smoke2", "fire1", "fire2", "car_up", "car_down"].map((id) => sprite(id, true)), 
    sprite("r1_door", false, cond.flag("door.open")),
    { ...sprite("r1_door"), id: "r1-door-closed", when: cond.not(cond.flag("door.open")), animations: { ...sprite("r1_door").animations, idle: { frames: frames(source.r1_door!.close!).slice(-1) } } },
    // Descolgado de la cornisa (opening.chase) no se le ve hasta que el vigilante vuelve a entrar.
    { ...sprite("foster_escape"), animation: "hidden", baseZ: 1000, when: cond.all(cond.flag("opening.staged"), cond.not(cond.flag("opening.chase"))), animations: { hidden: { frames: [] }, ...sprite("foster_escape").animations } },
  ],
  s2: [sprite("top_lift"), sprite("top_lift_2"), sprite("dead_loader"), sprite("light_one"), sprite("panel"), sprite("robot_shell", false, cond.not(cond.flag("joey.back")))],
};
