"use client";

import { Suspense, useCallback, useRef, useState, type ComponentProps, type ComponentType, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import { getPauseState, useDialogueStore, useInputLockStore, useInventoryUiStore, usePartyStore, usePauseStore } from "@pointclick-engine/engine-core";
import { useEffect, claimEvents, GameContext, hasKeyboard, useGameScope, useLayoutEffect } from "../game";

import { DialogueChoices, type DialogueChoicesProps } from "../components/DialogueChoices";
import { HotspotButtons, HotspotProjector } from "../components/HotspotButtons";
import { VerbMenu, type VerbMenuProps } from "../components/VerbMenu";
import { GameTouchSpriteRuntime } from "../GameTouchSpriteRuntime";
import { useHotspotInteractions } from "../hooks/useHotspotInteractions";
import type { DraggedInventoryPayload } from "../inventory/inventoryRuntimeTypes";
import { PlacedSceneItems } from "../inventory/PlacedSceneItems";
import { SceneDropTargets } from "../inventory/SceneDropTargets";
import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import { installSceneRayEvents } from "../scene/cameraRay";
import { autoLightingQuality, readQualityEnvironment } from "../lighting/autoQuality";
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
import { SceneNpcs, useVisibleNpcs } from "../scene/SceneNpcs";
import { resolveSpeakingNpcId } from "../scene/visibleNpcs";
import { SceneTransitions } from "../scene/SceneTransitions";
import type { CharacterDefinition } from "../sprite/character";
import { GameCanvasControl } from "./GameCanvasControl";
import type { GameViewportController } from "./useGameViewportController";
import { PLACEHOLDER_CHARACTER } from "../sprite/placeholder";
import { useScenePreloader, type SceneAhead } from "./useScenePreloader";

/**
 * Props de editor / depuracion / entrada que el host pasa a `GameTouchSpriteRuntime`.
 * Las que controla el viewport (personaje, bocadillo, eventos) no se pueden sobrescribir.
 */
export type GameViewportSpriteRuntimeProps = Partial<
  Omit<
    ComponentProps<typeof GameTouchSpriteRuntime>,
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
  /** Resultado de `useGameViewportController`. */
  controller: GameViewportController;
  /** Definicion del personaje. Por defecto, una figura provisional que no necesita archivos. */
  character?: CharacterDefinition;
  /** Personajes de los NPCs de la escena por `characterId` (ver `GameSceneNpc`). */
  characters?: Record<string, CharacterDefinition>;
  /** Otros aspectos que puede tomar el jugador en cada escena, para tenerlos listos (ver `useScenePreloader`). */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** Salas y sonidos que conviene adelantar desde cada escena y que no están escritos en ella (ver `useScenePreloader`). */
  sceneAhead?: (sceneId: string) => SceneAhead;
  /** Depuracion del sprite y de las zonas de transicion. Por defecto, la del controlador. */
  debug?: boolean;
  /**
   * Con `"fixed"` (por defecto) se montan los controladores de camara fija; con cualquier
   * otro valor (p. ej. `"free"`) no, y el host aporta la suya por `canvasChildren`.
   */
  cameraMode?: "fixed" | (string & {});
  /**
   * Una cámara propia en lugar de la fija del motor (por ejemplo, `<PerspectiveCamera makeDefault>` de drei, quieta o
   * que siga a alguien): para escenas con volumen, sin fondo pintado (`background: ""`). El decorado va en `children`.
   */
  camera?: ReactNode;
  /** Sombras de three para las mallas de una escena con volumen (`castShadow`, `receiveShadow`). Por defecto no. */
  shadows?: boolean;
  /** Props de editor/depuracion/entrada para `GameTouchSpriteRuntime`. */
  spriteRuntimeProps?: GameViewportSpriteRuntimeProps;
  /**
   * Condicion extra del host para recoger items. Se suma a las genericas
   * (inventario cerrado y sin bocadillo visible). Por defecto `true`.
   */
  canPickupItems?: boolean;
  /** Contenido extra del Canvas fuera de la física (p. ej. una camara libre). */
  canvasChildren?: ReactNode;
  /** Contenido extra DENTRO de la física: puertas y otros sólidos (`usePhysics`), objetos 3D, cuerpos de Rapier. */
  children?: ReactNode;
  /** HTML por encima del canvas y por debajo de la cortina de fundido. */
  overlay?: ReactNode;
  /** Se llama una vez cuando los assets del personaje han resuelto. */
  onSceneReady?: () => void;
  /** Se llama cada vez que termina de cargar la imagen del fondo activo. */
  onBackgroundReady?: () => void;
  /**
   * Jugar sin ratón: cada cosa que se puede tocar tiene su botón (Tab e Intro), y un lector de pantalla lee los nombres y lo que se dice.
   * No cambia nada para el ratón ni el dedo. Por defecto no.
   */
  accessible?: boolean;
  /** Enseña el nombre de todo lo que se puede tocar, para una tecla o un botón del juego. */
  revealHotspots?: boolean;
  /**
   * Tamaño de la letra del juego, para quien la necesita mayor: 1 (por defecto), 1.5… Cambia el bocadillo, los verbos, las respuestas y
   * los nombres; el `overlay` la hereda si mide en `em`. Un bocadillo propio la lee con `useTextScale`.
   */
  textScale?: number;
  /** Menu de verbos de los hotspots con varios verbos. Por defecto, `VerbMenu` del paquete. */
  verbMenu?: ComponentType<VerbMenuProps>;
  /** Clave de i18n de la frase de `hotspot:noAction`. Por defecto, una clave del motor. */
  noActionDialogKey?: string;
  /** Lista de opciones de las conversaciones. Por defecto, `DialogueChoices` del paquete. */
  dialogueChoices?: ComponentType<DialogueChoicesProps>;
  /**
   * Bocadillo del jugador y de los NPCs (contrato en `SpeechBubbleProps`). Por defecto, `SpeechBubble`
   * del paquete; un juego con otro estilo (texto sobre la cabeza, por ejemplo) da el suyo.
   */
  speechBubble?: ComponentType<SpeechBubbleProps>;
  /**
   * Voces de los personajes (`createSpeechVoice`): cada frase dura lo que su grabación, se calla al saltarla y se detiene en la
   * pausa. El primer toque en el juego las deja sonar donde el navegador lo exige.
   */
  voice?: SpeechVoice | null;
  /**
   * Calidad de la luz y de los efectos de camara (ADR-0012). Luces: `low` 2, `medium` 4, `high` 8.
   * En `low`, sin grano ni aberracion cromatica, y el foco por capas a media resolucion. Sin
   * ella, automatica (`autoLightingQuality`): `low` con un renderer de software o en un
   * dispositivo tactil con poca memoria, `medium` si no; `?lighting=` en la URL la fuerza. Sin
   * `lighting` ni `camera.effects` no tiene efecto.
   */
  lightingQuality?: LightingQuality;
  /** Llena la pantalla o el contenedor del host (que debe tener una altura definida). */
  layout?: "fullscreen" | "container";
  /** `false`: sin jugador (una cinemática que mueve sus propios sprites, ADR-0022). Por defecto sí. */
  showPlayer?: boolean;
  /**
   * Resolución del canvas (píxeles de dispositivo por píxel CSS). Por defecto `[1, 2]`, como R3F. Un juego de pixel
   * art que se pinta a un tamaño exacto pasa el `devicePixelRatio` real: con el tope de 2, un móvil de 3x lo pintaría
   * a dos tercios y el escalado descuadraría los píxeles.
   */
  dpr?: number | [number, number];
  /**
   * Con qué anda y choca. Por defecto `planarPhysics`, que no descarga nada; `rapierPhysics` (entrada `/physics`) para
   * escenas con cuerpos que caen y se empujan. No se cambia con el visor montado.
   */
  physics?: PhysicsBackend;
  /** Teclas que pasan la frase, como un clic. Por defecto, espacio y punto; `[]`, ninguna. */
  skipKeys?: readonly string[];
  /** Color de la cortina mientras carga una escena. Por defecto, azul casi negro. */
  curtainColor?: string;
};

