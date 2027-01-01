"use client";

import { Suspense, useCallback, useRef, useState, type ComponentProps, type ComponentType, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import { getPauseState, useDialogueStore, useInputLockStore, useInventoryUiStore, usePauseStore, useSceneStore } from "@pointclick-engine/engine-core";
import { useEffect, claimEvents, GameContext, hasKeyboard, useGameScope, useLayoutEffect } from "../game";

import { DialogueChoices, type DialogueChoicesProps } from "../components/DialogueChoices";
import { HotspotButtons, HotspotProjector } from "../components/HotspotButtons";
import { VerbMenu, type VerbMenuProps } from "../components/VerbMenu";
import { PlayerRuntime } from "../sprite/PlayerRuntime";
import { useHotspotInteractions } from "../hooks/useHotspotInteractions";
import type { DraggedInventoryPayload } from "../inventory/inventoryRuntimeTypes";
import { PlacedSceneItems } from "../inventory/PlacedSceneItems";
import { SceneDropTargets } from "../inventory/SceneDropTargets";
import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import { installSceneRayEvents } from "../scene/cameraRay";
import { autoLightingQuality, readQualityEnvironment } from "../lighting/autoQuality";
import { useAgentFromUrl } from "./agentSlot";
import type { StudioModule } from "./studioSlot";
import { overridesFromSearch, setStudioOverrides, useStudioOverrides } from "./studioOverrides";
import type { LightingQuality } from "../lighting/backgroundLights";
import { CameraEffects } from "../scene/CameraEffects";
import { SceneParticleField } from "../lighting/SceneParticleField";
import { WeatherOverlay } from "../lighting/WeatherOverlay";
import { PhysicsContext, type PhysicsBackend } from "../physics/backend";
import { planarPhysics } from "../physics/planarPhysics";
import { SpeechVoiceContext, type SpeechVoice } from "../speech/spokenLine";
import { TextScaleContext } from "../speech/textScale";
import { hasSpeechSkip, skipSpeech } from "../speechSkip";
import type { SpeechBubbleProps } from "../SpeechBubble";
import { PixelArtCharacters } from "../sprite/PixelArtCharacters";
import { SceneBackgroundPlane } from "../scene/SceneBackgroundPlane";
import { CameraController, CameraFitHeight } from "../scene/SceneCameraControllers";
import { HotspotAim, type FindHotspot } from "../scene/HotspotAim";
import { SceneHotspots } from "../scene/SceneHotspots";
import { PaintedShadow } from "../scene/PaintedShadow";
import { SceneModels } from "../scene/SceneModels";
import { SceneNpcs, useVisibleNpcs } from "../scene/SceneNpcs";
import { SceneViewCamera, SceneVolumeLights } from "../scene/SceneVolume";
import { resolveSpeakingNpcId } from "../scene/visibleNpcs";
import { SceneTransitions } from "../scene/SceneTransitions";
import type { CharacterDefinition } from "../sprite/character";
import { GameCanvasControl } from "./GameCanvasControl";
import type { GameViewportController } from "./useGameViewportController";
import { PLACEHOLDER_CHARACTER } from "../sprite/placeholder";
import { useCast } from "./useCast";
import { useScenePreloader, type SceneAhead } from "./useScenePreloader";

/**
 * Editor / debug / input props that the host passes to `PlayerRuntime`. Those the viewport controls (character, bubble, events) cannot be
 * overridden.
 */
export type GameViewportSpriteRuntimeProps = Partial<
  Omit<
    ComponentProps<typeof PlayerRuntime>,
    | "activeCharacter"
    | "character"
    | "debug"
    | "speechText"
    | "speechVisible"
    | "speechTrigger"
    | "onBoundaryHit"
    | "onSpeechDismiss"
    | "speechPersistent"
    | "onSpeechTypingDone"
    | "onRuntimeEvent"
    | "speechBubble"
  >
>;

export type GameViewportViewProps = {
  /** Result of `useGameViewportController`. */
  controller: GameViewportController;
  /** Definition of the character. By default, a placeholder figure that needs no files. */
  character?: CharacterDefinition;
  /** Characters of the NPCs of the scene by `characterId` (see `GameSceneNpc`). */
  characters?: Record<string, CharacterDefinition>;
  /** Other looks the player can take in each scene, to have them ready (see `useScenePreloader`). */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** Rooms and sounds worth loading ahead from each scene that are not written in it (see `useScenePreloader`). */
  sceneAhead?: (sceneId: string) => SceneAhead;
  /** Debugging of the sprite and the exits. The controller's by default. */
  debug?: boolean;
  /**
   * With `"fixed"` (the default) the controllers of the fixed camera are mounted; with any other value (`"free"`, for example) they are not, and the
   * host brings its own through `canvasChildren`.
   */
  cameraMode?: "fixed" | (string & {});
  /**
   * A camera of your own instead of the engine's fixed one (drei's `<PerspectiveCamera makeDefault>`, for example, still or following someone): for
   * scenes with volume, without a painted background (`background: ""`). The set goes in `children`.
   */
  camera?: ReactNode;
  /** Three's shadows for the meshes of a scene with volume (`castShadow`, `receiveShadow`). Off by default. */
  shadows?: boolean;
  /** Editor/debug/input props for `PlayerRuntime`. */
  spriteRuntimeProps?: GameViewportSpriteRuntimeProps;
  /** An extra condition of the host for picking items up. It joins the generic ones (inventory closed and no visible bubble). `true` by default. */
  canPickupItems?: boolean;
  /** Extra content of the Canvas, outside the physics (a free camera, for example). */
  canvasChildren?: ReactNode;
  /** Extra content INSIDE the physics: doors and other solids (`usePhysics`), 3D objects, Rapier bodies. */
  children?: ReactNode;
  /** HTML over the canvas and under the curtain. */
  overlay?: ReactNode;
  /** Called once, when the assets of the character have loaded. */
  onSceneReady?: () => void;
  /** Called every time the image of the active background finishes loading. */
  onBackgroundReady?: () => void;
  /**
   * Playing without a mouse: each thing that can be touched has its button (Tab and Enter), and a screen reader reads the names, the exits, what is carried and whatever is said.
   * Nothing changes for the mouse or the finger. Off by default.
   */
  accessible?: boolean;
  /** Shows the name of everything that can be touched, for a key or a button of the game. */
  revealHotspots?: boolean;
  /**
   * Size of the game's text, for whoever needs it bigger: 1 (the default), 1.5… It changes the bubble, the verbs, the answers and the names; the
   * `overlay` inherits it if it measures in `em`. A bubble of your own reads it with `useTextScale`.
   */
  textScale?: number;
  /** Verb menu of the hotspots with several verbs. The package's `VerbMenu` by default. */
  verbMenu?: ComponentType<VerbMenuProps>;
  /** i18n key of the phrase of `hotspot:noAction`. A key of the engine by default. */
  noActionDialogKey?: string;
  /** List of choices of the conversations. The package's `DialogueChoices` by default. */
  dialogueChoices?: ComponentType<DialogueChoicesProps>;
  /**
   * Bubble of the player and the NPCs (its contract is `SpeechBubbleProps`). The package's `SpeechBubble` by default; a game with another style (text
   * over the head, for example) brings its own.
   */
  speechBubble?: ComponentType<SpeechBubbleProps>;
  /**
   * The characters' voices (`createSpeechVoice`): each phrase lasts as long as its recording, falls silent when skipped and stops with the pause. The
   * first touch in the game lets them play where the browser demands it.
   */
  voice?: SpeechVoice | null;
  /**
   * Quality of the light and the camera effects (ADR-0012). At `low`, no grain or chromatic aberration, and the layered focus at half resolution.
   * Without it, automatic (`autoLightingQuality`): `low` with a software renderer or on a touch device with little memory, `medium` if not;
   * `?lighting=` in the URL forces it. Without `lighting` or `camera.effects` it has no effect.
   */
  lightingQuality?: LightingQuality;
  /** Fills the screen or the host's container (which must have a height). */
  layout?: "fullscreen" | "container";
  /** `false`: no player (a cinematic that moves its own sprites, ADR-0022). On by default. */
  showPlayer?: boolean;
  /**
   * Resolution of the canvas (device pixels per CSS pixel). `[1, 2]` by default, like R3F. A pixel art game painted at an exact size passes the real
   * `devicePixelRatio`: with the limit of 2, a 3x phone would paint it at two thirds, and the scaling would put the pixels out of place.
   */
  dpr?: number | [number, number];
  /**
   * What it walks and collides with. By default `planarPhysics`, which downloads nothing; `rapierPhysics` (the entry `/physics`) for scenes with
   * bodies that fall and push each other. It does not change while the viewport is mounted.
   */
  physics?: PhysicsBackend;
  /** Keys that skip the phrase, like a click. By default, space and full stop; `[]`, none. */
  skipKeys?: readonly string[];
  /**
   * A studio over the game, for whoever makes it: `useStudioFromUrl` downloads it only when the address asks for it. Without it, nothing.
   */
  studio?: StudioModule | null;
  /**
   * Whether an agent (an AI, a test) can play on the page when the address asks for it: with `?agent`, `window.__pointclick` tells what is seen and what can be done, and does it; with `?seed=7`,
   * chance is the same every time. `false`, never. Whoever plays downloads nothing of it.
   */
  agent?: boolean;
  /** Colour of the curtain while a scene loads. By default, an almost black blue. */
  curtainColor?: string;
};

/**
 * It is mounted inside the Suspense of the runtime: once it reaches the DOM, useLoader has resolved every asset of the character. It calls onReady
 * only once.
 */
function SceneReadyReporter({ onReady }: { onReady: () => void }) {
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current(); }, []); // intentional: run once on mount
  return null;
}

