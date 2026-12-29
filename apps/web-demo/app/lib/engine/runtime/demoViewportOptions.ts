import { useDialogStore } from "@pointclick-engine/engine-core";
import { npcToHotspot } from "@pointclick-engine/engine-core/advanced";
import type {
  DialogUIAdapter,
  GameRuntimeConfig,
  GameScene,
  GameSceneTransition,
  PlacedSceneItem,
} from "@pointclick-engine/engine-core";
import type {
  GameViewportControllerOptions,
  SceneProgressStorage,
} from "@pointclick-engine/engine-renderer-r3f";

import { SCENES, DEFAULT_SCENE_ID } from "../../../../demo-content/scenes/scenes";
import { ITEMS } from "../../../../demo-content/items";
import { getRandomPhrase } from "../../../../demo-content/dialogs/getRandomPhrase";
import { demoDictionaries } from "../../../../demo-content/dialogs";
import { demoDialogues } from "../../../../demo-content/dialogues/guide";
import { localStorageAdapter } from "../../platform-web";
import { webAudioAdapter } from "../../platform-web-audio";
import { audioSettingsStore } from "../../../store/audio";
import {
  loadCurrentSceneId,
  saveCurrentSceneId,
  startGamePersistence,
} from "../../gamePersistence";
import { DEMO_AUDIO_DEFAULTS } from "./useDemoAudio";

const SCENE_STORAGE: SceneProgressStorage = {
  loadSceneId: loadCurrentSceneId,
  saveSceneId: saveCurrentSceneId,
};

// The demo's exits by id (for the declarative sound `triggerSoundUrl`).
const DEMO_TRANSITIONS: Record<string, GameSceneTransition> = Object.fromEntries(
  Object.values(SCENES).flatMap((sc) => (sc.transitions ?? []).map((t) => [t.id, t] as const)),
);

/** In the demo, items without `sceneId` (old saved games) count as being in personalRoom. */
const filterDemoPlacedItems = (item: PlacedSceneItem, sceneId: string): boolean =>
  item.sceneId === sceneId || (item.sceneId === undefined && sceneId === "personalRoom");

/**
 * The demo keeps its complete scene in the store (SCENES) and not what the core's registry gives (`toRuntimeScene`), so it turns the NPCs into
 * hotspots itself: `hotspot:interact` looks for them in `scene.hotspots` of the active scene.
 */
function resolveDemoScene(id: string): GameScene | null {
  const scene = SCENES[id];
  if (!scene) return null;
  if (!scene.npcs?.length) return scene;
  return { ...scene, hotspots: [...(scene.hotspots ?? []), ...scene.npcs.map(npcToHotspot)] };
}

/** The demo's own options for `useGameViewportController` (data and callbacks of its game). */
export const DEMO_VIEWPORT_OPTIONS: GameViewportControllerOptions = {
  initialSceneId: DEFAULT_SCENE_ID,
  storage: SCENE_STORAGE,
  // The demo keeps its complete scene in the store (SCENES), not what the core's registry gives.
  resolveScene: resolveDemoScene,
  // The demo's dictionaries are registered in its getRandomPhrase.
  getPhrase: (key) => getRandomPhrase(key),
  filterPlacedItems: filterDemoPlacedItems,
  // Automatic saving of the game (already loaded on importing gamePersistence).
  startPersistence: startGamePersistence,
  audio: {
    port: webAudioAdapter,
    defaults: DEMO_AUDIO_DEFAULTS,
    scenes: SCENES,
    items: ITEMS,
    transitions: DEMO_TRANSITIONS,
    settingsStore: audioSettingsStore,
  },
};

/**
 * `dialog:trigger` (and so `say`, `onEnter`, `blocked`...) finds the text in the rules of the runtime, not in the demo's i18n dictionaries. This
 * adapter shows the bubble with the phrase of the active language's dictionary for the key.
 */
const DEMO_DIALOG_ADAPTER: DialogUIAdapter = {
  show: (text, dialogKey, speaker) =>
    useDialogStore.getState().show(dialogKey ? getRandomPhrase(dialogKey) : text, dialogKey, speaker),
  hide: () => useDialogStore.getState().dismiss(),
};

/** Text keys of the demo (in any language), so that `validateContent` checks them. */
const DEMO_DIALOG_KEYS: ReadonlySet<string> = new Set(
  Object.values(demoDictionaries).flatMap((dictionary) => Object.keys(dictionary)),
);

/** `createGameRuntime` config of the demo (shared by `/`, `/debug` and `/example-bridge`): content, storage of the saved game and dialogue port. */
export const DEMO_RUNTIME_CONFIG: GameRuntimeConfig = {
  scenes: Object.values(SCENES),
  items: Object.values(ITEMS),
  dialogues: demoDialogues,
  storage: localStorageAdapter,
  dialogAdapter: DEMO_DIALOG_ADAPTER,
  dialogKeys: DEMO_DIALOG_KEYS,
};
