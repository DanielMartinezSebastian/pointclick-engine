// The public API: what it takes to write a game and put it on a page. Stable: removing or changing a name asks for a major version. The rest, for a
// renderer, an editor or a port, is in `./advanced`, and may change. Types all come from here.
export type * from "./game/types";
export type * from "./game/logic";
export type * from "./game/state";
export type * from "./game/commands";
export type * from "./game/events";
export type * from "./game/i18n";
export type * from "./game/runtime";
export type * from "./game/narrative";
export type * from "./events";
export type * from "./ports";

export {
  ACTIVE_PLAYER_FLAG, DEFAULT_VERBS, applySnapshot, captureSnapshot, clearSave, createAudioSettingsStore, createGameSettings,
  createPreferences, matchLanguage,
  createSaveGuard, createSaveSlots, getDialogState, getSpeechState, getDialogueState, getI18nStore, getInputLockState, getInventoryState,
  getInventoryUiState, getPartyState, getPauseState, getPlacedItemsState, getSceneState, getVerbState, getWorldState, loadGame,
  resetGameState, saveGame, subscribeI18n, useDialogStore, useDialogueStore, useSpeechStore, useInputLockStore, useInventoryStateStore, useInventoryUiStore,
  usePartyStore, usePauseStore, usePlacedItemsStateStore, useSceneStore, useVerbStore, useWorldStateStore,
} from "./game/state";
export { act, branch, cond, dialogue, evaluateCondition, otherwise, validateContent } from "./game/narrative";
export { createGameRuntime, getGameActions, getGameRuntime, getGameState, registerItem, registerRule, registerScene } from "./game/runtime";
export {
  findPath, sceneAuthoring, sceneSpace, sceneTransitionOnCollision, sceneTransitionOnItemConsume, sceneTransitionOnItemDrop,
  sceneTransitionOnItemInteraction, validateCutscene,
} from "./game/logic";
export { getRandomPhrase, matchLocale, registerDictionaries, registerDictionary, translate } from "./game/i18n";

export { DEFAULT_AUDIO_SETTINGS } from "./game/types";

export const VERSION = "0.7.0";

// Provisional: the city cinematic demo still imports them from here. They belong to `/advanced`; do not use them from the root.
export { DEFAULT_SCENE_CAMERA, evaluateCinematic, toRuntimeScene, toShotSpace } from "./advanced";
