// Sprites y personajes de la pasarela (industry.json): escaleras, ascensor, cable y vigilante del helicóptero.
import { cond, type Condition, type SceneSprite } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { MINI_FOSTER, OPENING_FOSTER } from "../bass-opening/visuals";
import { JOEY_CLIMB, S6, S7, S8, STAIRS } from "./ids";
import { kit } from "./room";
import assets from "./industry.json";

const ROOT = "/assets/demos/bass-full";
const clip = (frames: string[], loop = true): CharacterClip => ({ frames: frames.map((f) => `${ROOT}/${f}`), fps: assets.fps, loop });
const guard = clip(assets.actors.wreck_guard.clips.stand);
/** El vigilante es un único dibujo: ni anda ni mueve la boca (WRECK_LOGIC solo espera). */
export const WALKWAY_CHARACTERS: Record<string, CharacterDefinition> = {
  wreck_guard: { id: "wreck-guard", clips: { idle: guard, north: guard, south: guard, west: guard, east: guard }, speaking: guard },
};
const foster = assets.actors.walkway_foster.clips;
export const WALKWAY_PLAYER_CHARACTERS: Record<string, CharacterDefinition> = {
  [S6]: OPENING_FOSTER,
  [S7]: { ...OPENING_FOSTER, id: "walkway-foster", actions: { ...OPENING_FOSTER.actions, card_slot: clip(foster.card_slot, false), use_linc: clip(foster.use_linc, false) } },
  [S8]: MINI_FOSTER,
};

type Frames = { image: string; rect: number[] }[];
const source = assets.sprites as Record<string, Record<string, Frames>>;
const sprite = (id: string, name: string, clipName: string, feet: number, when?: Condition): SceneSprite => ({
  id: `${id}-${clipName}`, animation: "play", ...(when ? { when } : {}), baseZ: kit.floorZ(feet * 6),
  animations: { play: { fps: assets.fps, loop: false, frames: source[name]![clipName]!.map(({ image, rect: [x, y, w, h] }) => ({
    image: `${ROOT}/${image}`, rect: [x! / 320, y! / 192, w! / 320, h! / 192] as [number, number, number, number] })) } },
});
export const stairFrames = (name: "stairs_foster" | "stairs_joey", clipName: string) => source[name]![clipName]!.length;
const steps = (name: "stairs_foster" | "stairs_joey", flag: string, clips: string[], feet: number) =>
  clips.map((clipName) => sprite(name, name, clipName, feet, cond.flag(flag, { equals: clipName })));
export const STAIRS_SPRITES: SceneSprite[] = [
  ...steps("stairs_foster", STAIRS, ["up1", "up2", "down1", "down2"], 112), ...steps("stairs_joey", JOEY_CLIMB, ["fly1", "fly2", "fly3"], 128),
];
export const WALKWAY_SPRITES: SceneSprite[] = [sprite("lift_s7", "lift_s7", "idle", assets.layers.lift_s7.baseY), sprite("cable_7", "cable_7", "idle", 120)];
