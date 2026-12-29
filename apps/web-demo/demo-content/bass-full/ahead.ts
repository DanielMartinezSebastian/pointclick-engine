import type { SceneAhead } from "@pointclick-engine/engine-renderer-r3f";
import { SKIES } from "./sky";
import { musicUrl, sceneId } from "./sky/load";
import { BASS_FULL_CONTENT } from "./index";

type Node = Record<string, unknown>;
const merge = <T,>(pick: (block: (typeof SKIES)[number]["block"]) => Record<string, T>) => new Map(SKIES.flatMap(({ block }) => Object.entries(pick(block))));
const subs = merge((block) => block.subs), sfx = merge((block) => block.sfx);
const dialogues = new Map(BASS_FULL_CONTENT.dialogues!.map((dialogue) => [dialogue.id, dialogue]));
const logic = new Map(SKIES.flatMap(({ block }) => Object.entries(block.scenes).map(([key, scene]) => [sceneId(key), scene.logic] as const)));
/** Tracks loaded ahead in each room: they take a megabyte each, and the first one found is almost always the one that plays. */
const MAX_MUSIC = 2;

/**
 * What may be needed soon from a room. The engine only sees what is written in it, and in BASS much of it is launched by separate routines that name
 * one another: that chain is followed here, the closest first. The routines come unconverted, with the rooms by their screen number.
 */
export function bassAhead(id: string): Required<SceneAhead> & { /** Phrases that may be said, the closest first. */ lines: number[] } {
  const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === id);
  const lines = new Set<number>(), scenes = new Set<string>(), sounds = new Set<string>(), music = new Set<string>(), seen = new Set<unknown>();
  const queue: unknown[] = [scene?.onEnter, ...(logic.get(id) ?? []).map(({ routine }) => subs.get(routine ?? "")), scene?.hotspots, scene?.npcs, scene?.transitions];
  const walk = (value: unknown): void => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const node = value as Node, args = node.args as Node | undefined;
    if (typeof node.changeScene === "number") scenes.add(sceneId(node.changeScene));
    else if (typeof node.changeScene === "string") scenes.add(node.changeScene);
    if (typeof node.say === "string" && node.say.startsWith("t.")) lines.add(Number(node.say.slice(2)));
    if (typeof node.playSfx === "string") sounds.add(node.playSfx);
    if (node.setFlag === "music" && typeof node.value === "string" && node.value !== "off") music.add(musicUrl(node.value));
    const sound = node.call === "sky.fx" ? sfx.get(String(args?.sample)) : undefined;
    if (sound) sounds.add(`/assets/demos/bass-full/${sound.file}`);
    if (typeof args?.script === "string") queue.push(subs.get(args.script));
    if (typeof node.startDialogue === "string") queue.push(dialogues.get(node.startDialogue));
    for (const child of Array.isArray(value) ? value : Object.values(node)) walk(child);
  };
  for (let i = 0; i < queue.length; i++) walk(queue[i]);
  scenes.delete(id);
  // The rooms of the opening do not change music by script: their tracks are written in them.
  if (!logic.has(id)) for (const track of [scene?.music, ...(scene?.music?.variants ?? [])]) if (track?.trackUrl) music.add(track.trackUrl);
  return { scenes: [...scenes], audio: [...sounds, ...[...music].slice(0, MAX_MUSIC)], lines: [...lines] };
}
