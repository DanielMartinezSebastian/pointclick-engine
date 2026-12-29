import { cond, sceneAuthoring, type Condition, type SceneSprite } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { OPENING_FOSTER } from "../bass-opening/visuals";
import assets from "./actors.json";
import { ALARM_ACTIVE, CUPBOARD_OPEN, LATHE_ON, LASER_ON, S4 } from "./ids";

const ROOT = "/assets/demos/bass-full";
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: frames.map((f) => `${ROOT}/${f}`), fps: assets.fps, loop });
const j = assets.actors.jobsworth.clips;
export const WORKSHOP_JOBSWORTH: CharacterDefinition = {
  id: "workshop-jobsworth",
  clips: { idle: clip(j.st_down), north: clip(j.up), south: clip(j.down), west: clip(j.left), east: clip(j.right) },
  stand: { north: clip(j.st_up), south: clip(j.st_down), west: clip(j.st_left), east: clip(j.st_right) },
  speaking: clip(j.talk_down),
  speakingByDirection: { north: clip(j.talk_up), south: clip(j.talk_down), west: clip(j.talk_left), east: clip(j.talk_right) },
  actions: Object.fromEntries(Object.entries(j).filter(([name]) => name.startsWith("jobs_")).map(([name, frames]) => [name, clip(frames, false)])),
};
export const WORKSHOP_PLAYER_CHARACTERS = { [S4]: {
  ...OPENING_FOSTER, id: "workshop-foster",
  actions: { ...OPENING_FOSTER.actions, ...Object.fromEntries(Object.entries(assets.actors.workshop_foster.clips)
    .filter(([name]) => name !== "anchor").map(([name, frames]) => [name, clip(frames, false)])) },
} };

const { floorZ } = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] } });
type Frames = { image: string; rect: number[] }[];
const source = assets.sprites as Record<string, Record<string, Frames>>;
const layers = assets.layers as Record<string, { foreground: boolean; baseY?: number }>;
const sprite = (id: string, animation = "idle", loop = false, when?: Condition): SceneSprite => ({
  id, animation, ...(when ? { when } : {}),
  ...(layers[id]?.foreground ? { baseZ: 1000 } : layers[id]?.baseY !== undefined ? { baseZ: floorZ(layers[id]!.baseY! * 6) } : {}),
  animations: Object.fromEntries(Object.entries(source[id]!).map(([name, frames]) => [name, {
    frames: frames.map(({ image, rect: [x, y, w, h] }) => ({ image: `${ROOT}/${image}`, rect: [x! / 320, y! / 192, w! / 320, h! / 192] })),
    fps: assets.fps, loop: loop && name === animation,
  }])),
});
// Declarative states: they keep the last one on leaving/coming back or restoring a snapshot.
const stateSprite = (id: string, pose: string, when: Condition, loop = false): SceneSprite => ({
  ...sprite(id, "idle", loop, when), id: `${id}-${pose}`,
  animations: { ...sprite(id).animations, idle: { ...sprite(id, pose, loop).animations[pose]!, ...(loop ? { loop: true } : { frames: sprite(id, pose).animations[pose]!.frames.slice(-1) }) } },
});
export const WORKSHOP_SPRITES: SceneSprite[] = [
  sprite("tv_screens_s4", "idle", true), sprite("monitors_s4", "idle", true),
  stateSprite("knob_s4", "idle", cond.not(cond.flag(LATHE_ON))), stateSprite("knob_s4", "down", cond.flag(LATHE_ON)),
  stateSprite("chuck_s4", "idle", cond.not(cond.flag(LATHE_ON))), stateSprite("chuck_s4", "on", cond.flag(LATHE_ON), true),
  // sc4_logic: the sandwich and the spanner are always drawn, and the cupboard's door covers them on closing.
  sprite("sarnie_s4", "idle", false, cond.not(cond.flag("sandwich.taken"))),
  sprite("spanner_s4", "idle", false, cond.not(cond.flag("spanner.taken"))),
  stateSprite("cupboard_s4", "idle", cond.not(cond.flag(CUPBOARD_OPEN))), stateSprite("cupboard_s4", "open", cond.flag(CUPBOARD_OPEN)),
  sprite("lazer_s4", "on", true, cond.flag(LASER_ON)),
  // lazer_start_seq and lazer_stop_seq (LAZER_S4_LOGIC 4234): transitions that hide again at the end.
  { ...sprite("lazer_s4"), id: "lazer_s4-fx", animations: Object.fromEntries(Object.entries(sprite("lazer_s4").animations)
    .filter(([name]) => name !== "on").map(([name, animation]) => [name, name === "idle" ? animation : { ...animation, next: "idle" }])) },
];
export const ALARM_SPRITES = [sprite("alarm_flash", "idle", true, cond.flag(ALARM_ACTIVE)), sprite("alarm_light", "idle", false, cond.flag(ALARM_ACTIVE))];
