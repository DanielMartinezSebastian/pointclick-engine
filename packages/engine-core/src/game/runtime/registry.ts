import type { GameScene } from "../types";
import { scopedMap } from "./gameScope";
import { npcToHotspot } from "../narrative/npcs";
import type { DialogueDefinition } from "../narrative/dialogueTypes";
import type {
  GameSceneConfig,
  GameItemConfig,
  GameRuleConfig,
} from "./types";

// Los registros del juego en curso: cada ámbito tiene los suyos.
export const sceneRegistry = scopedMap<string, GameSceneConfig>();
export const itemRegistry = scopedMap<string, GameItemConfig>();
export const ruleRegistry = scopedMap<string, GameRuleConfig>();
export const dialogueRegistry = scopedMap<string, DialogueDefinition>();

/** Registra una escena. Idempotente: la misma id sobreescribe la anterior. */
export function registerScene(config: GameSceneConfig): void {
  sceneRegistry.set(config.id, config);
}

/** Registra un ítem. Idempotente: el mismo id sobreescribe el anterior. */
export function registerItem(config: GameItemConfig): void {
  itemRegistry.set(config.id, config);
}

/** Registra una regla de diálogo. Idempotente por key. */
export function registerRule(config: GameRuleConfig): void {
  ruleRegistry.set(config.key, config);
}

/** Registra un arbol de dialogo. Idempotente: el mismo id sobreescribe el anterior. */
export function registerDialogue(def: DialogueDefinition): void {
  dialogueRegistry.set(def.id, def);
}

/**
 * Convierte la config pública en `GameScene` completa.
 * Único punto de conversión: conserva `transitions`, `music`, `overlays`, `lighting`, `camera`,
 * `depthScale`, `planes`, `atmosphere` y `weather`.
 */
export function toRuntimeScene(config: GameSceneConfig): GameScene {
  // Un NPC es un hotspot con sprite: se anade a `hotspots` para que `hotspot:interact` lo vea.
  // Sin NPCs, `hotspots` es la misma referencia de la config.
  // Con `listOrder` el orden decide el clic: los personajes van antes que los objetos que tapan.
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
    ground: config.ground,
    walls: config.walls,
    interactions: config.interactions,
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
    planes: config.planes,
    sprites: config.sprites,
    pixelArt: config.pixelArt,
    curtainGroup: config.curtainGroup,
    hotspotPick: config.hotspotPick,
    atmosphere: config.atmosphere,
    weather: config.weather,
  };
}
