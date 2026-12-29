// The robot: RobotExpressive (CC0, Tomás Laulhé and Don McCurdy) drawn by the lab `/lab/pixel-character`. Each frame brings which way its pixels face, so that the lamps of the
// game go around it. `scripts/last-light-art.mjs` makes the files.
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";

export const ROOT = "/assets/demos/last-light";
const FRAMES = 8, /** Rows of the picture under his feet when he is lying down, from the script. */ LYING_FOOT = 12;
/** What a light behind him draws on his edge: a pixel, on the side it comes from. */
const RIM = { strength: 0.6, width: 4 };
function clip(name: string, way: string, fps: number, { from = 0, count = FRAMES, back = false, loop = false, foot = 0 } = {}): CharacterClip {
  const files = Array.from({ length: count }, (_, i) => `${ROOT}/robot/${name}-${way}-${from + (back ? count - 1 - i : i)}`);
  return { frames: files.map((file) => `${file}.png`), normalFrames: files.map((file) => `${file}_normal.png`), normalStrength: 1, rimLight: RIM, fps, loop, ...(foot ? { foot } : {}) };
}
const WAYS = ["north", "south", "west", "east"] as const;
const four = (make: (way: (typeof WAYS)[number]) => CharacterClip) => Object.fromEntries(WAYS.map((way) => [way, make(way)])) as Record<(typeof WAYS)[number], CharacterClip>;

const rest = four((way) => clip("idle", way, 3, { loop: true })), walking = four((way) => clip("walking", way, 10, { loop: true }));
const actions: CharacterDefinition["actions"] = {
  "stand-up": clip("standing", "south", 10), "sit-down": clip("sitting", "south", 10), wave: clip("wave", "south", 7), "wave-east": clip("wave", "east", 7), yes: clip("yes", "south", 8), no: clip("no", "south", 8),
  "thumbs-up": clip("thumbsup", "south", 7), hop: clip("jump", "south", 11), dance: clip("dance", "south", 9, { count: 16 }), "punch-north": clip("punch", "north", 12), "punch-west": clip("punch", "west", 12),
  "climb-out": clip("climbout", "east", 10, { count: 16, foot: 15 }), "climb-up": clip("climbup", "east", 11, { count: 16 }),
  "jump-east": clip("leap", "east", 15, { count: 11 }), "jump-west": clip("leap", "west", 15, { count: 11 }),
  "climb-down": clip("climbdown", "west", 10, { count: 16, foot: 15 }), "wake-up": clip("lying", "south", 10, { count: 17, foot: LYING_FOOT }),
};
export const ROBOT: CharacterDefinition = { id: "robot", clips: { idle: rest.south, ...walking }, stand: rest, actions, idleLoop: true };
/** The same robot in another mood: `robot.pose` says which one is seen. */
const seat = clip("sitting", "south", 1, { from: FRAMES - 1, count: 1, loop: true });
const SITTING: CharacterDefinition = { ...ROBOT, id: "robot-sitting", clips: { idle: seat, north: seat, south: seat, west: seat, east: seat }, stand: four(() => seat) };
const RUNNING: CharacterDefinition = { ...ROBOT, id: "robot-running", clips: { ...ROBOT.clips, west: clip("running", "west", 14, { loop: true }), east: clip("running", "east", 14, { loop: true }) } };
/** Down in the hatch, before he comes up. */
const under = clip("climbout", "east", 1, { count: 1, loop: true, foot: 15 }), BELOW: CharacterDefinition = { ...ROBOT, id: "robot-below", clips: { idle: under, north: under, south: under, west: under, east: under }, stand: four(() => under) };
/** On the ground, with his head on its own; and the same, when something shakes him. */
const lying = (id: string, one: CharacterClip): CharacterDefinition => ({ ...ROBOT, id, clips: { idle: one, north: one, south: one, west: one, east: one }, stand: four(() => one) });
const ASLEEP = lying("robot-asleep", clip("lying", "south", 1, { count: 1, loop: true, foot: LYING_FOOT })), SHAKING = lying("robot-shaking", clip("shaking", "south", 11, { count: 6, loop: true, foot: LYING_FOOT }));
export const POSES: Record<string, CharacterDefinition> = { sitting: SITTING, running: RUNNING, below: BELOW, asleep: ASLEEP, shaking: SHAKING };
export const poseOf = (pose: unknown) => POSES[String(pose)] ?? ROBOT;

/** Every picture of him, in all his moods. */
export function robotImages(): string[] {
  const all = new Set<string>();
  for (const { clips, stand, actions: own } of [ROBOT, ...Object.values(POSES)]) for (const one of [...Object.values(clips), ...Object.values(stand ?? {}), ...Object.values(own ?? {})]) for (const file of [...one.frames, ...(one.normalFrames ?? [])]) all.add(file);
  return [...all];
}
