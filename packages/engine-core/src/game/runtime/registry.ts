import type { GameScene } from "../types";
import { scopedMap } from "./gameScope";
import { npcToHotspot } from "../narrative/npcs";
import { groundWithModels } from "../logic/models";
import type { DialogueDefinition } from "../narrative/dialogueTypes";
import type {
  GameSceneConfig,
  GameItemConfig,
  GameRuleConfig,
} from "./types";

// The registries of the current game: each scope has its own.
export const sceneRegistry = scopedMap<string, GameSceneConfig>();
export const itemRegistry = scopedMap<string, GameItemConfig>();
export const ruleRegistry = scopedMap<string, GameRuleConfig>();
export const dialogueRegistry = scopedMap<string, DialogueDefinition>();

/** Registers a scene. The same id replaces the previous one. */
export function registerScene(config: GameSceneConfig): void {
  sceneRegistry.set(config.id, config);
}

/** Registers an item. The same id replaces the previous one. */
export function registerItem(config: GameItemConfig): void {
  itemRegistry.set(config.id, config);
}

/** Registers a dialogue rule. The same key replaces the previous one. */
export function registerRule(config: GameRuleConfig): void {
  ruleRegistry.set(config.key, config);
}

/** Registers a dialogue tree. The same id replaces the previous one. */
export function registerDialogue(def: DialogueDefinition): void {
  dialogueRegistry.set(def.id, def);
}

/**
 * Turns the public config into a full `GameScene`. The only place where that happens: it keeps `transitions`, `music`, `overlays`, `lighting`,
 * `camera`, `depthScale`, `models`, `planes`, `atmosphere` and `weather`.
 */
export function toRuntimeScene(config: GameSceneConfig): GameScene {
  // An NPC is a hotspot with a sprite: it joins `hotspots` so that `hotspot:interact` can see it. Without NPCs, `hotspots` is the very list of the
  // config. With `listOrder` the order decides the click: characters come before the objects they cover.
  const npcs = config.npcs?.map(npcToHotspot) ?? [];
  const objects = config.hotspots ?? [];
  const hotspots = npcs.length
    ? config.hotspotPick === "listOrder" ? [...npcs, ...objects] : [...objects, ...npcs]
    : config.hotspots;
  return {
    id: config.id,
    label: config.label,
    background: config.background,
    playerSpawn: config.playerSpawn,
    ground: groundWithModels(config),
    walls: config.walls,
    interactions: config.interactions ?? [],
    transitions: config.transitions,
    music: config.music,
    hotspots,
    npcs: config.npcs,
    initialItems: config.initialItems,
    onEnter: config.onEnter,
    overlays: config.overlays,
    lighting: config.lighting,
    camera: config.camera,
    depthScale: config.depthScale,
    models: config.models,
    planes: config.planes,
    sprites: config.sprites,
    pixelArt: config.pixelArt,
    curtainGroup: config.curtainGroup,
    hotspotPick: config.hotspotPick,
    atmosphere: config.atmosphere,
    weather: config.weather,
  };
}