/**
 * Se monta dentro del Suspense del runtime: cuando llega al DOM significa que
 * useLoader ha resuelto todos los assets del personaje. Llama onReady una sola vez.
 */
function SceneReadyReporter({ onReady }: { onReady: () => void }) {
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current(); }, []); // intentional: run once on mount
  return null;
}

const noop = () => {};
const SKIP_KEYS: readonly string[] = [" ", "."];

/** Vista presentacional del juego: Canvas, escena, personaje, items y cortina de fundido. */
export function GameViewportView({
  controller,
  character: hostCharacter = PLACEHOLDER_CHARACTER,
  characters,
  playerVariants,
  sceneAhead,
  debug = controller.debug,
  cameraMode = "fixed",
  camera,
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
}: GameViewportViewProps) {
  // Calidad automatica (20.11) hasta que el host la fije: se decide al crear el contexto WebGL.
  const [autoQuality, setAutoQuality] = useState<LightingQuality>("medium");
  const lightingQuality = hostQuality ?? autoQuality;
  const paused = usePauseStore((s) => s.paused);
  // Con varios personajes jugables, el que se maneja (`act.playAs`).
  const playing = usePartyStore((s) => s.active), character = (playing !== null && characters?.[playing]) || hostCharacter;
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

  // Precarga: la escena actual entera antes de levantar la cortina y, en segundo plano, las vecinas.
  useScenePreloader({ characters, player: character, playerVariants, sceneAhead, resolveScene, onReady: handleSceneAssetsReady });

  const backgroundReady = useCallback(() => {
    handleBackgroundReady();
    onBackgroundReady?.();
  }, [handleBackgroundReady, onBackgroundReady]);

  // Hotspots (y NPCs proyectados): click, menu de verbos y suelta de items.
  const hotspotUi = useHotspotInteractions({ showSpeechBubble, clearDrag, noActionDialogKey });
  // La suelta sobre un hotspot no debe disparar ademas el "miss" global de las dianas.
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

  // Si habla un NPC visible, el bocadillo (y el gesto de hablar) es suyo y no del jugador.
  const visibleNpcs = useVisibleNpcs();
  const speakingNpcId = resolveSpeakingNpcId(visibleNpcs, speechSpeaker, speechVisible);
  const speechCharsPerSecond = spriteRuntimeProps?.speechCharsPerSecond ?? 28;

  // Con un bocadillo abierto, un click o un toque en el juego lo salta (completa la linea o
  // la cierra) y no llega a la escena: ni anda ni activa nada. Se traga el gesto entero.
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
    // Un dedo no acierta en algo pequeño: tocar cerca es tocarlo. Justo encima, sigue el camino de siempre.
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
  useLayoutEffect(() => claimEvents(rootRef.current!, scope), [scope]);
  // Con respuestas a la vista, esas teclas eligen (`useChoiceKeys`).
  const skipKeysRef = useRef(skipKeys);
  skipKeysRef.current = dialogueChoicesVisible ? [] : skipKeys;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !skipKeysRef.current.includes(e.key) || getPauseState().paused || !hasKeyboard(scope)) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (!hasSpeechSkip()) return;
      // La tecla mantenida no se come la charla entera, ni pulsa el botón que tenga el foco.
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
        shadows={shadows}
        // En pausa no corre ningún fotograma: ni física, ni paseos, ni animaciones. Queda pintado el último.
        frameloop={paused ? "never" : "always"}
        // Tamaño por offsetWidth/Height: dentro de un contenedor escalado con CSS (el zoom del editor de escenas)
        // el canvas mide lo que mide su caja, no lo que ocupa en pantalla tras la escala.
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
        {/* Ortografica: el plano cercano negativo no cambia la imagen, pero deja ver al jugador
            por delante de la camara (z > 25) hasta el borde inferior de la vista. */}
        {camera ?? <OrthographicCamera makeDefault position={CAMERA_POSITION} rotation={CAMERA_ROTATION} near={-20} far={120} />}
        {!camera && cameraMode === "fixed" && <CameraFitHeight desiredWorldHeight={WORLD_VIEW_HEIGHT} />}
        <ambientLight intensity={1.1} color="#8bc2ff" />
        <directionalLight position={[3, 9, 6]} intensity={1.5} color="#d8ecff" />
        <SceneBackgroundPlane url={sceneBackground} onReady={backgroundReady} lightingQuality={lightingQuality} />
        {!camera && cameraMode === "fixed" && <CameraController />}
        <CameraEffects quality={lightingQuality} />
        <PixelArtCharacters />
        <GameCanvasControl />
        <SceneParticleField quality={lightingQuality} />
        <WeatherOverlay quality={lightingQuality} />
        {canvasChildren}
        <HotspotAim hotspots={hotspotUi.hotspots} find={findHotspot} />
        {(accessible || revealHotspots) && <HotspotProjector elements={hotspotElements} hotspots={hotspotUi.hotspots} />}
        <PhysicsContext.Provider value={physics}><SpeechVoiceContext.Provider value={voice}><TextScaleContext.Provider value={textScale}><physics.World>
          <Suspense fallback={null}>
            {showPlayer && <GameTouchSpriteRuntime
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
          {children}
          <SceneTransitions
            debug={debug}
            onTransitionTriggered={handleTransitionTriggered}
          />
        </physics.World></TextScaleContext.Provider></SpeechVoiceContext.Provider></PhysicsContext.Provider>
        </GameContext.Provider>
      </Canvas>

      {(accessible || revealHotspots) && <HotspotButtons hotspots={hotspotUi.hotspots} elements={hotspotElements} reveal={revealHotspots} disabled={inputLocked || talking || paused} onActivate={hotspotUi.activate} />}

      {overlay}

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

      {/* Cortina de transición: siempre en DOM, opacidad 0 en reposo.
          Se activa/desactiva via ref para evitar el batching de React. */}
      {fadeOverlayRef && <div
        ref={fadeOverlayRef}
        data-curtain=""
        style={{
          position: layout === "fullscreen" ? "fixed" : "absolute",
          inset: 0,
          zIndex: 500,
          background: curtainColor,
          // Bajada al montar: sube cuando la escena inicial está entera (ver useGameViewportController). React no
          // vuelve a tocar estos valores; la cortina se maneja después directamente sobre el DOM.
          opacity: 1,
          pointerEvents: "all",
        }}
      />}
    </div>
    </TextScaleContext.Provider>
  );
}
