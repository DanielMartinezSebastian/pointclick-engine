import { expect, it } from "vitest";
import * as api from "../index";
import * as advanced from "../advanced";

/**
 * The public names of the core. Removing one breaks other people's games (a major version); adding one is a promise that it stays: wouldn't
 * `/advanced` do?
 */
const PUBLIC = `
  ACTIVE_PLAYER_FLAG DEFAULT_AUDIO_SETTINGS DEFAULT_VERBS VERSION act applySnapshot branch captureSnapshot clearSave cond
  createAudioSettingsStore createGameSettings matchLanguage createGameRuntime createPreferences createSaveGuard createSaveSlots dialogue evaluateCondition findPath
  getDialogState getDialogueState getGameActions getGameRuntime getGameState getI18nStore getInputLockState getInventoryState
  getInventoryUiState getPartyState getPauseState getPlacedItemsState getRandomPhrase getSceneState getSpeechState getVerbState getWorldState loadGame
  matchLocale otherwise registerDictionaries registerDictionary registerItem registerRule registerScene resetGameState saveGame
  sceneAuthoring sceneSpace sceneTransitionOnCollision sceneTransitionOnItemConsume sceneTransitionOnItemDrop
  sceneTransitionOnItemInteraction subscribeI18n translate useDialogStore useDialogueStore useInputLockStore useInventoryStateStore
  useInventoryUiStore usePartyStore usePauseStore usePlacedItemsStateStore useSceneStore useSpeechStore useVerbStore useWorldStateStore validateContent
  validateCutscene
`;

/** Provisional: the city cinematic demo imports them from the root. They will go with it to `/advanced`. */
const LEAVING = "DEFAULT_SCENE_CAMERA evaluateCinematic toRuntimeScene toShotSpace".split(" ");

it("the public API does not change by accident", () => {
  expect(Object.keys(api).filter((name) => !LEAVING.includes(name)).sort()).toEqual(PUBLIC.trim().split(/\s+/).sort());
});

it("each name comes out of a single door", () => {
  expect(Object.keys(advanced).filter((name) => name in api).sort()).toEqual(LEAVING);
});
