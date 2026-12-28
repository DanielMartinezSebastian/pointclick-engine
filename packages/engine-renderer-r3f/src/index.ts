import "./bindStores";
export const RENDERER_VERSION = "0.7.0";

// Experimental image-plane scene, independent of the global game runtime.
export { LayeredScene, type LayeredSceneProps, type LayeredSceneTelemetry } from "./layers/LayeredScene";
export type { DepthLayer, DepthLayerState, LayerViewSettings } from "./layers/layerDepth";

// Canvas core
export { GameCanvasCore } from "./components/GameCanvasCore";
export type { GameCanvasCoreProps } from "./components/GameCanvasCore";

// Adapters
export { useR3FGameLoop } from "./adapters/gameLoopR3F";
export { WebKeyboardInput } from "./adapters/keyboardInput";

// Sprite
export { default as DavidSprite } from "./sprite/DavidSprite";
export type { DavidSpriteHandle } from "./sprite/DavidSprite";
export { default as CharacterSprite } from "./sprite/CharacterSprite";
export type { CharacterSpriteHandle } from "./sprite/CharacterSprite";
export type { SpriteVolumeLighting } from "./lighting/spriteVolume";
export { SpriteLightHalo, type SpriteLightHaloProps } from "./lighting/SpriteLightHalo";
export type { SpriteRimLight } from "./sprite/character";
export { readLightingFrame, RuntimeLightHalos, sceneHaloOcclusion } from "./lighting/RuntimeLightHalos";
export { setRuntimeLights, getRuntimeLights } from "./lighting/runtimeLights";
// Para sprites del host (el coche de una cinemática, ADR-0022): su tinte con las luces y su orden de pintado.
export { useSpriteLightTint } from "./lighting/spriteTint";
export { actorRenderOrder } from "./scene/cameraFollow";
export type {
  CharacterClip,
  CharacterDefinition,
  CharacterDirection,
  CharacterModelProps,
} from "./sprite/character";
export {
  buildFrameUrls,
  selectClip,
  resolveCharacterSprites,
  listCharacterAnimations,
  toSpriteAnimation,
} from "./sprite/character";
export { setSpeechFont } from "./speech/speechMeasure";
export { modelCharacter, PLACEHOLDER_CHARACTER } from "./sprite/placeholder";
export * from "./sprite/clips";
export { buildSpeakingAnimation } from "./sprite/speakingAnimation";
export { NpcSprite, type NpcSpriteProps, type NpcSpeech } from "./sprite/NpcSprite";
export { selectNpcAnimation } from "./sprite/npcAnimation";
export { spriteScaleAtDepth, DEPTH_FAR_Z, DEPTH_NEAR_Z } from "./sprite/depthScale";

// Scene
export { SceneGround } from "./scene/SceneGround";
export { SceneWalls } from "./scene/SceneWalls";
export type { WallResizeHandle } from "./scene/SceneWalls";
export { SceneWallPlane } from "./scene/SceneWallPlane";
export { computeWallSegments } from "./scene/wallSegments";
export type { WallSegment } from "./scene/wallSegments";
export { SceneWallPointPreview } from "./scene/SceneWallPointPreview";
export { SceneNpcs, useVisibleNpcs, type SceneNpcsProps } from "./scene/SceneNpcs";
export { filterVisibleNpcs, resolveSpeakingNpcId } from "./scene/visibleNpcs";
export { SceneTransitions } from "./scene/SceneTransitions";
export { SceneHotspots, type SceneHotspotsProps } from "./scene/SceneHotspots";
export {
  filterVisibleHotspots,
  planHotspotClick,
  buildVerbLabels,
  resolveDropOwner,
  pointInVolume,
  clampMenuPosition,
  yieldsToEarlierHotspot,
  DROP_HIT_SCALE,
  type HotspotClickPlan,
  type VolumeLike,
} from "./scene/hotspotLogic";
export {
  SceneBackgroundPlane,
  preloadSceneBackground,
} from "./scene/SceneBackgroundPlane";
export {
  CameraController,
  CameraFitHeight,
} from "./scene/SceneCameraControllers";
export {
  WORLD_VIEW_HEIGHT,
  CAMERA_POSITION,
  CAMERA_ROTATION,
} from "./scene/cameraConstants";
export { setRayFromCamera } from "./scene/cameraRay";

// Inventory (scene-side)
export { PlacedSceneItems } from "./inventory/PlacedSceneItems";
export {
  SceneDropTargets,
  type SceneDropTargetsProps,
  type SceneDropTargetInteraction,
  type DraggedInventoryPayload,
} from "./inventory/SceneDropTargets";

// Física: la de serie es plana; `rapierPhysics` está en la entrada `/physics`.
export { PhysicsContext, usePhysics, type PhysicsActorProps, type PhysicsBackend, type PhysicsBody, type PhysicsBox, type PhysicsSolidProps } from "./physics/backend";
export { planarPhysics } from "./physics/planarPhysics";

// Viewport (juego jugable completo)
export { GameViewport, type GameViewportProps } from "./viewport/GameViewport";
export { QUALITY_LIGHT_COUNT, type LightingQuality } from "./lighting/backgroundLights";
export {
  GameViewportView,
  type GameViewportViewProps,
  type GameViewportSpriteRuntimeProps,
} from "./viewport/GameViewportView";
export {
  useGameViewportController,
  type GameViewportController,
  type GameViewportControllerOptions,
  type GameViewportAudioOptions,
} from "./viewport/useGameViewportController";

