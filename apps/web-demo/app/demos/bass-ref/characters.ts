// Characters of the game for the engine, from actors.json (common canvases with the feet at the bottom, in the middle): Foster with walking, rest by
// direction, talking and their actions; Trevor and Billy Anchor with their animated rest (the loops of their baseSub), talking and actions. A cycle
// of the game lasts 80 ms (12.5 frames per second).
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import actors from "../../../demo-content/bass-ref/actors.json";

const ROOT = "/assets/demos/bass-ref";
const FPS = actors.fps;
type Clips = Record<string, string[]>;
const urls = (list: string[]) => list.map((f) => `${ROOT}/${f}`);
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: urls(frames), fps: FPS, loop });
const hold = (frame: string, cycles: number) => Array.from({ length: cycles }, () => frame);

// Foster: walking (file 12): 0-9 from behind, 10-19 from the front, 20-29 left, 30-39 right; standing 40/42/44/46.
const f = actors.actors.foster.clips as Clips;
const walk = f.walk!;
const pose = (i: number): CharacterClip => ({ frames: urls([walk[i]!]), fps: 1, loop: true });
export const FOSTER: CharacterDefinition = {
  id: "foster",
  clips: { idle: pose(40), north: clip(walk.slice(0, 10)), south: clip(walk.slice(10, 20)), west: clip(walk.slice(20, 30)), east: clip(walk.slice(30, 40)) },
  stand: { south: pose(40), west: pose(42), north: pose(44), east: pose(46) },
  speaking: clip(f.talk_down!),
  // stdSpeak with fnSpeakMeDir: the talking clip by the way they look (big_f_up/down/left/right).
  speakingByDirection: { south: clip(f.talk_down!), north: clip(f.talk_up!), west: clip(f.talk_left!), east: clip(f.talk_right!) },
  actions: {
    shrug: clip(f.shrug!, false),
    get_ticket: clip(f.get_ticket!, false),
    push_globe: clip(f.push_globe!, false),
    get_anchor: clip(f.get_anchor!, false),
    give_mag: clip(f.give_mag!, false),
  },
};

// Trevor (baseSub 0x3196): still, leans back and scratches and, now and then, takes the magazine out, reads it, turns a page and puts it away.
const tv = actors.actors.trevor.clips as Clips;
const still = tv.idle![0]!;
export const TREVOR: CharacterDefinition = {
  id: "trevor",
  idlePause: [2000, 6000],
  idleVariants: [
    { weight: 3, clip: clip([...tv.relax!, ...hold(tv.relax!.at(-1)!, 25), ...tv.scratch!, ...hold(tv.relax!.at(-1)!, 15), ...tv.unrelax!], false) },
    { weight: 1, clip: clip([...tv.mag_out!, ...tv.read!, ...tv.page!, ...tv.read!, ...tv.mag_away!], false) },
  ],
  clips: {
    idle: clip([still]),
    north: clip([still]), south: clip([still]), west: clip([still]), east: clip([still]),
  },
  speaking: clip(tv.talk!),
};

// Billy Anchor (baseSub 0x31a3): anchor_seq with a random pause; talks with anchor_talk_anim and leaves with anchor_leave_seq.
const b = actors.actors.billy.clips as Clips;
export const BILLY: CharacterDefinition = {
  id: "billy",
  idlePause: [800, 4000],
  idleVariants: [{ weight: 1, clip: clip(b.idle!, false) }],
  clips: {
    idle: clip([b.idle![0]!]),
    north: clip([b.idle![0]!]), south: clip([b.idle![0]!]), west: clip([b.idle![0]!]), east: clip([b.idle![0]!]),
  },
  speaking: clip(b.talk!),
  actions: { leave: clip(b.leave!, false), back: clip(b.back!, false) },
};

// Joey, the welding robot: moves (ljoey_*), stops looking its way (ljoey_st_*) and talks (joey_talk_*).
const j = actors.actors.joey.clips as Clips;
const joeyPose = (frames: string[]): CharacterClip => ({ frames: urls(frames), fps: 1, loop: true });
export const JOEY: CharacterDefinition = {
  id: "joey",
  clips: { idle: joeyPose(j.st_down!), north: clip(j.up!), south: clip(j.down!), west: clip(j.left!), east: clip(j.right!) },
  stand: { north: joeyPose(j.st_up!), south: joeyPose(j.st_down!), west: joeyPose(j.st_left!), east: joeyPose(j.st_right!) },
  speaking: clip(j.talk_down!),
  speakingByDirection: { south: clip(j.talk_down!), north: clip(j.talk_up!), west: clip(j.talk_left!), east: clip(j.talk_right!) },
};

export const BASS_CHARACTERS: Record<string, CharacterDefinition> = { trevor: TREVOR, billy: BILLY, joey: JOEY };
/** Text colour of each one (their spColor in the palette of their room). */
/** The generated blocks add their own. */
export const SPEECH_COLORS: Record<string, string> = { player: "#c7b6b6", trevor: "#a29ecb", billy: "#ba92c3", joey: "#a29ecb", guard: "#79619e", watchman: "#79619e", pursuer: "#79619e", jobsworth: "#75aa6d", reich: "#79619e", wreck_guard: "#5d4979", skorl: "#9a9a9a", gordon: "#ba7d51", gordon_walker: "#ba7d51", dad: "#ba7d51", son: "#cb9a75" };
