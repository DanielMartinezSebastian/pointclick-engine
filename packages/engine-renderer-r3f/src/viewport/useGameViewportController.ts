"use client";

import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import {
  getGameRuntime,
  useDialogStore,
  useDialogueStore,
  useSceneStore,
  type GameScene,
  type GameSceneTransition,
  type InventoryRuleContext,
  type PlacedSceneItem,
  type RuntimeEvent,
  type RuntimeEventHandler,
} from "@pointclick-engine/engine-core";
import { bindGame,
  legacyRuntimeEventToGameEvent,
  getCurtainState,
  useCurtainStore,
} from "@pointclick-engine/engine-core/advanced";
import { boundTo, useEffect, useGameScope } from "../game";

import { resolveSpeechDismiss, shouldHoldBubble, shouldShowChoices } from "../hooks/dialogueLogic";
import { useDialogue } from "../hooks/useDialogue";
import {
  attachAudioSystem,
  type AttachAudioSystemOpts,
  type MinimalRuntime,
} from "../hooks/attachAudioSystem";
import {
  useInventoryRuntime,
  type SceneEnterApi,
} from "../hooks/useInventoryRuntime";
import {
  resolveSceneFromRuntime,
  useSceneRuntime,
  type SceneProgressStorage,
} from "../hooks/useSceneRuntime";
import { useTransitionSystem, type CanLeaveScene } from "../hooks/useTransitionSystem";
import type { GetInitialPlacedItems } from "../inventory/seedScene";
import { copyGameFrame, gameCanvasFits, gameCanvasRect } from "./GameCanvasControl";

/** Tope de la cortina de cambio de escena: sube aunque algo no haya cargado. */
const CURTAIN_MAX_MS = 6000;
/** Lo que tarda en levantarse la cortina de siempre. */
const LIFT_MS = 450;
/** Fotogramas que se esperan con todo cargado, y como mucho hasta que el lienzo toma el tamaño de la sala. */
const SETTLE_FRAMES = 3, CANVAS_FRAMES = 60;
const settleFrames = (left: number, then: () => void): void => { if (left > 0) requestAnimationFrame(bindGame(() => settleFrames(left - 1, then))); else then(); };

const EMPTY_TRANSITIONS: GameSceneTransition[] = [];

// Runtime nulo: sin runtime el audio no recibe eventos.
const NOOP_RUNTIME: MinimalRuntime = { on: () => () => {} };

/** Filtro por defecto: un item colocado pertenece a la escena que dice su `sceneId`. */
const defaultFilterPlacedItems = (item: PlacedSceneItem, sceneId: string): boolean =>
  item.sceneId === sceneId;

/** Audio opcional: sin esta opcion el viewport no suena. */
export type GameViewportAudioOptions = Omit<AttachAudioSystemOpts, "runtime" | "scenes"> & {
  scenes?: Record<string, GameScene>;
};

export type GameViewportControllerOptions = {
  /** Runtime que alimenta el audio. Por defecto, el runtime activo (`getGameRuntime()`). */
  runtime?: MinimalRuntime | null;
  /** Escena a sembrar si no hay una guardada. */
  initialSceneId?: string;
  /** Persistencia del id de escena. Sin ella no se guarda. */
  storage?: SceneProgressStorage;
  /** Resuelve la escena completa por id. Por defecto, el registro del runtime. */
  resolveScene?: (id: string) => GameScene | null;
  /** Regla del juego para permitir o bloquear la salida de una escena. */
  canLeaveScene?: CanLeaveScene;
  /** Texto de una clave de dialogo. Por defecto, el `getRandomPhrase` del core. */
  getPhrase?: (key: string) => string;
  /** Items iniciales de cada escena (ver `useInventoryRuntime`). */
  getInitialPlacedItems?: GetInitialPlacedItems;
  /** Se llama al entrar en una escena (p. ej. un dialogo de bienvenida). */
  onSceneEnter?: (sceneId: string, api: SceneEnterApi) => void;
  /** Contexto de reglas de items. Por defecto, el registro del runtime activo. */
  itemContext?: InventoryRuleContext;
  /** Audio por puerto. Sin esta opcion no hay audio. */
  audio?: GameViewportAudioOptions;
  /** Callback legacy del contrato v1; ademas cada evento se reenvia al bus. */
  onRuntimeEvent?: RuntimeEventHandler;
  /** Que items colocados se pintan en la escena actual. Por defecto `item.sceneId === sceneId`. */
  filterPlacedItems?: (item: PlacedSceneItem, sceneId: string) => boolean;
  /**
   * Arranca el guardado automatico de inventario e items colocados. Se llama una vez
   * al montar, justo antes de los efectos del inventario; devuelve su limpieza.
   */
  startPersistence?: () => void | (() => void);
  /**
   * Al cambiar de escena, en vez de un fundido con el color de la cortina, se queda a la vista el último fotograma de la
   * que se deja hasta que la nueva esté entera, y se corta a ella.
   */
  holdFrame?: boolean;
  /**
   * El elemento que hace de telón entre escenas, si no basta con tapar el juego: uno que cubra también lo que el host pinta encima (textos,
   * créditos). El motor maneja su opacidad y pone dentro el último fotograma en su sitio; el color y el tamaño son suyos. Ha de recortar lo
   * que se salga. Por defecto, uno propio sobre el juego.
   */
  curtain?: RefObject<HTMLElement | null>;
  /** Registra los eventos de runtime en consola. */
  debug?: boolean;
};

