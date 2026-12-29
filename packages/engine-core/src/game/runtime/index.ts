export type {
  GameSceneConfig,
  GameItemConfig,
  GameItemRule,
  GameItemDropOutcome,
  GameRuleConfig,
  GamePlayerConfig,
  GameRuntime,
  GameRuntimeConfig,
  GameRuntimeEvent,
  GameRuntimeEventHandler,
  GameState,
  GameActions,
  InventoryUIAdapter,
  DialogUIAdapter,
  ScriptHandler,
} from "./types";
export { registerScene, registerItem, registerRule, registerDialogue, toRuntimeScene } from "./registry";
export {
  createGameRuntime,
  getGameRuntime,
  getGameState,
  getGameActions,
  toGameState,
  toGameActions,
} from "./createGameRuntime";
export { bindGame, createGameScope, currentGame, enterGame, holdGame, inGame, scoped, scopedMap, sharedGame, type GameScope } from "./gameScope";
export { createInventoryRuleContext } from "./inventoryRuleContext";
