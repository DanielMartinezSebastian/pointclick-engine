"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";

import {
  GameViewportView,
  useGameViewportController,
} from "@pointclick-engine/engine-renderer-r3f";
import { rapierPhysics, SceneCollisionSphere } from "@pointclick-engine/engine-renderer-r3f/physics";
import { getGameRuntime, useSceneStore, type RuntimeEvent } from "@pointclick-engine/engine-core";

import { PixelLoader } from "./PixelLoader";
import { DraggedInventoryGhost, InventoryUI } from "./InventoryUI";
import { FreeCameraController } from "./scene/FreeCameraController";
import { SceneDoors } from "./scene/SceneDoors";
import { DebugOverlayRuntimePanel } from "./debug/DebugOverlayRuntimePanel";
import { SCENES } from "../../demo-content/scenes/scenes";
import { getRandomPhrase } from "../../demo-content/dialogs/getRandomPhrase";
import { DAVID } from "../../demo-content/characters/david";
import { DEMO_NPC_CHARACTERS } from "../../demo-content/characters/guide";
import type { GameRuntime } from "../lib/engine/publicApi";
import { DEMO_VIEWPORT_OPTIONS } from "../lib/engine/runtime/demoViewportOptions";
import { useDemoUiSounds } from "../lib/engine/runtime/useDemoAudio";
import { isFastTestMode } from "../lib/fastTestMode";
import { useDemoSceneDebug } from "../lib/engine/runtime/useDemoSceneDebug";
import { useDoorClickGoal, useDoorEventBridge } from "../lib/engine/runtime/useDoorSystem";
import { useInteractionEditorController } from "../lib/engine/runtime/useInteractionEditorController";
import { useDebugPanelController } from "../lib/engine/runtime/useDebugPanelController";
import { useDebugModeEffects } from "../lib/engine/runtime/useDebugModeEffects";
import { useTransitionEditorController } from "../lib/engine/runtime/useTransitionEditorController";
import { useMobileInputStore } from "../store/mobileInputStore";
import { useSceneEditorStore } from "../store/sceneEditorStore";
import { useInventoryStore } from "../store/inventoryStore";
import {
  selectGameInteractionsDisabled,
  selectSceneEditingBlocked,
  useEditorModeStore,
} from "../store/editorModeStore";

// Loads the joystick only on the client (ssr: false); the component itself finds out whether the device is touch, with window guaranteed.
const Joystick = dynamic(() => import("./Joystick"), { ssr: false });

type GameTouchCanvasProps = {
  /** A runtime already created (page.tsx creates it before mounting the canvas). */
  runtime?: GameRuntime | null;
  debug?: boolean;
  onRuntimeEvent?: (event: RuntimeEvent) => void;
};

/**
 * The demo's game: the engine (`useGameViewportController` + `GameViewportView`, in the renderer) plus what belongs to the demo: doors, debug/editor,
 * joystick, backpack, loading screen and UI sounds.
 */