/**
 * Hook sin JSX que ejecuta los hooks genericos del juego y devuelve todo lo que la
 * vista (`GameViewportView`) y la UI del host necesitan. El orden de los hooks es
 * deliberado: el audio va ANTES de la siembra de escena (los efectos de un mismo
 * componente corren en orden de declaracion y el de la escena inicial emite
 * `scene:changed`: el audio ya tiene que estar suscrito).
 */
export function useGameViewportController(options: GameViewportControllerOptions = {}) {
  const {
    runtime,
    initialSceneId,
    storage,
    resolveScene,
    canLeaveScene,
    getPhrase,
    getInitialPlacedItems,
    onSceneEnter,
    itemContext,
    audio,
    onRuntimeEvent,
    filterPlacedItems = defaultFilterPlacedItems,
    startPersistence,
    holdFrame = false,
    curtain,
    debug = false,
  } = options;

  const scope = useGameScope();
  // Sin esto leería el estado de otro juego, y el fallo se vería lejos de aquí.
  if (runtime?.scope && runtime.scope !== scope) throw new Error("[useGameViewportController] un juego aislado (`isolated`) necesita `<GameProvider runtime={runtime}>` por encima de quien usa este hook");

  const baseRuntimeEvent = useCallback((event: RuntimeEvent) => {
    // Legacy callback (backwards compat)
    onRuntimeEvent?.(event);
    // Also emit to the bidirectional event bus (Phase 4)
    const gameEvent = legacyRuntimeEventToGameEvent(event);
    getGameRuntime()?.emit(gameEvent);
    if (!debug) return;
    console.debug("[runtime-event]", event);
  }, [onRuntimeEvent, debug]);

  // IMPORTANTE: antes de useSceneRuntime (ver comentario del hook).
  const audioRuntime = runtime ?? getGameRuntime() ?? NOOP_RUNTIME;
  useEffect(() => {
    if (!audio) return;
    return attachAudioSystem({ ...audio, scenes: audio.scenes ?? {}, runtime: audioRuntime });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioRuntime, audio?.port, audio?.settingsStore]);

  const {
    sceneId,
    sceneBackground,
    storeSetScene,
    sceneInteractions,
    requestRespawn,
    playerPosition,
    scenePlayerSpawn,
    updateInteraction,
    resetInteractionsFromSceneConfig,
  } = useSceneRuntime({ initialSceneId, storage, resolveScene });

  // ── Cortina de fundido para transiciones de escena ───────────────────────
  // El div esta siempre en el DOM. Se manipula directamente (sin estado de React)
  // para que la cortina caiga de forma sincrona antes de cualquier re-render con
  // los datos de la escena nueva (sin fondo).
  const fadeOverlayRef = useRef<HTMLDivElement>(null);
  // La cortina se levanta cuando la escena está entera: su fondo pintado y todas sus imágenes descargadas y
  // decodificadas (`handleSceneAssetsReady`, de `useScenePreloader`). Empieza bajada (carga inicial) y baja en cada
  // cambio de escena, venga de una transición o de un guion. Si algo se atasca, sube igualmente a los
  // CURTAIN_MAX_MS.
  const readyRef = useRef({ background: false, assets: false });
  const curtainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const holdFrameRef = useRef(holdFrame);
  holdFrameRef.current = holdFrame;

  const curtainRef = curtain ?? (fadeOverlayRef as RefObject<HTMLElement | null>);
  /** Baja la cortina en `ms`: con el último fotograma (`hold`) o con su color. Si ya estaba bajada, conserva lo que tuviera. */
  const lowerCurtain = useCallback((hold: boolean, ms: number) => {
    const el = curtainRef.current;
    if (!el) return;
    if (el.style.opacity !== "1") {
      for (const old of el.querySelectorAll("canvas")) old.remove();
      const still = hold ? document.createElement("canvas") : null, at = gameCanvasRect();
      if (still && at && copyGameFrame(still)) {
        // La cortina puede ser mayor que el juego, y estar dentro de algo ampliado.
        const box = el.getBoundingClientRect(), zoom = box.width / (el.offsetWidth || 1) || 1;
        still.style.cssText = `position:absolute;left:${(at.x - box.x) / zoom}px;top:${(at.y - box.y) / zoom}px;width:${at.width / zoom}px;height:${at.height / zoom}px;max-width:none;image-rendering:pixelated`;
        el.appendChild(still);
      }
    }
    // Force layout flush so the transition triggers on the next style change.
    if (ms) el.getBoundingClientRect();
    el.style.transition = ms ? `opacity ${ms}ms linear` : "none";
    el.style.opacity = "1";
    el.style.pointerEvents = "all";
  }, [curtainRef]);

  const liftCurtain = useCallback(() => {
    const { phase, kind, ms, settle } = getCurtainState();
    // La lleva un guion: se levanta cuando él diga.
    if (phase === "closing" || phase === "closed") return;
    if (curtainTimerRef.current) clearTimeout(curtainTimerRef.current);
    curtainTimerRef.current = null;
    const el = curtainRef.current, scripted = phase === "opening", took = scripted ? (kind === "cut" ? 0 : ms) : LIFT_MS;
    if (el?.style.opacity === "1") {
      el.getBoundingClientRect();
      el.style.transition = scripted ? (took ? `opacity ${took}ms linear` : "none") : el.querySelector("canvas") ? "none" : `opacity ${took}ms ease`;
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
    }
    if (scripted) { if (took) setTimeout(bindGame(settle), took); else settle(); }
  }, [curtainRef]);

  const tryLiftCurtain = useCallback(() => {
    const ready = readyRef.current;
    const background = ready.background || !useSceneStore.getState().scene.background;
    if (!background || !ready.assets) return;
    // Las texturas ya cargadas se asignan a sus mallas en el fotograma siguiente; y si la sala tiene otro tamaño, el lienzo tarda en tomarlo.
    let left = CANVAS_FRAMES;
    const wait = () => { if (left-- > 0 && !gameCanvasFits()) requestAnimationFrame(bindGame(wait)); else settleFrames(SETTLE_FRAMES, liftCurtain); };
    wait();
  }, [liftCurtain]);

  const handleBeforeSceneChange = useCallback(() => {
    readyRef.current = { background: false, assets: false };
    // Detrás del telón de un guion no hay que bajar otro.
    if (getCurtainState().phase !== "open") return;
    lowerCurtain(holdFrameRef.current, 0);
    if (curtainTimerRef.current) clearTimeout(curtainTimerRef.current);
    curtainTimerRef.current = setTimeout(bindGame(liftCurtain), CURTAIN_MAX_MS);
  }, [liftCurtain, lowerCurtain]);

  // El telón de los guiones (`act.cover` y `act.uncover`).
  useEffect(() => {
    getCurtainState().attach(true);
    const off = useCurtainStore.subscribe((now, before) => {
      if (now.phase === before.phase) return;
      if (now.phase === "closing") {
        const cut = now.kind === "cut";
        if (curtainTimerRef.current) clearTimeout(curtainTimerRef.current);
        lowerCurtain(cut, cut ? 0 : now.ms);
        setTimeout(bindGame(() => getCurtainState().settle()), cut ? 0 : now.ms);
      } else if (now.phase === "opening") {
        curtainTimerRef.current = setTimeout(bindGame(liftCurtain), CURTAIN_MAX_MS);
        tryLiftCurtain();
      }
    });
    return () => { off(); getCurtainState().attach(false); };
  }, [liftCurtain, lowerCurtain, tryLiftCurtain]);

  // Cambios de escena que no pasan por el sistema de transiciones (`act.changeScene` de un guion): también bajan la
  // cortina, de forma síncrona, antes del render con la escena nueva.
  // Entre escenas del mismo dibujo (`curtainGroup`), sin cortina: es la misma sala.
  useEffect(() => useSceneStore.subscribe((state, prev) => {
    if (!prev.sceneId || state.sceneId === prev.sceneId) return;
    const group = state.scene.curtainGroup;
    if (group && group === prev.scene.curtainGroup) return;
    handleBeforeSceneChange();
  }), [handleBeforeSceneChange]);
  // Carga inicial: la cortina empieza bajada (ver el estilo del div en GameViewportView).
  useEffect(() => {
    if (curtain?.current) lowerCurtain(false, 0);
    curtainTimerRef.current = setTimeout(bindGame(liftCurtain), CURTAIN_MAX_MS);
    return () => { if (curtainTimerRef.current) clearTimeout(curtainTimerRef.current); };
  }, [liftCurtain, lowerCurtain, curtain]);

  const handleBackgroundReady = useCallback(() => {
    readyRef.current.background = true;
    tryLiftCurtain();
  }, [tryLiftCurtain]);

  /** Todas las imágenes de `readySceneId` listas (`useScenePreloader`). */
  const handleSceneAssetsReady = useCallback((readySceneId: string) => {
    if (readySceneId !== useSceneStore.getState().sceneId) return;
    readyRef.current.assets = true;
    tryLiftCurtain();
  }, [tryLiftCurtain]);

  const { handleTransitionTriggered, wrapRuntimeEventForTransitions } = useTransitionSystem({
    onBeforeChange: handleBeforeSceneChange,
    resolveScene,
    canLeaveScene,
  });

  // Cadena: base (callback del host + bus) -> comprobacion de transiciones por item.
  const handleRuntimeEvent = useMemo(
    () => wrapRuntimeEventForTransitions(baseRuntimeEvent),
    [wrapRuntimeEventForTransitions, baseRuntimeEvent],
  );

  // El estado del dialogo vive en el core (tambien escribible via dialog:trigger / dialog:dismiss)
  const speechText = useDialogStore((s) => s.text);
  const speechVisible = useDialogStore((s) => s.visible);
  const speechTrigger = useDialogStore((s) => s.triggerCount);
  const speechSpeaker = useDialogStore((s) => s.speaker);

  // Conversaciones con opciones: la linea queda en el bocadillo hasta elegir; las opciones
  // salen al terminar de escribirse. Sin conversacion activa nada de esto cambia nada.
  const dialogue = useDialogue();
  const lineKey = useDialogueStore((s) => s.lineKey);
  const [typedTrigger, setTypedTrigger] = useState(-1);
  const dialogueChoicesVisible = shouldShowChoices({
    active: dialogue.active,
    choiceCount: dialogue.choices.length,
    hasLine: lineKey !== undefined,
    typedTrigger,
    triggerCount: speechTrigger,
  });
  const speechPersistent = shouldHoldBubble(dialogue.active, dialogue.choices.length);
  const dialogueRef = useRef(dialogue);
  dialogueRef.current = dialogue;

  const sceneTransitions = useSceneStore((s) => s.scene.transitions ?? EMPTY_TRANSITIONS);

  // Guardado automatico del host. Va ANTES del hook del inventario: sus efectos
  // (siembra, bienvenida) corren despues.
  useEffect(() => startPersistence?.(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const inventory = useInventoryRuntime({
    sceneId,
    sceneInteractions,
    playerPosition,
    onRuntimeEvent: handleRuntimeEvent,
    getPhrase,
    getInitialPlacedItems,
    onSceneEnter,
    itemContext,
  });

  // Cierre del bocadillo: con conversacion activa se avanza por `dialogue:advance` (el core
  // emite `dialog:dismissed` y pasa al siguiente nodo); si no, se oculta como siempre.
  const { hideSpeechBubble: hideBubbleOnly } = inventory;
  const handleSpeechDismiss = useCallback(() => {
    if (resolveSpeechDismiss(dialogueRef.current.active) === "advance") dialogueRef.current.advance();
    // Sin conversacion se cierra con el comando `dialog:dismiss`, que emite `dialog:dismissed`:
    // una accion `say` de un guion espera ese evento y sin el se quedaria colgada.
    else if (getGameRuntime()) getGameRuntime()!.executeCommand({ type: "dialog:dismiss" });
    else hideBubbleOnly();
  }, [hideBubbleOnly]);

  // Items colocados que se pintan en la escena actual.
  const scenePlacedItems = inventory.placedItems.filter((item) => filterPlacedItems(item, sceneId));

  return boundTo(scope, {
    debug,
    // Escena
    sceneId,
    sceneBackground,
    storeSetScene,
    sceneInteractions,
    sceneTransitions,
    requestRespawn,
    playerPosition,
    scenePlayerSpawn,
    updateInteraction,
    resetInteractionsFromSceneConfig,
    // Inventario, arrastre, items colocados y bocadillo
    ...inventory,
    scenePlacedItems,
    speechText,
    speechVisible,
    speechTrigger,
    speechSpeaker,
    // Cierre del bocadillo (sustituye al de `...inventory`)
    hideSpeechBubble: handleSpeechDismiss,
    // Conversaciones
    dialogue,
    dialogueChoicesVisible,
    speechPersistent,
    onSpeechTypingDone: setTypedTrigger,
    // Eventos y transiciones
    handleRuntimeEvent,
    handleTransitionTriggered,
    // Cortina de fundido
    /** `null` si el telón lo pone el host. */
    fadeOverlayRef: curtain ? null : fadeOverlayRef,
    handleBackgroundReady,
    handleSceneAssetsReady,
    resolveScene: resolveScene ?? resolveSceneFromRuntime,
  });
}

export type GameViewportController = ReturnType<typeof useGameViewportController>;
