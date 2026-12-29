/**
 * gamePersistence: the single way in and out of the demo's saved progress.
 *
 * The whole game lives in ONE snapshot (`GameSnapshot`, key `pointclick-save`) written by the core's command `game:save`. What belongs to the demo,
 * the doors, goes in `snapshot.extra`:
 *
 * extra = { doors: { "<doorId>": true | false, ... } }
 *
 * Saved games in the 0.5.0 format (four loose keys: `inventory-slots`, `current-scene-id`, `placed-items-state`, `door-states`) are migrated on
 * starting with `migrateLegacySave`, and the old keys are deleted.
 *
 * Everything goes through `localStorageAdapter` (a safe fallback in SSR).
 */

import {
  clearSave,
  getGameRuntime,
  loadGame,
  resetGameState,
  saveGame,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type GameSnapshot,
  type InventorySlotsState,
} from "@pointclick-engine/engine-core";
import { migrateLegacySave, SAVE_STORAGE_KEY } from "@pointclick-engine/engine-core/advanced";

import { DEFAULT_SCENE_ID } from "../../demo-content/scenes/scenes";
import { useDoorStore } from "../store/doorStore";
import { localStorageAdapter } from "./platform-web";

// ============================================================================
// Old keys (0.5.0 format): only read to be migrated, and deleted
// ============================================================================

export const LEGACY_GAME_STORAGE_KEYS = {
  inventorySlots: "inventory-slots",
  currentSceneId: "current-scene-id",
  doorStates: "door-states",
  placedItems: "placed-items-state",
} as const;

const LEGACY_KEYS: string[] = Object.values(LEGACY_GAME_STORAGE_KEYS);

/** Scene whose items the old flag `initialItemsCreated` of saved games was about. */
export const LEGACY_SEEDED_SCENE_ID = "personalRoom";

/** Inventory of a new game: gameboy and golden key (to try the door of the dungeon). */
export function createInitialInventorySlots(): InventorySlotsState {
  return Array.from({ length: 9 }, (_, index) => {
    if (index === 0) {
      return {
        id: "gameboy",
        name: "Gameboy",
        spriteUrl: "/assets/gameboy/gameboy.png",
        quantity: 1,
      };
    }
    if (index === 1) {
      return {
        id: "gold-key",
        name: "Llave dorada",
        spriteUrl: "/assets/key/gold-key.png",
        quantity: 1,
      };
    }
    return null;
  });
}

// ============================================================================
// Doors: their state lives in `extra`, not in a key of its own
// ============================================================================

const DOORS_EXTRA_KEY = "doors";

type DoorStates = Record<string, boolean>;

function isDoorStates(value: unknown): value is DoorStates {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((v) => typeof v === "boolean")
  );
}

function readDoors(snapshot: GameSnapshot | null): DoorStates {
  const doors = snapshot?.extra?.[DOORS_EXTRA_KEY];
  return isDoorStates(doors) ? { ...doors } : {};
}

// ============================================================================
// Reading: the new snapshot, or migrating the old keys
// ============================================================================

function removeLegacyKeys(): void {
  for (const key of LEGACY_KEYS) localStorageAdapter.removeItem(key);
}

/** Migrates the 0.5.0 keys to the new snapshot, writes it and deletes the old ones. */
function migrateLegacy(): GameSnapshot | null {
  const hadInventory = localStorageAdapter.getItem(LEGACY_GAME_STORAGE_KEYS.inventorySlots) !== null;
  const snapshot = migrateLegacySave(localStorageAdapter, {
    legacySeededSceneId: LEGACY_SEEDED_SCENE_ID,
    defaultSceneId: DEFAULT_SCENE_ID,
    extraKeys: [LEGACY_GAME_STORAGE_KEYS.doorStates],
  });
  if (!snapshot) return null;

  // Without a saved inventory, the old game started with the initial one.
  if (!hadInventory) snapshot.inventory = createInitialInventorySlots();

  // `door-states` era un envoltorio zustand `{ state: { doorOpenStates }, version }`.
  const legacyDoors = snapshot.extra?.[LEGACY_GAME_STORAGE_KEYS.doorStates] as
    | { state?: { doorOpenStates?: unknown } }
    | undefined;
  delete snapshot.extra?.[LEGACY_GAME_STORAGE_KEYS.doorStates];
  const doors = legacyDoors?.state?.doorOpenStates;
  snapshot.extra = isDoorStates(doors) ? { [DOORS_EXTRA_KEY]: doors } : {};

  localStorageAdapter.setItem(SAVE_STORAGE_KEY, JSON.stringify(snapshot));
  removeLegacyKeys();
  return snapshot;
}

function readSavedGame(): GameSnapshot | null {
  return loadGame(localStorageAdapter) ?? migrateLegacy();
}

// ============================================================================
// Loading the stores
// ============================================================================

