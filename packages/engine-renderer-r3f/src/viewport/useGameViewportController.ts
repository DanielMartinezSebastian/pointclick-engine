"use client";

import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import {
  getGameRuntime,
  useSpeechStore,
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

/** Limit of the curtain on a change of scene: it goes up even if something has not loaded. */
const CURTAIN_MAX_MS = 6000;
/** How long the usual curtain takes to go up. */
const LIFT_MS = 450;
/** Frames to wait with everything loaded, and at most until the canvas takes the size of the room. */
const SETTLE_FRAMES = 3, CANVAS_FRAMES = 60;
const settleFrames = (left: number, then: () => void): void => { if (left > 0) requestAnimationFrame(bindGame(() => settleFrames(left - 1, then))); else then(); };

const EMPTY_TRANSITIONS: GameSceneTransition[] = [];

// Null runtime: without a runtime the audio gets no events.
const NOOP_RUNTIME: MinimalRuntime = { on: () => () => {} };

/** Default filter: a placed item belongs to the scene its `sceneId` says. */
const defaultFilterPlacedItems = (item: PlacedSceneItem, sceneId: string): boolean =>
  item.sceneId === sceneId;

/** Optional audio: without this option the viewport makes no sound. */
export type GameViewportAudioOptions = Omit<AttachAudioSystemOpts, "runtime" | "scenes"> & {
  scenes?: Record<string, GameScene>;
};

export type GameViewportControllerOptions = {
  /** Runtime that feeds the audio. By default, the active runtime (`getGameRuntime()`). */
  runtime?: MinimalRuntime | null;
  /** Scene to start with if there is no stored one. */
  initialSceneId?: string;
  /** Keeps the id of the scene. Without it, it is not stored. */
  storage?: SceneProgressStorage;
  /** Finds the complete scene by id. By default, the registry of the runtime. */
  resolveScene?: (id: string) => GameScene | null;
  /** Rule of the game that allows or blocks leaving a scene. */
  canLeaveScene?: CanLeaveScene;
  /** Text of a key. By default, the core's `getRandomPhrase`. */
  getPhrase?: (key: string) => string;
  /** Initial items of each scene (see `useInventoryRuntime`). */
  getInitialPlacedItems?: GetInitialPlacedItems;
  /** Called on entering a scene (a welcome line, for example). */
  onSceneEnter?: (sceneId: string, api: SceneEnterApi) => void;
  /** Context of the item rules. By default, the registry of the active runtime. */
  itemContext?: InventoryRuleContext;
  /** Audio through a port. Without this option there is no audio. */
  audio?: GameViewportAudioOptions;
  /** @deprecated Use `runtime.on(type, …)`, which has every event. It goes in 1.0. */
  onRuntimeEvent?: RuntimeEventHandler;
  /** Which placed items are painted in the current scene. `item.sceneId === sceneId` by default. */
  filterPlacedItems?: (item: PlacedSceneItem, sceneId: string) => boolean;
  /**
   * Starts keeping the inventory and the placed items automatically. Called once on mounting, right before the effects of the inventory; returns its
   * clean-up.
   */
  startPersistence?: () => void | (() => void);
  /**
   * On changing scene, instead of fading with the colour of the curtain, the last frame of the one left behind stays in sight until the new one is
   * complete, and it cuts to it.
   */
  holdFrame?: boolean;
  /**
   * The element that works as the curtain between scenes, if covering the game is not enough: one that also covers what the host paints on top
   * (texts, credits). The engine handles its opacity and puts the last frame inside, in its place; the colour and the size are its own. It has to cut
   * whatever sticks out. By default, one of the engine's over the game.
   */
  curtain?: RefObject<HTMLElement | null>;
  /** Logs the runtime events on the console. */
  debug?: boolean;
};

/**
 * Hook without JSX that runs the generic hooks of the game and returns everything the view (`GameViewportView`) and the host's UI need. The order of
 * the hooks is deliberate: the audio goes BEFORE the first scene is set (the effects of a component run in the order they are declared, and that of
 * the first scene emits `scene:changed`: the audio has to be subscribed by then).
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
  // Without this it would read the state of another game, and the failure would show far from here.
  if (runtime?.scope && runtime.scope !== scope) throw new Error("[useGameViewportController] an isolated game (`isolated`) needs `<GameProvider runtime={runtime}>` above whoever uses this hook");

  const baseRuntimeEvent = useCallback((event: RuntimeEvent) => {
    // Legacy callback (backwards compat)
    onRuntimeEvent?.(event);
    // Also emit to the bidirectional event bus (Phase 4)
    const gameEvent = legacyRuntimeEventToGameEvent(event);
    getGameRuntime()?.emit(gameEvent);
    if (!debug) return;
    console.debug("[runtime-event]", event);
  }, [onRuntimeEvent, debug]);

  // IMPORTANT: before useSceneRuntime (see the comment of the hook).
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

  // ── Curtain between scenes ───────────────────────────────────────────────
  // The div is always in the DOM. It is handled directly (without React state) so that the curtain falls synchronously, before any render with the
  // data of the new scene (without its background).
  const fadeOverlayRef = useRef<HTMLDivElement>(null);
  // The curtain goes up when the scene is complete: its background painted, and all its images downloaded and decoded (`handleSceneAssetsReady`, from
  // `useScenePreloader`). It starts down (first load) and comes down on each change of scene, whether by an exit or a script. If something gets
  // stuck, it goes up anyway after CURTAIN_MAX_MS.
  const readyRef = useRef({ background: false, assets: false });
  const curtainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const holdFrameRef = useRef(holdFrame);
  holdFrameRef.current = holdFrame;

  const curtainRef = curtain ?? (fadeOverlayRef as RefObject<HTMLElement | null>);
  /** Lowers the curtain in `ms`: with the last frame (`hold`) or with its colour. If it was already down, it keeps what it had. */
  const lowerCurtain = useCallback((hold: boolean, ms: number) => {
    const el = curtainRef.current;
    if (!el) return;
    if (el.style.opacity !== "1") {
      for (const old of el.querySelectorAll("canvas")) old.remove();
      const still = hold ? document.createElement("canvas") : null, at = gameCanvasRect();
      if (still && at && copyGameFrame(still)) {
        // The curtain may be bigger than the game, and inside something that is scaled up.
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
    // A script has it: it goes up when the script says.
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
    // Textures that have loaded are assigned to their meshes on the next frame; and if the room has another size, the canvas takes a while to take
    // it.
    let left = CANVAS_FRAMES;
    const wait = () => { if (left-- > 0 && !gameCanvasFits()) requestAnimationFrame(bindGame(wait)); else settleFrames(SETTLE_FRAMES, liftCurtain); };
    wait();
  }, [liftCurtain]);

  const handleBeforeSceneChange = useCallback(() => {
    readyRef.current = { background: false, assets: false };
    // Behind the curtain of a script there is no need to lower another.
    if (getCurtainState().phase !== "open") return;
    lowerCurtain(holdFrameRef.current, 0);
    if (curtainTimerRef.current) clearTimeout(curtainTimerRef.current);
    curtainTimerRef.current = setTimeout(bindGame(liftCurtain), CURTAIN_MAX_MS);
  }, [liftCurtain, lowerCurtain]);

  // The curtain of the scripts (`act.cover` and `act.uncover`).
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

  // Changes of scene that do not go through the exits (`act.changeScene` of a script): they lower the curtain too, synchronously, before the render
  // with the new scene. Between scenes that share a drawing (`curtainGroup`), no curtain: it is the same room.
  useEffect(() => useSceneStore.subscribe((state, prev) => {
    if (!prev.sceneId || state.sceneId === prev.sceneId) return;
    const group = state.scene.curtainGroup;
    if (group && group === prev.scene.curtainGroup) return;
    handleBeforeSceneChange();
  }), [handleBeforeSceneChange]);
  // First load: the curtain starts down (see the style of the div in GameViewportView).
  useEffect(() => {
    if (curtain?.current) lowerCurtain(false, 0);
    curtainTimerRef.current = setTimeout(bindGame(liftCurtain), CURTAIN_MAX_MS);
    return () => { if (curtainTimerRef.current) clearTimeout(curtainTimerRef.current); };
  }, [liftCurtain, lowerCurtain, curtain]);

  const handleBackgroundReady = useCallback(() => {
    readyRef.current.background = true;
    tryLiftCurtain();
  }, [tryLiftCurtain]);

  /** Every image of `readySceneId` is ready (`useScenePreloader`). */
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

  // A chain: base (the host's callback + the bus) -> check of the exits by item.
  const handleRuntimeEvent = useMemo(
    () => wrapRuntimeEventForTransitions(baseRuntimeEvent),
    [wrapRuntimeEventForTransitions, baseRuntimeEvent],
  );

  // The state of the line lives in the core (dialog:trigger / dialog:dismiss can write it too)
  const speechText = useSpeechStore((s) => s.text);
  const speechVisible = useSpeechStore((s) => s.visible);
  const speechTrigger = useSpeechStore((s) => s.triggerCount);
  const speechSpeaker = useSpeechStore((s) => s.speaker);

  // Conversations with choices: the line stays in the bubble until one is picked; the choices come out once it has been typed. Without an active
  // conversation none of this changes anything.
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

  // The host's automatic storage. It goes BEFORE the hook of the inventory: its effects (initial items, welcome) run afterwards.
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

  // Closing the bubble: with an active conversation it moves on through `dialogue:advance` (the core emits `dialog:dismissed` and goes to the next
  // node); if not, it is just hidden.
  const { hideSpeechBubble: hideBubbleOnly } = inventory;
  const handleSpeechDismiss = useCallback(() => {
    if (resolveSpeechDismiss(dialogueRef.current.active) === "advance") dialogueRef.current.advance();
    // Without a conversation it closes with the command `dialog:dismiss`, which emits `dialog:dismissed`: a `say` of a script waits for that event,
    // and would hang without it.
    else if (getGameRuntime()) getGameRuntime()!.executeCommand({ type: "dialog:dismiss" });
    else hideBubbleOnly();
  }, [hideBubbleOnly]);

  // Placed items that are painted in the current scene.
  const scenePlacedItems = inventory.placedItems.filter((item) => filterPlacedItems(item, sceneId));

  return boundTo(scope, {
    debug,
    // Scene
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
    // Inventory, dragging, placed items and bubble
    ...inventory,
    scenePlacedItems,
    speechText,
    speechVisible,
    speechTrigger,
    speechSpeaker,
    // Closing the bubble (it replaces that of `...inventory`)
    hideSpeechBubble: handleSpeechDismiss,
    // Conversations
    dialogue,
    dialogueChoicesVisible,
    speechPersistent,
    onSpeechTypingDone: setTypedTrigger,
    // Events and exits
    handleRuntimeEvent,
    handleTransitionTriggered,
    // Curtain
    /** `null` if the host brings the curtain. */
    fadeOverlayRef: curtain ? null : fadeOverlayRef,
    handleBackgroundReady,
    handleSceneAssetsReady,
    resolveScene: resolveScene ?? resolveSceneFromRuntime,
  });
}

export type GameViewportController = ReturnType<typeof useGameViewportController>;
