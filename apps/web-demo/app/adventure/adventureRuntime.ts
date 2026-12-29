// How the game of /adventure is put together: runtime, a saved game of its own and options of the viewport.
//
// The saved game shares NOTHING with `/`: all `localStorage` goes through a port with a prefix (`adventure:`), so the snapshot lives in
// `adventure:pointclick-save` and the language in `adventure:i18n-locale`. Neither `app/lib/gamePersistence.ts` (it fills the stores with the game of
// `/` on import) nor `app/store/audio.ts` (it persists in `audio-settings`) are imported.
import {
  clearSave,
  createAudioSettingsStore,
  getGameRuntime,
  getRandomPhrase,
  loadGame,
  registerDictionaries,
  resetGameState,
  useDialogStore,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type AudioDefaultsConfig,
  type DialogUIAdapter,
  type GameRuntimeConfig,
  type GameScene,
  type GameSceneTransition,
  type GameSnapshot,
  type ItemDefinition,
} from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import type { GameViewportControllerOptions } from "@pointclick-engine/engine-renderer-r3f";

import {
  ADVENTURE_CONTENT,
  ADVENTURE_HANDLERS,
  ADVENTURE_INITIAL_SCENE_ID,
  adventureDictionaries,
  ADVENTURE_DIALOG_KEYS,
} from "../../adventure-content";
import { flashlightPlayerLight } from "../../adventure-content/flashlight";
import { localStorageAdapter, type StoragePort } from "../lib/platform-web";
import { webAudioAdapter } from "../lib/platform-web-audio";
import { adventureUiDictionaries } from "./uiTexts";

export const ADVENTURE_STORAGE_PREFIX = "adventure:";

/** Language key of this route (that of `/` is `i18n-locale`). */
export const ADVENTURE_LOCALE_KEY = `${ADVENTURE_STORAGE_PREFIX}i18n-locale`;

export const ADVENTURE_LOCALES = ["es", "en"];

/** Storage port that puts a prefix before every key. */
export function createPrefixedStorage(prefix: string, base: StoragePort = localStorageAdapter): StoragePort {
  return {
    getItem: (key) => base.getItem(prefix + key),
    setItem: (key, value) => base.setItem(prefix + key, value),
    removeItem: (key) => base.removeItem(prefix + key),
  };
}

export const adventureStorage = createPrefixedStorage(ADVENTURE_STORAGE_PREFIX);

/** Registers the dictionaries of the story and the interface (idempotent; the registry merges). */
let dictionariesRegistered = false;
export function registerAdventureDictionaries(): void {
  if (dictionariesRegistered) return;
  dictionariesRegistered = true;
  registerDictionaries(adventureDictionaries);
  registerDictionaries(adventureUiDictionaries);
}

/**
 * `say` finds the text in the rules of the runtime, not in the i18n dictionaries: this adapter shows the bubble with the phrase of the active
 * language for the key.
 */
const ADVENTURE_DIALOG_ADAPTER: DialogUIAdapter = {
  show: (text, dialogKey, speaker) =>
    useDialogStore.getState().show(dialogKey ? getRandomPhrase(dialogKey) : text, dialogKey, speaker),
  hide: () => useDialogStore.getState().dismiss(),
};

/** `createGameRuntime` config of the adventure. */
export const ADVENTURE_RUNTIME_CONFIG: GameRuntimeConfig = {
  scenes: ADVENTURE_CONTENT.scenes,
  items: ADVENTURE_CONTENT.items,
  dialogues: ADVENTURE_CONTENT.dialogues ?? [],
  storage: adventureStorage,
  dialogAdapter: ADVENTURE_DIALOG_ADAPTER,
  dialogKeys: ADVENTURE_DIALOG_KEYS,
  handlerNames: ADVENTURE_HANDLERS,
  playerLight: flashlightPlayerLight,
};

// ---------------------------------------------------------------------------------------------
// Saved game: loading, saving automatically and starting again
// ---------------------------------------------------------------------------------------------

let hydrated = false;
let loadedSnapshot: GameSnapshot | null = null;

/** There is a saved game of the adventure (to offer "continue"). */
export function hasAdventureSave(): boolean {
  return loadGame(adventureStorage) !== null;
}

/**
 * Puts the saved game into the stores (inventory, placed items, flags). `useSceneRuntime` sets the scene with `loadSceneId`. Idempotent, and it saves
 * NOTHING.
 */