const noop = () => {};
const SKIP_KEYS: readonly string[] = [" ", "."];

/** The view of the game: Canvas, scene, character, items and curtain. */
export function GameViewportView({
  controller,
  character: hostCharacter = PLACEHOLDER_CHARACTER,
  characters: hostCharacters,
  playerVariants,
  sceneAhead,
  debug = controller.debug,
  cameraMode = "fixed",
  camera: hostCamera,
  shadows = false,
  spriteRuntimeProps,
  canPickupItems = true,
  accessible = false,
  revealHotspots = false,
  textScale = 1,
  canvasChildren,
  children,
  overlay,
  dpr = [1, 2],
  onSceneReady = noop,
  onBackgroundReady,
  verbMenu: VerbMenuComponent = VerbMenu,
  noActionDialogKey,
  dialogueChoices: DialogueChoicesComponent = DialogueChoices,
  speechBubble,
  voice = null,
  lightingQuality: hostQuality,
  layout = "fullscreen",
  showPlayer = true,
  physics = planarPhysics,
  curtainColor = "#070d1f",
  skipKeys = SKIP_KEYS,
  studio: Studio,
  agent = true,
}: GameViewportViewProps) {
  // Automatic quality until the host sets it: decided when the WebGL context is created.
  const [autoQuality, setAutoQuality] = useState<LightingQuality>("medium");
  const shown = useStudioOverrides(), lightingQuality = shown.quality ?? hostQuality ?? autoQuality;
  useEffect(() => { const patch = overridesFromSearch(window.location.search); if (Object.keys(patch).length) setStudioOverrides(patch); }, []);
  const paused = usePauseStore((s) => s.paused), studioScene = useSceneStore((s) => s.sceneId);
  const { character, characters, solid } = useCast(hostCharacter, hostCharacters);
  // A scene with volume may bring its own camera and its own light.
  const view = useSceneStore((s) => s.scene.camera?.view), volume = useSceneStore((s) => Boolean(s.scene.camera?.view || s.scene.models?.length)) || solid, camera = hostCamera ?? (view && <SceneViewCamera view={view} />);
  const hotspotElements = useRef(new Map<string, HTMLElement>()), inputLocked = useInputLockStore((s) => s.inputLocked), talking = useDialogueStore((s) => s.activeDialogueId !== null);
  const {
    sceneBackground,
    sceneInteractions,
    playerPosition,
    draggedStack,
    scenePlacedItems,
    isInventoryOpen,
    speechText,
    speechVisible,
    speechTrigger,
    speechSpeaker,
    speechPersistent,
    onSpeechTypingDone,
    dialogue,
    dialogueChoicesVisible,
    fadeOverlayRef,
    handleBackgroundReady,
    handleSceneAssetsReady,
    resolveScene,
    handleRuntimeEvent,
    handleTransitionTriggered,
    handleBoundaryHit,
    hideSpeechBubble,
    handleInteractionInspect,
    handleInventoryDropHit,
    handleInventoryDropMiss,
    handleInventoryDropOnPlayer,
    handlePickupPlacedItem,
    handleItemInteract,
    showSpeechBubble,
    clearDrag,
  } = controller;

  // Loading ahead: the whole current scene before the curtain goes up and, in the background, its neighbours.
  useScenePreloader({ characters, player: character, playerVariants, sceneAhead, resolveScene, onReady: handleSceneAssetsReady });

  const backgroundReady = useCallback(() => {
    handleBackgroundReady();
    onBackgroundReady?.();
  }, [handleBackgroundReady, onBackgroundReady]);

  // Hotspots (NPCs too): click, verb menu and dropping items.
  const hotspotUi = useHotspotInteractions({ showSpeechBubble, clearDrag, noActionDialogKey });
  // Dropping on a hotspot must not also fire the global "miss" of the drop targets.
  const hotspotDropRef = useRef(false);
  const handleHotspotDrop = useCallback(
    (hotspot: Parameters<typeof hotspotUi.dropItem>[0], itemId: string) => {
      hotspotDropRef.current = true;
      setTimeout(() => { hotspotDropRef.current = false; }, 0);
      hotspotUi.dropItem(hotspot, itemId);
    },
    [hotspotUi.dropItem], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const handleDropMiss = useCallback(
    (...args: Parameters<typeof handleInventoryDropMiss>) => {
      if (hotspotDropRef.current) return;
      handleInventoryDropMiss(...args);
    },
    [handleInventoryDropMiss],
  );
  const draggedPayload: DraggedInventoryPayload | null = draggedStack
    ? { stack: draggedStack.stack, fromSlotIndex: draggedStack.fromSlotIndex }
    : null;

  // If a visible NPC is speaking, the bubble (and the talking pose) is theirs and not the player's.
  const visibleNpcs = useVisibleNpcs();
  const speakingNpcId = resolveSpeakingNpcId(visibleNpcs, speechSpeaker, speechVisible);
  const speechCharsPerSecond = spriteRuntimeProps?.speechCharsPerSecond ?? 28;

  // With an open bubble, a click or a tap in the game skips it (it completes the line or closes it) and does not reach the scene: nobody walks and
  // nothing is set off. It takes the whole gesture.
  const swallowGestureRef = useRef(false);
  const voiceRef = useRef(voice), unlockedRef = useRef<SpeechVoice | null>(null);
  voiceRef.current = voice;
  const findHotspot = useRef<FindHotspot | null>(null), activateRef = useRef(hotspotUi.activate), draggingRef = useRef(false);
  activateRef.current = hotspotUi.activate;
  draggingRef.current = draggedPayload !== null;
  const handleCanvasPointerDown = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    useInventoryUiStore.getState().close();
    if (voiceRef.current && unlockedRef.current !== voiceRef.current) { unlockedRef.current = voiceRef.current; voiceRef.current.player.unlock(); }
    swallowGestureRef.current = skipSpeech();
    // A finger misses small things: touching close by is touching them. Right on top, it goes the usual way.
    if (!swallowGestureRef.current && e.pointerType === "touch" && e.isPrimary && !draggingRef.current) {
      const near = findHotspot.current?.(e.clientX, e.clientY);
      if (near && (near.x !== e.clientX || near.y !== e.clientY)) { swallowGestureRef.current = true; activateRef.current(near.hotspot, { x: near.x, y: near.y }); }
    }
    if (swallowGestureRef.current) e.stopPropagation();
  }, []);
  const handleCanvasPointerUp = useCallback((e: { stopPropagation: () => void }) => {
    if (swallowGestureRef.current) e.stopPropagation();
  }, []);
  const handleCanvasClick = useCallback((e: { stopPropagation: () => void }) => {
    if (!swallowGestureRef.current) return;
    swallowGestureRef.current = false;
    e.stopPropagation();
  }, []);

  const scope = useGameScope(), rootRef = useRef<HTMLDivElement>(null);
  useAgentFromUrl(scope, handleTransitionTriggered, agent, Boolean(Studio));
  useLayoutEffect(() => claimEvents(rootRef.current!, scope), [scope]);
  // With answers in sight, those keys pick one (`useChoiceKeys`).
  const skipKeysRef = useRef(skipKeys);
  skipKeysRef.current = dialogueChoicesVisible ? [] : skipKeys;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !skipKeysRef.current.includes(e.key) || getPauseState().paused || !hasKeyboard(scope)) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (!hasSpeechSkip()) return;
      // A key held down does not run through the whole talk, or press the focused button.
      e.preventDefault();
      if (!e.repeat) skipSpeech();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scope]);

  return (
    <TextScaleContext.Provider value={textScale}>
    <div ref={rootRef} style={{ fontSize: textScale === 1 ? undefined : `${textScale}em`, position: layout === "fullscreen" ? "fixed" : "absolute", inset: 0, width: layout === "fullscreen" ? "100dvw" : "100%", height: layout === "fullscreen" ? "100dvh" : "100%", overflow: "hidden" }}>
      <Canvas
        gl={{ alpha: false, antialias: true, preserveDrawingBuffer: false }}
        dpr={dpr}
        // A scene with volume has shadows without the host having to know.
        shadows={shadows || (volume && !hostCamera && "percentage")}
        // While paused no frame runs: no physics, no walks, no animations. The last one stays painted.
        frameloop={paused ? "never" : "always"}
        // Size by offsetWidth/Height: inside a container scaled with CSS (the zoom of the scene editor) the canvas measures what its box does, not
        // what it takes on the screen after scaling.
        resize={{ offsetSize: true }}
        onPointerDownCapture={handleCanvasPointerDown}
        onPointerUpCapture={handleCanvasPointerUp}
        onClickCapture={handleCanvasClick}
        onCreated={(state) => {
          installSceneRayEvents(state);
          try {
            const glCtx = state.gl.getContext();
            setAutoQuality(autoLightingQuality(readQualityEnvironment(glCtx)));
            console.log("Three: renderer created", {
              contextAttributes: glCtx?.getContextAttributes?.(),
              version: glCtx?.getParameter?.(glCtx.VERSION),
              shadingLanguageVersion: glCtx?.getParameter?.(glCtx.SHADING_LANGUAGE_VERSION),
            });
            state.gl.setClearColor(0x0f0f10, 1);
            state.gl.clear();
          } catch (err) {
            console.error("Three: onCreated error", err);
          }
        }}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 1, background: "transparent", display: "block" }}
      >
        <GameContext.Provider value={scope}>
        {/*
         * Orthographic: a negative near plane does not change the picture, but it lets the player be seen in front of the camera (z > 25) down to the
         * lower edge of the view.
         */}
        {camera ?? <OrthographicCamera makeDefault position={CAMERA_POSITION} rotation={CAMERA_ROTATION} near={-20} far={120} />}
        {!camera && cameraMode === "fixed" && <CameraFitHeight desiredWorldHeight={WORLD_VIEW_HEIGHT} />}
        {volume && !hostCamera ? <SceneVolumeLights quality={lightingQuality} /> : <><ambientLight intensity={1.1} color="#8bc2ff" /><directionalLight position={[3, 9, 6]} intensity={1.5} color="#d8ecff" /></>}
        <SceneBackgroundPlane url={sceneBackground} onReady={backgroundReady} lightingQuality={lightingQuality} />
        {!camera && cameraMode === "fixed" && <CameraController />}
        {shown.cameraEffects && <CameraEffects quality={lightingQuality} />}
        <PixelArtCharacters />
        <GameCanvasControl />
        {shown.particles && <SceneParticleField quality={lightingQuality} />}
        {shown.weather && <WeatherOverlay quality={lightingQuality} />}
        {canvasChildren}
        {Studio?.Scene && <Studio.Scene sceneId={studioScene} />}
        <HotspotAim hotspots={hotspotUi.hotspots} find={findHotspot} />
        {(accessible || revealHotspots) && <HotspotProjector elements={hotspotElements} hotspots={hotspotUi.hotspots} />}
        <PhysicsContext.Provider value={physics}><SpeechVoiceContext.Provider value={voice}><TextScaleContext.Provider value={textScale}><physics.World>
          <Suspense fallback={null}>
            {showPlayer && <PlayerRuntime
              showDebugGround={false}
              showDebugWalls={false}
              wallToolMode="manual"
              wallPointResetSignal={0}
              speechCharsPerSecond={28}
              boundToView={!camera}
              {...spriteRuntimeProps}
              activeCharacter="Dave"
              character={character}
              debug={debug}
              speechText={speechText}
              speechVisible={speechVisible && speakingNpcId === null}
              speechTrigger={speechTrigger}
              onBoundaryHit={handleBoundaryHit}
              onSpeechDismiss={hideSpeechBubble}
              speechPersistent={speechPersistent}
              onSpeechTypingDone={onSpeechTypingDone}
              speechBubble={speechBubble}
              onRuntimeEvent={handleRuntimeEvent}
              lightingQuality={lightingQuality}
            />}
            <SceneReadyReporter onReady={onSceneReady} />
          </Suspense>
          <SceneNpcs
            npcs={visibleNpcs}
            characters={characters}
            speakingNpcId={speakingNpcId}
            speechText={speechText}
            speechTrigger={speechTrigger}
            speechCharsPerSecond={speechCharsPerSecond}
            onSpeechDismiss={hideSpeechBubble}
            speechPersistent={speechPersistent}
            onSpeechTypingDone={onSpeechTypingDone}
            debug={debug}
            lightingQuality={lightingQuality}
            speechBubble={speechBubble}
          />
          <SceneDropTargets
            targets={sceneInteractions}
            draggedStack={draggedPayload}
            onDropHit={handleInventoryDropHit}
            onDropMiss={handleDropMiss}
            onInspect={handleInteractionInspect}
            playerDropTarget={{
              position: playerPosition,
              onDrop: handleInventoryDropOnPlayer,
            }}
          />
          <SceneHotspots
            hotspots={hotspotUi.hotspots}
            draggedStack={draggedPayload}
            dropTargets={sceneInteractions}
            onActivate={hotspotUi.activate}
            onDropItem={handleHotspotDrop}
            debug={debug}
          />
          <PlacedSceneItems
            items={scenePlacedItems}
            onPickup={handlePickupPlacedItem}
            onInteract={handleItemInteract}
            canPickup={!isInventoryOpen && canPickupItems && !speechVisible}
            lightingQuality={lightingQuality}
          />
          <SceneModels />
          {solid && <PaintedShadow />}
          {children}
          <SceneTransitions
            debug={debug}
            onTransitionTriggered={handleTransitionTriggered}
          />
        </physics.World></TextScaleContext.Provider></SpeechVoiceContext.Provider></PhysicsContext.Provider>
        </GameContext.Provider>
      </Canvas>

      {(accessible || revealHotspots) && <HotspotButtons hotspots={hotspotUi.hotspots} elements={hotspotElements} reveal={revealHotspots} disabled={inputLocked || talking || paused} onActivate={hotspotUi.activate} onGo={handleTransitionTriggered} />}

      {overlay}
      {Studio?.Page && <Studio.Page sceneId={studioScene} />}

      {hotspotUi.menu && (
        <VerbMenuComponent
          hotspot={hotspotUi.menu.hotspot}
          verbs={hotspotUi.menu.verbs}
          position={hotspotUi.menu.position}
          labels={hotspotUi.labels}
          onSelect={hotspotUi.select}
          onClose={hotspotUi.closeMenu}
        />
      )}

      {dialogueChoicesVisible && (
        <DialogueChoicesComponent choices={dialogue.choices} onChoose={dialogue.choose} />
      )}

      {/* Curtain: always in the DOM, at opacity 0 at rest. It is switched on and off through a ref to avoid React's batching. */}
      {fadeOverlayRef && <div
        ref={fadeOverlayRef}
        data-curtain=""
        style={{
          position: layout === "fullscreen" ? "fixed" : "absolute",
          inset: 0,
          zIndex: 500,
          background: curtainColor,
          // Down on mounting: it goes up when the first scene is complete (see useGameViewportController). React does not touch these values again;
          // the curtain is then handled directly on the DOM.
          opacity: 1,
          pointerEvents: "all",
        }}
      />}
    </div>
    </TextScaleContext.Provider>
  );
}
