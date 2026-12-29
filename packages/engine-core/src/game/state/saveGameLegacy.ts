import { sceneRegistry } from "../runtime/registry";
import type { GameVec3 } from "../types";
import {
  INVENTORY_SLOTS_STORAGE_KEY,
  PLACED_ITEMS_STORAGE_KEY,
  loadInventorySlotsState,
  loadPlacedItemsState,
  type KeyValueStoragePort,
} from "./gameStatePersistence";
import { DEFAULT_INVENTORY_SLOT_COUNT, createEmptySlots } from "./inventoryStore";
import { SAVE_FORMAT_VERSION, type GameSnapshot } from "./saveGame";

/** Old key of the current scene: PLAIN TEXT (not JSON). */
export const LEGACY_SCENE_ID_STORAGE_KEY = "current-scene-id";

function readExtra(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/**
 * Builds a snapshot from the keys of 0.5.0 (`inventory-slots`, `current-scene-id`, `placed-items-state`). It does NOT delete the old keys or write
 * the new one: that is up to the caller. Returns null if NONE of the three exists. Whatever is missing or unreadable gets neutral values (scene
 * `defaultSceneId`, an empty inventory of the default size, no placed items). `flags` and `visitedSceneIds` stay empty. `playerPosition` comes from
 * the `playerSpawn` of the scene if it is registered; if not, it is left out (and `applySnapshot` uses the default spawn).
 * `extraKeys`: old keys of the host whose content (parsed JSON, or text if it is not JSON) is copied to `snapshot.extra[key]` (missing ones are
 * ignored; they do not count when deciding whether there is an old game).
 */
export function migrateLegacySave(
  storage: KeyValueStoragePort,
  opts: { legacySeededSceneId?: string; defaultSceneId: string; extraKeys?: string[] },
): GameSnapshot | null {
  const rawScene = storage.getItem(LEGACY_SCENE_ID_STORAGE_KEY);
  const rawInventory = storage.getItem(INVENTORY_SLOTS_STORAGE_KEY);
  const rawPlaced = storage.getItem(PLACED_ITEMS_STORAGE_KEY);
  if (rawScene === null && rawInventory === null && rawPlaced === null) return null;

  const sceneId = rawScene?.trim() ? rawScene.trim() : opts.defaultSceneId;
  const inventory =
    loadInventorySlotsState(storage) ?? createEmptySlots(DEFAULT_INVENTORY_SLOT_COUNT);
  const placed = loadPlacedItemsState(storage, { legacySeededSceneId: opts.legacySeededSceneId });

  const snapshot: GameSnapshot = {
    version: SAVE_FORMAT_VERSION,
    sceneId,
    inventory,
    placedItems: placed?.items ?? [],
    seededSceneIds: placed?.seededSceneIds ?? [],
    flags: {},
    visitedSceneIds: [],
  };
  const spawn = sceneRegistry.get(sceneId)?.playerSpawn;
  if (spawn) snapshot.playerPosition = [...spawn] as GameVec3;

  const extra: Record<string, unknown> = {};
  for (const key of opts.extraKeys ?? []) {
    const raw = storage.getItem(key);
    if (raw !== null) extra[key] = readExtra(raw);
  }
  if (Object.keys(extra).length > 0) snapshot.extra = extra;
  return snapshot;
}
