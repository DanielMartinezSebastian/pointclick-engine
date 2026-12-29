"use client";

/**
 * Minimal public API of the game engine (barrel).
 *
 * The runtime lives in `@pointclick-engine/engine-core`, and the hooks and the canvas in `@pointclick-engine/engine-renderer-r3f`. This module keeps
 * the contract v1 stable by re-exporting both.
 */

import { type GameSceneInteractionFull } from "@pointclick-engine/engine-core";

// Re-exports from renderer (stable public API)
export { useGameState, useGameActions } from "@pointclick-engine/engine-renderer-r3f";
export { useR3FGameLoop, WebKeyboardInput } from "@pointclick-engine/engine-renderer-r3f/advanced";

// i18n public surface (Phase 13) — additions only

export type {
  Locale,
  DialogEntry,
  DialogDictionary,
  LocaleDictionaries,
  I18nConfig,
  I18nState,
  I18nPort,
  I18nStore,
} from "@pointclick-engine/engine-core";

export {
  registerDictionary,
  registerDictionaries,
  translate,
  getRandomPhrase,
  matchLocale,
  getI18nStore,
  subscribeI18n,
} from "@pointclick-engine/engine-core";
export {
  getDictionary,
  createI18nStore,
  resetI18nStore,
  setI18nStoreEmitter,
  HeadlessI18nAdapter,
  registerI18nExecutors,
} from "@pointclick-engine/engine-core/advanced";

export {
  useI18n,
  useLocaleDetection,
  I18nProvider,
  LocaleSwitcher,
} from "@pointclick-engine/engine-renderer-r3f";
export type {
  UseI18nResult,
  UseLocaleDetectionOptions,
  LocaleSwitcherProps,
  LocaleSwitcherRenderOption,
  I18nProviderProps,
} from "@pointclick-engine/engine-renderer-r3f";

// Runtime (vive en engine-core)

export type {
  GameVec3,
  GameSceneGround,
  GameSceneWall,
  GameEvent,
  GameEventType,
  GameEventHandler,
  GameCommand,
} from "@pointclick-engine/engine-core";

// Alias for public API compatibility
export type GameSceneInteraction = GameSceneInteractionFull;

export type {
  GameSceneConfig,
  GameItemDropOutcome,
  GameItemRule,
  GameItemConfig,
  GameRuleConfig,
  GameRuntimeEvent,
  GameRuntimeEventHandler,
  GameRuntime,
  GameState,
  GameActions,
  InventoryUIAdapter,
  DialogUIAdapter,
  GameRuntimeConfig,
} from "@pointclick-engine/engine-core";

export {
  registerScene,
  registerItem,
  registerRule,
  createGameRuntime,
  getGameRuntime,
  getGameState,
  getGameActions,
} from "@pointclick-engine/engine-core";

// Playable viewport (it lives in the renderer). It keeps the contract v1: `GameViewport` and `GameViewportProps` with `debug` and `onRuntimeEvent`.
export { GameViewport } from "@pointclick-engine/engine-renderer-r3f";
export type { GameViewportProps } from "@pointclick-engine/engine-renderer-r3f";
