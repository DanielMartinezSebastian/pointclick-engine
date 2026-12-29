import { expect, it } from "vitest";
import * as api from "../index";
import * as advanced from "../advanced";

/** Los nombres públicos del core. Quitar uno rompe juegos ajenos (versión mayor); añadirlo es prometer que se queda: ¿no basta `/advanced`? */
const PUBLIC = `
  ACTIVE_PLAYER_FLAG DEFAULT_AUDIO_SETTINGS DEFAULT_VERBS VERSION act applySnapshot branch captureSnapshot clearSave cond
  createAudioSettingsStore createGameSettings matchLanguage createGameRuntime createPreferences createSaveGuard createSaveSlots dialogue evaluateCondition findPath
  getDialogState getDialogueState getGameActions getGameRuntime getGameState getI18nStore getInputLockState getInventoryState
  getInventoryUiState getPartyState getPauseState getPlacedItemsState getRandomPhrase getSceneState getVerbState getWorldState loadGame
  matchLocale otherwise registerDictionaries registerDictionary registerItem registerRule registerScene resetGameState saveGame
  sceneAuthoring sceneSpace sceneTransitionOnCollision sceneTransitionOnItemConsume sceneTransitionOnItemDrop
  sceneTransitionOnItemInteraction subscribeI18n translate useDialogStore useDialogueStore useInputLockStore useInventoryStateStore
  useInventoryUiStore usePartyStore usePauseStore usePlacedItemsStateStore useSceneStore useVerbStore useWorldStateStore validateContent
  validateCutscene
`;

/** Provisionales: los importa de la raíz la demo de cinemática urbana. Se irán con ella a `/advanced`. */
const LEAVING = "DEFAULT_SCENE_CAMERA evaluateCinematic toRuntimeScene toShotSpace".split(" ");

it("la API pública no cambia sin querer", () => {
  expect(Object.keys(api).filter((name) => !LEAVING.includes(name)).sort()).toEqual(PUBLIC.trim().split(/\s+/).sort());
});

it("cada nombre sale por una sola puerta", () => {
  expect(Object.keys(advanced).filter((name) => name in api).sort()).toEqual(LEAVING);
});
