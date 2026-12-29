import { getInventoryState, getPlacedItemsState } from "@pointclick-engine/engine-core";
import {
  emitRuntimeEvent,
  removeOneFromSlot,
  resolveInventoryDropHitDecision,
  resolveInventoryDropMissDialogKey,
  resolveInventoryDropOnPlayerMessage,
} from "@pointclick-engine/engine-core/advanced";

import type {
  DraggedInventoryPayload,
  DropInteraction,
  InventoryHandlerEnv,
} from "./inventoryRuntimeTypes";

/** Drops an item on a target that takes it: it applies the decision of the rules. */
export function applyDropHit(
  env: InventoryHandlerEnv,
  sceneId: string,
  interaction: DropInteraction,
  payload: DraggedInventoryPayload,
): void {
  const { ctx, getPhrase, showSpeechBubble, onRuntimeEvent, clearDrag } = env;
  const decision = resolveInventoryDropHitDecision(ctx, {
    interaction,
    payload,
    now: Date.now(),
  });

  if (decision.kind === "unknown-item") {
    emitRuntimeEvent(onRuntimeEvent, {
      type: "onDrop",
      outcome: "unknown-item",
      itemId: payload.stack.id,
      interactionId: interaction.id,
    });
    showSpeechBubble(decision.message);
    clearDrag();
    return;
  }

  if (decision.kind === "rule-miss") {
    emitRuntimeEvent(onRuntimeEvent, {
      type: "onDrop",
      outcome: "rule-miss",
      itemId: payload.stack.id,
      interactionId: interaction.id,
    });
    showSpeechBubble(getPhrase(decision.dialogKey), { dialogKey: decision.dialogKey });
    clearDrag();
    return;
  }

  if (decision.kind === "place") {
    emitRuntimeEvent(onRuntimeEvent, {
      type: "onDrop",
      outcome: "place",
      itemId: payload.stack.id,
      interactionId: interaction.id,
    });
    getInventoryState().setSlots(
      removeOneFromSlot(getInventoryState().slots, decision.fromSlotIndex),
    );
    getPlacedItemsState().addItem({ ...decision.placedItem, sceneId }); // sceneId: the scene it belongs to
    showSpeechBubble(getPhrase(decision.dialogKey), { dialogKey: decision.dialogKey });
    clearDrag();
    return;
  }

  if (decision.kind === "consume") {
    emitRuntimeEvent(onRuntimeEvent, {
      type: "onDrop",
      outcome: "consume",
      itemId: payload.stack.id,
      interactionId: interaction.id,
    });
    getInventoryState().setSlots(
      removeOneFromSlot(getInventoryState().slots, decision.fromSlotIndex),
    );
    showSpeechBubble(getPhrase(decision.dialogKey), { dialogKey: decision.dialogKey });
    clearDrag();
    return;
  }

  emitRuntimeEvent(onRuntimeEvent, {
    type: "onDrop",
    outcome: "return",
    itemId: payload.stack.id,
    interactionId: interaction.id,
  });
  showSpeechBubble(getPhrase(decision.dialogKey), { dialogKey: decision.dialogKey });
  clearDrag();
}

/** Dropped outside a valid target (or on one that does not take the item): the item goes back. */
export function applyDropMiss(
  env: InventoryHandlerEnv,
  sceneInteractions: DropInteraction[],
  payload: DraggedInventoryPayload,
  interaction?: DropInteraction,
): void {
  const { ctx, getPhrase, showSpeechBubble, onRuntimeEvent, clearDrag } = env;
  const fallbackMiss = resolveInventoryDropMissDialogKey(ctx, {
    payload,
    interaction,
    sceneInteractions,
  });

  emitRuntimeEvent(onRuntimeEvent, {
    type: "onDrop",
    outcome: "return",
    itemId: payload.stack.id,
    interactionId: interaction?.id,
  });
  showSpeechBubble(getPhrase(fallbackMiss), { dialogKey: fallbackMiss });
  clearDrag();
}

/** Drops an item on the player. */
export function applyDropOnPlayer(
  env: InventoryHandlerEnv,
  payload: DraggedInventoryPayload,
): void {
  const { ctx, getPhrase, showSpeechBubble, onRuntimeEvent, clearDrag } = env;
  const message = resolveInventoryDropOnPlayerMessage(ctx, { payload });
  emitRuntimeEvent(onRuntimeEvent, {
    type: "onDrop",
    outcome: "on-player",
    itemId: payload.stack.id,
  });
  if (message.kind === "dialog-key") {
    showSpeechBubble(getPhrase(message.dialogKey), { dialogKey: message.dialogKey });
  } else {
    showSpeechBubble(message.text);
  }

  clearDrag();
}