export default function GameTouchCanvas({
  runtime,
  debug: debugOverride,
  onRuntimeEvent,
}: GameTouchCanvasProps = {}) {
  const [sceneReady, setSceneReady] = useState(false);
  const handleSceneReady = useCallback(() => setSceneReady(true), []);

  const { isDebug } = useDebugModeEffects();
  const runtimeDebug = typeof debugOverride === "boolean" ? debugOverride : isDebug;

  // Exposes the sceneStore on window for E2E tests / debugging from outside. Only with debug mode enabled (never in production).
  useEffect(() => {
    if (!runtimeDebug) return;
    (window as unknown as Record<string, unknown>).__sceneStore = useSceneStore;
    return () => {
      delete (window as unknown as Record<string, unknown>).__sceneStore;
    };
  }, [runtimeDebug]);

  const debugPanel = useDebugPanelController();

  // The doors (demo) see the runtime events before the host's callback: a `consume` on the target of a door opens it.
  const doorSceneId = useSceneStore((s) => s.sceneId);
  const handleHostRuntimeEvent = useDoorEventBridge({
    scene: SCENES[doorSceneId],
    passthrough: onRuntimeEvent,
  });

  // State of scene, inventory, exits, audio and chain of events (renderer).
  const controller = useGameViewportController({
    ...DEMO_VIEWPORT_OPTIONS,
    runtime,
    onRuntimeEvent: handleHostRuntimeEvent,
    debug: runtimeDebug,
  });
  const { sceneId, playerPosition, scenePlayerSpawn, updateInteraction } = controller;
  const { sceneOptions, setScene } = useDemoSceneDebug(controller.storeSetScene);

  // The doors are data of the demo (they are not in the core's GameScene).
  const currentScene = SCENES[sceneId];
  const getEffectiveClickGoal = useDoorClickGoal(currentScene);
  const handleSpeechLetterSound = useDemoUiSounds();

  // Dropping an item on ANOTHER taken slot combines them (`inventory:combine`). On an empty slot, the same item or the scene, the drop goes its usual
  // way. Dragging takes nothing out of the inventory: if the combination fails no item is lost.
  const { draggedStack, inventorySlots, clearDrag, showSpeechBubble } = controller;
  const handleDropOnSlot = useCallback(
    (slotIndex: number): boolean => {
      const target = inventorySlots[slotIndex];
      if (!draggedStack || !target) return false;
      if (slotIndex === draggedStack.fromSlotIndex || target.id === draggedStack.stack.id) return false;
      (runtime ?? getGameRuntime())?.executeCommand({
        type: "inventory:combine",
        itemId: draggedStack.stack.id,
        withItemId: target.id,
      });
      clearDrag();
      return true;
    },
    [clearDrag, draggedStack, inventorySlots, runtime],
  );
  // An impossible combination: the demo explains it with a phrase (the items stay where they were).
  useEffect(() => {
    const target = runtime ?? getGameRuntime();
    if (!target) return;
    return target.on("item:combineFailed", () => {
      showSpeechBubble(getRandomPhrase("inventoryCombineFailed"), { dialogKey: "inventoryCombineFailed" });
    });
  }, [runtime, showSpeechBubble]);

  const isInventoryOpen = useInventoryStore((s) => s.isOpen);
  const toggleInventory = useInventoryStore((s) => s.toggle);

  const interactionEditor = useInteractionEditorController({
    playerPosition,
    scenePlayerSpawnY: scenePlayerSpawn[1],
    updateInteraction,
  });
  const transitionEditor = useTransitionEditorController();

  // Editor / camera modes (debug only; defaults preserve runtime behavior)
  const disableClickToMove = useEditorModeStore(selectGameInteractionsDisabled);
  const sceneEditingBlocked = useEditorModeStore(selectSceneEditingBlocked);
  const wallOpacityMode = useEditorModeStore((s) => s.wallOpacityMode);
  const cameraMode = useEditorModeStore((s) => s.cameraMode);
  const showPlayerCollider = useEditorModeStore((s) => s.showPlayerCollider);

  // DI props for renderer-r3f's GameTouchSpriteRuntime
  const addWallWithData = useSceneEditorStore((s) => s.addWallWithData);
  const selectedWallIndex = useSceneEditorStore((s) => s.selectedWallIndex);
  const onSelectWall = useSceneEditorStore((s) => s.selectWall);
  const updateSelectedWall = useSceneEditorStore((s) => s.updateSelectedWall);

  const overlay = (
    <>
      <span hidden data-testid="demo-speech-status" data-speech={controller.speechVisible ? "on" : "off"} />
      <PixelLoader ready={sceneReady} />
      <Joystick />
      <InventoryUI
        isOpen={isInventoryOpen}
        slots={controller.inventorySlots}
        onToggle={toggleInventory}
        onStartDrag={controller.handleStartInventoryDrag}
        isDragging={controller.draggedStack !== null}
        onDropOnSlot={handleDropOnSlot}
      />
      {controller.draggedStack && (
        <DraggedInventoryGhost
          stack={controller.draggedStack.stack}
          initialPointerX={controller.draggedStack.pointerX}
          initialPointerY={controller.draggedStack.pointerY}
        />
      )}
      <DebugOverlayRuntimePanel
        {...debugPanel}
        {...interactionEditor}
        isDebug={runtimeDebug}
        sceneId={sceneId}
        setScene={setScene}
        sceneOptions={sceneOptions}
        readyMessage="Dave listo — flechas/WASD o click para moverse"
        requestRespawn={controller.requestRespawn}
        showSpeechBubble={controller.showSpeechBubble}
        hideSpeechBubble={controller.hideSpeechBubble}
        speechVisible={controller.speechVisible}
        sceneInteractions={controller.sceneInteractions}
        resetInteractionsFromSceneConfig={controller.resetInteractionsFromSceneConfig}
        placedItems={controller.placedItems}
        updatePlacedItemPosition={controller.updatePlacedItemPosition}
        movePlacedItemToPlayer={controller.movePlacedItemToPlayer}
        removePlacedItemById={controller.removePlacedItemById}
        sceneTransitions={controller.sceneTransitions}
        updateTransitionPosition={transitionEditor.updateTransitionPosition}
        updateTransitionHalfSize={transitionEditor.updateTransitionHalfSize}
        updateTransitionTargetScene={transitionEditor.updateTransitionTargetScene}
        moveTransitionToPlayer={transitionEditor.moveTransitionToPlayer}
        addTransition={transitionEditor.createTransition}
        removeTransition={transitionEditor.deleteTransition}
      />
    </>
  );

  return (
    <GameViewportView
      controller={controller}
      character={DAVID}
      characters={DEMO_NPC_CHARACTERS}
      debug={runtimeDebug}
      cameraMode={cameraMode}
      canPickupItems={!disableClickToMove}
      onSceneReady={handleSceneReady}
      spriteRuntimeProps={{
        showDebugGround: debugPanel.isDebugGroundVisible,
        showDebugWalls: debugPanel.isDebugWallsVisible,
        showPlayerCollider,
        wallOpacityMode,
        wallInteractionsEnabled: !sceneEditingBlocked,
        wallToolMode: debugPanel.wallToolMode,
        disableClickToMove,
        getEffectiveClickGoal,
        wallPointResetSignal: debugPanel.wallPointResetSignal,
        speechCharsPerSecond: isFastTestMode() ? Number.POSITIVE_INFINITY : debugPanel.speechCharsPerSecond,
        onSpeechLetterSound: handleSpeechLetterSound,
        getMobileInput: useMobileInputStore.getState,
        addWallWithData,
        selectedWallIndex,
        onSelectWall,
        updateSelectedWall,
      }}
      canvasChildren={<FreeCameraController />}
      overlay={overlay}
      physics={rapierPhysics}
    >
      {/* A ball to test collisions, with an asset of the demo. */}
      <SceneCollisionSphere textureUrl="/globe.svg" />
      <SceneDoors doors={currentScene?.doors ?? []} />
    </GameViewportView>
  );
}
