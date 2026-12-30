// What people look like: a few pictures for each thing they do. Their frames measure 256x384, with the feet always in the same place.
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { ART, RATIOS } from "./content";

const clip = (names: string[], fps: number, more: Partial<CharacterClip> = {}): CharacterClip => ({ frames: names.map((name) => `${ART}${name}.webp`), fps, ...more });
/** `player/walk-east-01`, `-02`… */
const frames = (name: string, count: number) => Array.from({ length: count }, (_, i) => `${name}-${String(i + 1).padStart(2, "0")}`);
/** West is east in a mirror. */
const ways = (of: (way: string) => [names: string[], fps: number]) => {
  const one = (way: string, mirror = false) => clip(...of(way), { mirror });
  return { north: one("north"), south: one("south"), east: one("east"), west: one("east", true) };
};

const stand = ways((way) => [[`player/idle-${way}`], 1]), talk = ways((way) => [frames(`player/talk-${way}`, 2), 6]);
export const NARA: CharacterDefinition = {
  id: "nara", clips: { idle: stand.south, ...ways((way) => [frames(`player/walk-${way}`, way === "east" ? 5 : 6), 8]) }, stand, speaking: talk.south, speakingByDirection: talk,
  actions: { take: clip(frames("player/take-south", 4), 8, { loop: false }) },
};

/** Those who stay in their room: they blink now and then, and move their mouth when they talk. */
function neighbour(id: keyof typeof RATIOS): CharacterDefinition {
  const still = clip([`npcs/${id}/idle-01`], 1), blink = clip([`npcs/${id}/idle-02`, `npcs/${id}/idle-01`], 6);
  return {
    id, size: [1.4 * RATIOS[id], 2.94 * RATIOS[id]], clips: { idle: still, north: still, south: still, east: still, west: still },
    speaking: clip(frames(`npcs/${id}/talk`, 3), 6), idleVariants: [{ clip: blink, weight: 1 }], idlePause: [3000, 6500],
  };
}
export const NEIGHBOURS = { miro: neighbour("miro"), sila: neighbour("sila") };