export function hydrateAdventure(): void {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  loadedSnapshot = loadGame(adventureStorage);
  const snapshot = loadedSnapshot;
  if (!snapshot) return;
  useInventoryStateStore.getState().setSlots(snapshot.inventory);
  const placed = usePlacedItemsStateStore.getState();
  placed.setItems(snapshot.placedItems);
  placed.setSeededSceneIds(snapshot.seededSceneIds);
  useWorldStateStore.getState().setAll({ flags: snapshot.flags, visitedSceneIds: snapshot.visitedSceneIds });
}

let persistenceUsers = 0;
let unsubscribers: Array<() => void> = [];
let suspended = false;
let saveScheduled = false;

function saveNow(): void {
  if (suspended) return;
  // Without a scene there is no game to save yet.
  if (!useSceneStore.getState().sceneId) return;
  getGameRuntime()?.executeCommand({ type: "game:save" });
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

/** Switches automatic saving on (counting its users, for StrictMode). Returns how to stop. */
export function startAdventurePersistence(): () => void {
  hydrateAdventure();
  if (persistenceUsers === 0 && !suspended) {
    scheduleSave();
    unsubscribers = [
      useInventoryStateStore.subscribe((state, prev) => {
        if (state.slots !== prev.slots) scheduleSave();
      }),
      usePlacedItemsStateStore.subscribe((state, prev) => {
        if (state.items !== prev.items || state.seededSceneIds !== prev.seededSceneIds) scheduleSave();
      }),
      useWorldStateStore.subscribe((state, prev) => {
        if (state.flags !== prev.flags || state.visitedSceneIds !== prev.visitedSceneIds) scheduleSave();
      }),
      useSceneStore.subscribe((state, prev) => {
        if (state.sceneId !== prev.sceneId) scheduleSave();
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

/** Deletes the saved game of the adventure (only its prefixed keys). The page has to be reloaded afterwards. */
export function clearAdventureProgress(): void {
  suspended = true;
  stopSubscriptions();
  const runtime = getGameRuntime();
  if (runtime) runtime.executeCommand({ type: "game:reset" });
  else resetGameState();
  clearSave(adventureStorage);
}

// ---------------------------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------------------------

/** Audio settings of the adventure: in memory, without persisting (the demo keeps its own in `audio-settings`). */
export const adventureAudioSettings = createAudioSettingsStore();

const ADVENTURE_AUDIO_DEFAULTS: AudioDefaultsConfig = {
  clickSoundUrl: "/assets/audio/sfx/click.ogg",
  pickupSoundUrl: "/assets/audio/sfx/pickup-default.ogg",
  dropSoundUrl: "/assets/audio/sfx/drop-default.ogg",
  transitionSoundUrl: "/assets/audio/sfx/transition-default.ogg",
};

const RUNTIME_SCENES: Record<string, GameScene> = Object.fromEntries(
  ADVENTURE_CONTENT.scenes.map((scene) => [scene.id, toRuntimeScene(scene)]),
);
const ITEM_DEFINITIONS: Record<string, ItemDefinition> = Object.fromEntries(
  // The audio only reads the pick-up/drop sounds; the core evaluates the rules of the item.
  ADVENTURE_CONTENT.items.map((item) => [
    item.id,
    { id: item.id, name: item.name, spriteUrl: item.spriteUrl, interactionRules: {}, defaultRule: { outcome: "return" } },
  ]),
);
const TRANSITIONS: Record<string, GameSceneTransition> = Object.fromEntries(
  Object.values(RUNTIME_SCENES).flatMap((scene) => (scene.transitions ?? []).map((t) => [t.id, t] as const)),
);

/** The adventure's own options for `useGameViewportController`. */
export const ADVENTURE_VIEWPORT_OPTIONS: GameViewportControllerOptions = {
  initialSceneId: ADVENTURE_INITIAL_SCENE_ID,
  storage: {
    loadSceneId: () => loadedSnapshot?.sceneId ?? null,
    // The scene is saved with the snapshot (a subscription to the sceneStore): nothing to do here.
    saveSceneId: () => {},
  },
  getPhrase: (key) => getRandomPhrase(key),
  startPersistence: startAdventurePersistence,
  audio: {
    port: webAudioAdapter,
    defaults: ADVENTURE_AUDIO_DEFAULTS,
    scenes: RUNTIME_SCENES,
    items: ITEM_DEFINITIONS,
    transitions: TRANSITIONS,
    settingsStore: adventureAudioSettings,
  },
};
