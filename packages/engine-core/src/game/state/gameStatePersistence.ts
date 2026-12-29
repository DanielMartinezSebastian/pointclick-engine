import type { InventorySlotsState, PlacedSceneItem } from "../types";

/** Minimal key/value storage port (localStorage-like, without depending on it). */
export interface KeyValueStoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/** Key the demo uses for the slots. */
export const INVENTORY_SLOTS_STORAGE_KEY = "inventory-slots";
/** Key the demo uses (zustand persist) for the placed items. */
export const PLACED_ITEMS_STORAGE_KEY = "placed-items-state";

function parseJson(raw: string | null): unknown {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/**
 * Reads slots. Format: a plain JSON array, for example `[{"id":"gameboy","name":"Gameboy","spriteUrl":"/a.png","quantity":1},null,null]`. Returns
 * null if it is missing, invalid JSON or not an array. Never throws.
 */
export function loadInventorySlotsState(
  storage: KeyValueStoragePort,
  key: string = INVENTORY_SLOTS_STORAGE_KEY,
): InventorySlotsState | null {
  try {
    const parsed = parseJson(storage.getItem(key));
    return Array.isArray(parsed) ? (parsed as InventorySlotsState) : null;
  } catch {
    return null;
  }
}

/** Stores slots as a plain JSON array (the format `loadInventorySlotsState` reads). */
export function saveInventorySlotsState(
  storage: KeyValueStoragePort,
  slots: InventorySlotsState,
  key: string = INVENTORY_SLOTS_STORAGE_KEY,
): void {
  storage.setItem(key, JSON.stringify(slots));
}

export type PersistedPlacedItems = {
  items: PlacedSceneItem[];
  seededSceneIds: string[];
};

/**
 * Reads placed items. Format: the wrapper of zustand's `persist`, `{"state":{"items":[...],"initialItemsCreated":true},"version":0}` (it also takes
 * `"seededSceneIds":["scene"]` inside `state`, which is what `save` writes).
 *
 * About the old flag `initialItemsCreated: true`: it did not know which scene it was for, so the caller says it in `legacySeededSceneId` (the demo:
 * the scene that had them, "personalRoom"). With the flag true and no `legacySeededSceneId`, no scene is marked (on the safe side: they could be
 * added again). If `seededSceneIds` is there as an array, it comes first and the flag is ignored.
 *
 * Returns null if it is missing, invalid JSON, or without `state.items` as an array. Never throws.
 */
export function loadPlacedItemsState(
  storage: KeyValueStoragePort,
  options: { key?: string; legacySeededSceneId?: string } = {},
): PersistedPlacedItems | null {
  try {
    const parsed = parseJson(storage.getItem(options.key ?? PLACED_ITEMS_STORAGE_KEY));
    if (!parsed || typeof parsed !== "object") return null;
    const state = (parsed as { state?: unknown }).state;
    if (!state || typeof state !== "object") return null;
    const { items, seededSceneIds, initialItemsCreated } = state as Record<string, unknown>;
    if (!Array.isArray(items)) return null;

    let seeded: string[] = [];
    if (Array.isArray(seededSceneIds)) {
      seeded = seededSceneIds.filter((s): s is string => typeof s === "string");
    } else if (initialItemsCreated === true && options.legacySeededSceneId) {
      seeded = [options.legacySeededSceneId];
    }
    return { items: items as PlacedSceneItem[], seededSceneIds: seeded };
  } catch {
    return null;
  }
}

/**
 * Stores placed items in the wrapper of zustand persist, version 0: `{"state":{"items":[...],"seededSceneIds":["scene"]},"version":0}`. It does not
 * write `initialItemsCreated`.
 */
export function savePlacedItemsState(
  storage: KeyValueStoragePort,
  data: PersistedPlacedItems,
  key: string = PLACED_ITEMS_STORAGE_KEY,
): void {
  storage.setItem(
    key,
    JSON.stringify({
      state: { items: data.items, seededSceneIds: data.seededSceneIds },
      version: 0,
    }),
  );
}