let hydrated = false;
let loadedSnapshot: GameSnapshot | null = null;

/**
 * Puts the saved game into the stores (inventory, placed items, flags, doors). Idempotent. It runs on importing this module on the client (before the
 * first render that reads the stores) and saves NOTHING: saving only starts in `startGamePersistence`.
 *
 * The scene is NOT applied here: `useSceneRuntime` sets it with `loadCurrentSceneId` (with the demo's complete scene and the `scene:changed` notice
 * for the audio). The player's position is not restored either: on loading they appear at the spawn of the scene.
 */
export function hydrateGameState(): void {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  loadedSnapshot = readSavedGame();
  const snapshot = loadedSnapshot;

  useInventoryStateStore.getState().setSlots(snapshot?.inventory ?? createInitialInventorySlots());
  if (snapshot) {
    const placed = usePlacedItemsStateStore.getState();
    placed.setItems(snapshot.placedItems);
    placed.setSeededSceneIds(snapshot.seededSceneIds);
    useWorldStateStore.getState().setAll({
      flags: snapshot.flags,
      visitedSceneIds: snapshot.visitedSceneIds,
    });
  }
  useDoorStore.setState({ doorOpenStates: readDoors(snapshot) });
}

hydrateGameState();

// ============================================================================
// Automatic saving
// ============================================================================

let persistenceUsers = 0;
let unsubscribers: Array<() => void> = [];
let suspended = false;
let saveScheduled = false;

function saveNow(): void {
  if (suspended) return;
  // Without a scene there is no game to save yet.
  if (!useSceneStore.getState().sceneId) return;
  const extra = { [DOORS_EXTRA_KEY]: { ...useDoorStore.getState().doorOpenStates } };
  const runtime = getGameRuntime();
  if (runtime) runtime.executeCommand({ type: "game:save", extra });
  else saveGame(localStorageAdapter, { extra });
}

/** Puts the changes of the same instant into a single save. */
function scheduleSave(): void {
  if (saveScheduled || suspended) return;
  saveScheduled = true;
  queueMicrotask(() => {
    saveScheduled = false;
    saveNow();
  });
}

function stopSubscriptions(): void {
  unsubscribers.forEach((off) => off());
  unsubscribers = [];
}

/**
 * Switches automatic saving on (it writes the current state, already loaded, and then each change of inventory, placed items, flags/visited scenes,
 * scene or doors). It counts its users, for StrictMode. Returns how to stop.
 */
export function startGamePersistence(): () => void {
  hydrateGameState();
  if (persistenceUsers === 0 && !suspended) {
    scheduleSave();
    unsubscribers = [
      useInventoryStateStore.subscribe((state, prev) => {
        if (state.slots !== prev.slots) scheduleSave();
      }),
      usePlacedItemsStateStore.subscribe((state, prev) => {
        if (state.items !== prev.items || state.seededSceneIds !== prev.seededSceneIds) {
          scheduleSave();
        }
      }),
      useWorldStateStore.subscribe((state, prev) => {
        if (state.flags !== prev.flags || state.visitedSceneIds !== prev.visitedSceneIds) {
          scheduleSave();
        }
      }),
      useSceneStore.subscribe((state, prev) => {
        if (state.sceneId !== prev.sceneId) scheduleSave();
      }),
      useDoorStore.subscribe((state, prev) => {
        if (state.doorOpenStates !== prev.doorOpenStates) scheduleSave();
      }),
    ];
  }
  persistenceUsers += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    persistenceUsers -= 1;
    if (persistenceUsers === 0) stopSubscriptions();
  };
}

// ============================================================================
// Current scene (port of the renderer)
// ============================================================================

/** Scene of the saved game (for the renderer to set it on mounting). */
export function loadCurrentSceneId(): string | null {
  return loadedSnapshot?.sceneId ?? null;
}

/** The scene is saved with the snapshot (a subscription to `sceneStore`): nothing to do here. */
export function saveCurrentSceneId(): void {}

// ============================================================================
// Clearing the progress
// ============================================================================

/**
 * Deletes only the progress of the current game: `game:reset` (it empties the stores and deletes the snapshot with `clearSave`) and the old keys, in
 * case any were left. Automatic saving is cut first, so that emptying the stores does not write the game again.
 *
 * It keeps the language (`i18n-locale`), the audio settings (`audio-settings`) and any other key. It never uses `localStorage.clear()`.
 */
export function clearGameProgress(): void {
  suspended = true;
  stopSubscriptions();
  const runtime = getGameRuntime();
  if (runtime) runtime.executeCommand({ type: "game:reset" });
  else resetGameState();
  // Idempotent: it covers a runtime created without `storage`.
  clearSave(localStorageAdapter);
  useDoorStore.setState({ doorOpenStates: {} });
  removeLegacyKeys();
}
