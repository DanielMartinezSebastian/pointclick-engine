// Personajes del juego para el motor, desde actors.json (lienzos comunes con los pies abajo en el centro):
// Foster con andar, reposo por dirección, hablar y sus acciones; Trevor y Billy Ancla con su reposo animado (los
// bucles de sus baseSub), hablar y acciones. Un ciclo del juego dura 80 ms (12,5 fotogramas por segundo).
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import actors from "../../../demo-content/bass-ref/actors.json";

const ROOT = "/assets/demos/bass-ref";
const FPS = actors.fps;
type Clips = Record<string, string[]>;
const urls = (list: string[]) => list.map((f) => `${ROOT}/${f}`);
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: urls(frames), fps: FPS, loop });
const hold = (frame: string, cycles: number) => Array.from({ length: cycles }, () => frame);

// Foster: andar (fichero 12): 0-9 de espaldas, 10-19 de frente, 20-29 izquierda, 30-39 derecha; de pie 40/42/44/46.
const f = actors.actors.foster.clips as Clips;
const walk = f.walk!;
const pose = (i: number): CharacterClip => ({ frames: urls([walk[i]!]), fps: 1, loop: true });
export const FOSTER: CharacterDefinition = {
  id: "foster",
  clips: { idle: pose(40), north: clip(walk.slice(0, 10)), south: clip(walk.slice(10, 20)), west: clip(walk.slice(20, 30)), east: clip(walk.slice(30, 40)) },
  stand: { south: pose(40), west: pose(42), north: pose(44), east: pose(46) },
  speaking: clip(f.talk_down!),
  // stdSpeak con fnSpeakMeDir: el clip de hablar según hacia dónde mira (big_f_up/down/left/right).
  speakingByDirection: { south: clip(f.talk_down!), north: clip(f.talk_up!), west: clip(f.talk_left!), east: clip(f.talk_right!) },
  actions: {
    shrug: clip(f.shrug!, false),
    get_ticket: clip(f.get_ticket!, false),
    push_globe: clip(f.push_globe!, false),
    get_anchor: clip(f.get_anchor!, false),
    give_mag: clip(f.give_mag!, false),
  },
};

// Trevor (baseSub 0x3196): quieto, se recuesta y se rasca, y a ratos saca la revista, la lee, pasa página y la guarda.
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

// Billy Ancla (baseSub 0x31a3): anchor_seq con una pausa al azar; habla con anchor_talk_anim y sale con anchor_leave_seq.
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

// Joey, el robot soldador: anda (ljoey_*), se para mirando a su dirección (ljoey_st_*) y habla (joey_talk_*).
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
/** Color del texto de cada uno (su spColor en la paleta de su sala). */
/** Los bloques generados añaden los suyos. */
export const SPEECH_COLORS: Record<string, string> = { player: "#c7b6b6", trevor: "#a29ecb", billy: "#ba92c3", joey: "#a29ecb", guard: "#79619e", watchman: "#79619e", pursuer: "#79619e", jobsworth: "#75aa6d", reich: "#79619e", wreck_guard: "#5d4979", skorl: "#9a9a9a", gordon: "#ba7d51", gordon_walker: "#ba7d51", dad: "#ba7d51", son: "#cb9a75" };
