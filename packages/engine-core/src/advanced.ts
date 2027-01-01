// For writing a renderer, an editor or a port of an old engine. It may change in any minor version.
export {
  BODY_REST_HEIGHT, CLEAR_WEATHER, DEFAULT_AREA_SOFTNESS, DEFAULT_GLYPH_CHARSET, DEFAULT_GLYPH_COLOR, DEFAULT_SCENE_CAMERA,
  DEFAULT_SPOT_ANGLE, DEFAULT_SPOT_SOFTNESS, MAX_FLOOR_STEP, SPRITE_SHADOW_DEFAULTS, WALK_INTO_REACH, activeAtmospheres, activeGroundAreas,
  activeMusicTrack, activeWalkable, activeWalls, activeWeather, addOneToInventory, applyLightProfile, areaHeightAt, atmosphereState,
  averageTransmission, blendAtmosphere, blendWeather, castShadowOptions, characterHeightAt, clampToWalkable, compileShadowWalls,
  createIdleScheduler, createWalkIntoTracker, cutsceneAssets, cutsceneFrameRect, cutsceneStepKind, depthRatioAt, distanceToWalkableEdge,
  evaluateCinematic, evaluateLight, faceToward, facingToDirection, findWalkedInto, fitBitmapText, flickerFactor, floorAt, followLimits,
  followParallaxOffset, followStep, followTarget, followViewHeight, frameToReceiver, frameToWallReceiver, glyphAt, glyphCount, groundRiseAt,
  groundWithModels, groupBit, hasWeather, hullOf, modelArea, modelCorners, modelOutline, modelPoint, modelScale, inventoryRuleMessages, isInsideWalkable, layoutBitmapText, lightAffects, lightContribution, lightGroupMask,
  lightTransmission, lightningFlash, lightningGlow, shootingStarAt, measureBitmapText, nearestOnPolyline, onWalkBoxes, outlineBitmap, parkAllowed, parseHexColor,
  pickParkSpot, planNpcPath, planWalk, planeEmittedLights, planeFocusRadius, planeGroups, planeParallaxShift, plotBitmapText,
  pointInPolygon, receiverAt, removeOneFromSlot, resolveAudioEvents, resolveInventoryDropHitDecision, resolveInventoryDropMissDialogKey,
  resolveInventoryDropOnPlayerMessage, resolvePickupPlacedItemDecision, resolveTransitionFromClickOnCollider, resolveTransitionFromItemDrop,
  resolveTransitionFromItemInteraction, sceneMusicEvent, sceneProjection, selectActiveLights, shadowCasters, shouldRepark,
  spriteShadowCasts, stepInsideWalkable, stepOnGround, stepPlanarBody, stepTouchesZone, throughTo, toShotSpace, toneAt, unlitGroupBit,
  visiblePlanes, visibleSprites, walkBoxes, walkableEdges, wallBaseRow, weatherState, worldToFrame, wrapBitmapText,
} from "./game/logic";
export { CommandHandler } from "./game/commands";
export { EventBus, emitRuntimeEvent } from "./events";
export { HeadlessAudioAdapter, HeadlessClock, HeadlessGameLoop, HeadlessI18nAdapter, HeadlessInput, createPausableClock, systemClock } from "./ports";
export {
  LONG_PRESS_RANGE, SAVE_FORMAT_VERSION, SAVE_STORAGE_KEY, createI18nStore, currentFocus, getCameraFocusState, getCharacterState, getCameraLookState, getCurtainState, getSceneAnimationState,
  loadAudioSettings, lookPoint, lookProgress, migrateLegacySave, npcMotionKey, resetI18nStore, saveAudioSettings, setI18nStoreEmitter, setStoreHook,
  useCameraFocusStore, useCameraLookStore, useCharacterStore, useCurtainStore, useNpcMotionStore, useSceneAnimationStore,
} from "./game/state";
export type { CameraLook, CameraLookStoreState } from "./game/state";
export { clearRegistry, getDictionary, registerI18nExecutors } from "./game/i18n";
export {
  bindGame, createGameScope, createInventoryRuleContext, currentGame, enterGame, holdGame, inGame, registerDialogue, scoped, scopedMap, sharedGame, toGameActions,
  toGameState, toRuntimeScene,
} from "./game/runtime";
export {
  evaluateTransitionGate, getAvailableVerbs, getConditionContext, getDeclaredScene, getDefaultVerb, getSceneRuleContext, isHotspotVisible,
  npcToHotspot, pickBranch, resolveCombine, resolveEnterScript, resolveInitialItems,
} from "./game/narrative";
/** What was done in an editor, over what is written in a game. */
export { childAt, HIDDEN, namesOf, pathOf, placeIn, readAt, readWork, textsWithWork, withChanges, withWork, type ContentChanges, type GameWork } from "./game/narrative";
export { legacyRuntimeEventToGameEvent } from "./game/events";
/** A drawing placed by hand (`setPoses`). */
export type { SpritePose } from "./game/state";
export { seededRandom } from "./game/logic/seededRandom";
export { chance, setChance } from "./game/logic/chance";
/** What an agent sees and does in a game that is running. Headless, `createAgent` (`/testing`). */
export { treadArea } from "./game/narrative/groundTriggers";
export { agentOver, type AgentAction, type AgentDriver, type AgentPlayer, type AgentResult, type AgentView, type Observation, type Outcome } from "./game/agent/agent";