// Runtime
export { GameTouchSpriteRuntime } from "./GameTouchSpriteRuntime";
export { HeldItem, heldItemGrip, heldItemLocal } from "./sprite/HeldItem";
export type { HeldItemConfig, HeldItemView, HeldItemHand, HeldItemFrameAnchors } from "./sprite/HeldItem";
export { default as SpeechBubble, type SpeechBubbleProps } from "./SpeechBubble";
export { hasSpeechSkip, registerSpeechSkip, skipSpeech } from "./speechSkip";
export { createSpeechVoice, speakLine, SpeechVoiceContext, useSpokenLine, voiceFiles, type SpeechVoice, type SpokenLineOptions } from "./speech/spokenLine";
export { SceneSpriteMeshes } from "./scene/SceneSprites";
export { PixelArtCharacters } from "./sprite/PixelArtCharacters";
export { useActionClip } from "./sprite/useActionClip";

// Letra de mapa de bits, preferencias y pantalla
export { BitmapText, renderBitmapText, useBitmapText, type BitmapTextImage, type BitmapTextStyle } from "./components/BitmapText";
export { LYING_PHONE, TOUCH_SCREEN, useFullscreen, useMediaQuery, usePreferences, type Fullscreen } from "./hooks/useScreen";

// Mando y tamaño de letra
export { useGamepad, type GamepadOptions } from "./adapters/useGamepad";
export { useTextScale } from "./speech/textScale";

// Hotspots y verbos
export { VerbMenu, type VerbMenuProps } from "./components/VerbMenu";
export {
  useHotspotInteractions,
  useVisibleHotspots,
  type HotspotMenuState,
  type UseHotspotInteractionsOptions,
} from "./hooks/useHotspotInteractions";
export {
  ENGINE_VERB_LABEL_KEYS,
  ENGINE_NO_ACTION_KEY,
  ensureEngineTexts,
} from "./i18n/engineTexts";

// Conversaciones
export { DialogueChoices, type DialogueChoicesProps } from "./components/DialogueChoices";
export { useDialogue, type UseDialogueResult, type DialogueChoiceItem } from "./hooks/useDialogue";

// Hooks
export { usePlayerWalkAnimation } from "./hooks/usePlayerWalkAnimation";
export { useAudioSystem } from "./hooks/useAudioSystem";
export {
  attachAudioSystem,
  type AttachAudioSystemOpts,
} from "./hooks/attachAudioSystem";
export { useProximityHintController } from "./hooks/useProximityHintController";
export {
  useSceneRuntime,
  resolveInitialSceneId,
  resolveSceneFromRuntime,
  type SceneProgressStorage,
  type UseSceneRuntimeOptions,
} from "./hooks/useSceneRuntime";
export {
  useTransitionSystem,
  type UseTransitionSystemOpts,
} from "./hooks/useTransitionSystem";
export {
  decideLeaveScene,
  resolveUsedTransition,
  type CanLeaveScene,
  type LeaveSceneTransition,
  type LeaveSceneBlock,
} from "./hooks/transitionRules";
export {
  useInventoryRuntime,
  type UseInventoryRuntimeOptions,
  type SceneEnterApi,
} from "./hooks/useInventoryRuntime";
export {
  seedSceneItems,
  type GetInitialPlacedItems,
  type SeedStore,
} from "./inventory/seedScene";
export { useClickToMoveController } from "./hooks/useClickToMoveController";
export { useKeyboardMovementInput } from "./adapters/useKeyboardMovementInput";
export type { KeyboardMovementState } from "./adapters/useKeyboardMovementInput";

// i18n
export { useI18n, type UseI18nResult } from "./hooks/useI18n";
export {
  useLocaleDetection,
  type UseLocaleDetectionOptions,
} from "./hooks/useLocaleDetection";
export { I18nProvider, type I18nProviderProps } from "./components/I18nProvider";
export {
  LocaleSwitcher,
  type LocaleSwitcherProps,
  type LocaleSwitcherRenderOption,
} from "./components/LocaleSwitcher";

// Game state hooks
export { useGameState } from "./hooks/useGameState";
export { useGameActions } from "./hooks/useGameActions";
export { touchGestureButton, isSecondaryNow, TOUCH_BUTTONS_DEFAULTS, type TouchButtonsConfig, type TouchGesture, type MouseButton } from "./adapters/touchButtons";
export { useTouchMouseButtons, type PinchStep, type TouchMouseButtons, type TouchPress } from "./adapters/useTouchMouseButtons";
export { createPixelCamera, type PixelCamera, type PixelCameraOptions, type PixelCameraTarget, type PixelCameraView } from "./viewport/pixelCamera";
export { usePixelStage, type PixelStage, type PixelStageOptions } from "./viewport/usePixelStage";
export { clampPixelWindow, pixelWindowLayout, pixelWindowOffset, pixelWindowZoom, type PixelWindowLayout } from "./viewport/pixelWindow";
export { loadImagePacks, registerImagePacks, type ImagePack, type ImagePackManifest } from "./scene/imagePacks";
export { collectImageUrls, sceneAssetUrls, reachableSceneIds, preloadImages } from "./scene/scenePreload";
export { createVoiceBank, type VoiceBank, type VoiceBankIndex } from "./audio/voiceBank";
export { createVoicePlayer, type VoiceLineCallbacks, type VoicePlayer, type VoiceRecording } from "./audio/voicePlayer";
export { bindAudioPersistence, WebAudioAdapter } from "./audio/webAudioAdapter";
export { webStorage } from "./adapters/webStorage";
export { audioSource, preloadAudio } from "./audio/preloadAudio";
export { preloadScene, useScenePreloader, type SceneAhead, type ScenePreloaderOptions } from "./viewport/useScenePreloader";
export { captureGameImage, type CaptureGameImageOptions } from "./viewport/GameCanvasControl";
export { CutscenePlayer, type CutscenePlayerProps, type CutsceneVolumes } from "./cutscene/CutscenePlayer";
