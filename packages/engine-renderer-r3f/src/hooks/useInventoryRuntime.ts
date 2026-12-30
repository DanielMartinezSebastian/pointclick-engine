import { useCallback, useRef, useState } from "react";
import {
  getGameRuntime,
  getRandomPhrase as engineGetRandomPhrase,
  useSpeechStore,
  useInventoryStateStore,
  useInventoryUiStore,
  usePlacedItemsStateStore,
  type GameSceneInteractionFull,
  type InventoryRuleContext,
  type PlacedSceneItem,
  type RuntimeEventHandler,
} from "@pointclick-engine/engine-core";
import { bindGame,
  createInventoryRuleContext,
  emitRuntimeEvent,
  getDeclaredScene,
  getSceneRuleContext,
  resolveEnterScript,
} from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

import {
  applyDropHit,
  applyDropMiss,
  applyDropOnPlayer,
} from "../inventory/dropHandlers";
import { applyPickup, releaseStaleLocks } from "../inventory/pickupHandlers";
import { seedSceneItems, type GetInitialPlacedItems } from "../inventory/seedScene";
import type {
  DraggedInventoryPayload,
  RuntimeDraggedStack,
} from "../inventory/inventoryRuntimeTypes";
import { buildEnv, cancelFrame, requestFrame } from "../inventory/inventoryEnv";
import { useProximityHintController } from "./useProximityHintController";

type SceneInteraction = GameSceneInteractionFull;

export type SceneEnterApi = {
  /** Shows the line of the key (text from `getPhrase`) as the player's bubble. */
  showDialog(key: string): void;
};

export type UseInventoryRuntimeOptions = {
  sceneId: string;
  sceneInteractions: SceneInteraction[];
  playerPosition: [number, number, number];
  onRuntimeEvent?: RuntimeEventHandler;
  /** Text of a key. By default, the core's `getRandomPhrase`. */
  getPhrase?: (key: string) => string;
  /**
   * Initial items of a scene. Called once for each scene that has not had them; if it returns an array (even an empty one) they are added and the
   * scene is marked. `null` = that scene gets none (and is not marked). Without the callback nothing is added.
   */
  getInitialPlacedItems?: GetInitialPlacedItems;
  /**
   * Called on entering a scene (and when `showSpeechBubble` changes), after two `requestAnimationFrame`, so that R3F has run at least one `useFrame`.
   * It runs AFTER the declarative script `scene.onEnter`, which has the same timing but runs only once per entrance.
   */
  onSceneEnter?: (sceneId: string, api: SceneEnterApi) => void;
  /** Context of the item rules. By default, the registry of the active runtime. */
  itemContext?: InventoryRuleContext;
};

// Where the item registry comes from: the active runtime. Resolved on every use, not on mounting. Without a runtime the registry is empty (unknown
// items).
const defaultItemContext = createInventoryRuleContext(
  () => getGameRuntime()?.getItems() ?? {},
);

const defaultGetPhrase = (key: string): string => engineGetRandomPhrase(key);

/**
 * Inventory and placed items of the runtime: dragging, drops, picking up, hints by proximity, bubble, initial items by scene and moving items around.
 * It persists nothing: that is up to the consumer.
 */
