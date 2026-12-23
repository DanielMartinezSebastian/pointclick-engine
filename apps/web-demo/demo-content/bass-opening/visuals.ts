import { cond, DEFAULT_SCENE_CAMERA, sceneAuthoring, type Condition, type SceneSprite, type SceneSpriteFrame } from "@pointclick-engine/engine-core";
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
export const FOSTER_HEIGHT = assets.actors.foster.size[1]!;
export const MINI_HEIGHT = assets.actors.mini.size[1]!;
export const OPENING_PLAYER_CHARACTERS = { "bass-s0-high": OPENING_FOSTER, "bass-s0-low": MINI_FOSTER, "bass-s1": OPENING_FOSTER, "bass-s2": OPENING_FOSTER };
const blank = clip(["blank.png"]);
const hidden: CharacterDefinition = { id: "opening-hidden", clips: { idle: blank, north: blank, south: blank, east: blank, west: blank } };
export const CLIMBING_PLAYER_CHARACTERS = Object.fromEntries(Object.keys(OPENING_PLAYER_CHARACTERS).map((scene) => [scene, hidden]));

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
  animations: { hidden: { frames: [] }, down: { frames: frames(source.stairs!.down!), fps: assets.fps }, up: { frames: frames(source.stairs!.up!), fps: assets.fps } },
});
const factory = (): SceneSprite[] => [
  ...Array.from({ length: 7 }, (_, i) => sprite(`fan${i + 1}`, true)),
  sprite("press", true), sprite("small_door"), sprite("load_point"),
  sprite("bar", false, cond.not(cond.flag("bar.taken"))),
  sprite("door", false, cond.not(cond.flag("door.open"))),
  { ...sprite("door"), id: "door-open", when: cond.flag("door.open"), animations: { idle: { frames: frames(source.door!.open!).slice(-1) } } },
  stairs(),
];
export const OPENING_SPRITES: Record<string, SceneSprite[]> = {
  "s0-high": factory(), "s0-low": factory(),
  s1: [...["lfan1", "lfan2", "smoke1", "smoke2", "fire1", "fire2", "car_up", "car_down"].map((id) => sprite(id, true)), sprite("r1_door")],
  s2: [sprite("top_lift"), sprite("top_lift_2"), sprite("dead_loader"), sprite("light_one"), sprite("panel"), sprite("robot_shell", false, cond.not(cond.flag("joey.back")))],
};