export function useInventoryRuntime({
  sceneId,
  sceneInteractions,
  playerPosition,
  onRuntimeEvent,
  getPhrase = defaultGetPhrase,
  getInitialPlacedItems,
  onSceneEnter,
  itemContext = defaultItemContext,
}: UseInventoryRuntimeOptions) {
  // Dialog state lives in the core dialog store (wirable via dialog:trigger / dialog:dismiss)
  const showDialog = useSpeechStore((s) => s.show);
  const dismissDialog = useSpeechStore((s) => s.dismiss);

  // Inventory visibility lives in the core UI store (wirable via inventory:toggle)
  const isInventoryOpen = useInventoryUiStore((s) => s.isOpen);

  const inventorySlots = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  const [draggedStack, setDraggedStack] = useState<RuntimeDraggedStack | null>(null);
  const pickupLockRef = useRef<Set<string>>(new Set());

  // Injected options: read by ref so as not to change the dependencies of callbacks and effects.
  const injectedRef = useRef({ getPhrase, itemContext, getInitialPlacedItems, onSceneEnter });
  useEffect(() => {
    injectedRef.current = { getPhrase, itemContext, getInitialPlacedItems, onSceneEnter };
  });

  useEffect(() => {
    releaseStaleLocks(pickupLockRef.current, placedItems);
  }, [placedItems]);

  // Initial items: once for each scene that has not had them. Idempotent (StrictMode).
  useEffect(() => {
    seedSceneItems(sceneId, injectedRef.current.getInitialPlacedItems);
  }, [sceneId]);

  const handleBoundaryHit = useCallback(
    (phrase: string) => {
      showDialog(phrase, "boundaryHit");
      emitRuntimeEvent(onRuntimeEvent, {
        type: "onDialog",
        source: "boundary",
        text: phrase,
        dialogKey: "boundaryHit",
      });
    },
    [onRuntimeEvent, showDialog],
  );

  const showSpeechBubble = useCallback(
    (
      nextText: string,
      meta?: { source?: "inventory" | "debug"; dialogKey?: string },
    ) => {
      showDialog(nextText, meta?.dialogKey);
      emitRuntimeEvent(onRuntimeEvent, {
        type: "onDialog",
        source: meta?.source ?? "inventory",
        text: nextText,
        dialogKey: meta?.dialogKey,
      });
    },
    [onRuntimeEvent, showDialog],
  );

  const hideSpeechBubble = useCallback(() => {
    dismissDialog();
  }, [dismissDialog]);

  const handleInventoryDropHit = useCallback(
    (interaction: SceneInteraction, payload: DraggedInventoryPayload) => {
      applyDropHit(
        buildEnv(injectedRef.current, showSpeechBubble, onRuntimeEvent, setDraggedStack),
        sceneId,
        interaction,
        payload,
      );
    },
    [onRuntimeEvent, showSpeechBubble],
  );

  const handleInventoryDropMiss = useCallback(
    (payload: DraggedInventoryPayload, interaction?: SceneInteraction) => {
      applyDropMiss(
        buildEnv(injectedRef.current, showSpeechBubble, onRuntimeEvent, setDraggedStack),
        sceneInteractions,
        payload,
        interaction,
      );
    },
    [onRuntimeEvent, sceneInteractions, showSpeechBubble],
  );

  const handleInventoryDropOnPlayer = useCallback(
    (payload: DraggedInventoryPayload) => {
      applyDropOnPlayer(
        buildEnv(injectedRef.current, showSpeechBubble, onRuntimeEvent, setDraggedStack),
        payload,
      );
    },
    [onRuntimeEvent, showSpeechBubble],
  );

  const handlePickupPlacedItem = useCallback(
    (placedItem: PlacedSceneItem) => {
      applyPickup(
        buildEnv(injectedRef.current, showSpeechBubble, onRuntimeEvent, setDraggedStack),
        pickupLockRef.current,
        isInventoryOpen,
        placedItem,
      );
    },
    [isInventoryOpen, onRuntimeEvent, showSpeechBubble],
  );

  const updatePlacedItemPosition = useCallback(
    (id: string, axis: 0 | 1 | 2, value: number) => {
      usePlacedItemsStateStore.getState().updateItemPosition(id, axis, value);
    },
    [],
  );

  const movePlacedItemToPlayer = useCallback(
    (id: string) => {
      const state = usePlacedItemsStateStore.getState();
      const item = state.items.find((i) => i.id === id);
      if (!item) return;
      state.setItemPosition(id, [playerPosition[0], item.worldPosition[1], playerPosition[2]]);
    },
    [playerPosition],
  );

  const removePlacedItemById = useCallback((id: string) => {
    usePlacedItemsStateStore.getState().removeItem(id);
  }, []);

  const handleStartInventoryDrag = useCallback(
    (slotIndex: number, clientX: number, clientY: number) => {
      const stack = inventorySlots[slotIndex];
      if (!stack) return;

      useInventoryUiStore.getState().close();
      setDraggedStack({
        stack,
        fromSlotIndex: slotIndex,
        pointerX: clientX,
        pointerY: clientY,
      });
    },
    [inventorySlots],
  );

  const handleInteractionInspect = useCallback(
    (interaction: SceneInteraction) => {
      if (!interaction.hintDialogKeys) return;

      // If there is a placed item that can be picked up, the hint is not shown: the pickup system handles the click, not that of the hints.
      const hasPickableItem = placedItems.some(
        (item) => item.interactionId === interaction.id && item.canPickup,
      );
      if (hasPickableItem) return;

      const isOccupied = placedItems.some((item) => item.interactionId === interaction.id);
      const dialogKey = isOccupied
        ? interaction.hintDialogKeys.occupied
        : interaction.hintDialogKeys.empty;

      showSpeechBubble(injectedRef.current.getPhrase(dialogKey), { dialogKey });
    },
    [placedItems, showSpeechBubble],
  );

  useProximityHintController({
    playerPosition,
    interactions: sceneInteractions,
    placedItems,
    showSpeechBubble,
    getPhrase,
  });

  // Scene whose declarative `onEnter` has already run: it is not repeated if only `showSpeechBubble` changes.
  const enteredSceneRef = useRef<string | null>(null);

  useEffect(() => {
    if (!injectedRef.current.onSceneEnter && !getDeclaredScene(sceneId)?.onEnter) {
      enteredSceneRef.current = null;
      return;
    }

    // Double rAF: the entrance line comes AFTER R3F has run at least one useFrame. setTimeout(0) ran before the first requestAnimationFrame and left
    // the sprite at SPRITE_MIN_SCALE, before useFrame had corrected its scale by depth.
    let outerHandle: number | null = null;
    let innerHandle: number | null = null;

    outerHandle = requestFrame(() => {
      outerHandle = null;
      innerHandle = requestFrame(entered);
    });
    const entered = bindGame(() => {
        innerHandle = null;
        if (enteredSceneRef.current !== sceneId) {
          enteredSceneRef.current = sceneId;
          const script = resolveEnterScript(
            getDeclaredScene(sceneId)?.onEnter,
            getSceneRuleContext(sceneId),
          );
          if (script) getGameRuntime()?.runScript(script);
        }
        injectedRef.current.onSceneEnter?.(sceneId, {
          showDialog: (key) =>
            showSpeechBubble(injectedRef.current.getPhrase(key), { dialogKey: key }),
        });
    });

    return () => {
      if (outerHandle !== null) cancelFrame(outerHandle);
      if (innerHandle !== null) cancelFrame(innerHandle);
    };
  }, [sceneId, showSpeechBubble]);

  /** Cancels the drag under way without showing a phrase (used when dropping on a hotspot). */
  const clearDrag = useCallback(() => setDraggedStack(null), []);

  const handleItemInteract = useCallback(
    (item: PlacedSceneItem) => {
      // Emit item interaction event — useTransitionSystem listens for this
      // to check if there's a matching transition
      emitRuntimeEvent(onRuntimeEvent, {
        type: "onDrop",
        outcome: "item-interact",
        itemId: item.itemId,
        interactionId: item.interactionId,
      });
    },
    [onRuntimeEvent],
  );

  return {
    isInventoryOpen,
    inventorySlots,
    draggedStack,
    placedItems,
    handleBoundaryHit,
    showSpeechBubble,
    hideSpeechBubble,
    handleInteractionInspect,
    handleInventoryDropHit,
    handleInventoryDropMiss,
    handleInventoryDropOnPlayer,
    handlePickupPlacedItem,
    updatePlacedItemPosition,
    movePlacedItemToPlayer,
    removePlacedItemById,
    handleStartInventoryDrag,
    handleItemInteract,
    clearDrag,
  };
}
