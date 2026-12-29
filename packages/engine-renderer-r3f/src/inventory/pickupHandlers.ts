import { getInventoryState, getPlacedItemsState, type PlacedSceneItem } from "@pointclick-engine/engine-core";
import {
  addOneToInventory,
  emitRuntimeEvent,
  inventoryRuleMessages,
  resolvePickupPlacedItemDecision,
} from "@pointclick-engine/engine-core/advanced";

import type { InventoryHandlerEnv } from "./inventoryRuntimeTypes";

/**
 * Picks up a placed item. `lock` avoids picking the same item up twice while it is being resolved. The changes to the inventory and to the placed
 * items are applied together.
 */
export function applyPickup(
  env: InventoryHandlerEnv,
  lock: Set<string>,
  isInventoryOpen: boolean,
  placedItem: PlacedSceneItem,
): void {
  const { ctx, getPhrase, showSpeechBubble, onRuntimeEvent } = env;
  if (isInventoryOpen) {
    return;
  }

  if (lock.has(placedItem.id)) {
    return;
  }

  lock.add(placedItem.id);

  const decision = resolvePickupPlacedItemDecision(ctx, { placedItem });
  if (decision.kind === "ignore") {
    lock.delete(placedItem.id);
    return;
  }

  if (decision.kind === "blocked") {
    emitRuntimeEvent(onRuntimeEvent, {
      type: "onDrop",
      outcome: "pickup-blocked",
      itemId: placedItem.itemId,
      interactionId: placedItem.interactionId,
    });
    showSpeechBubble(getPhrase(decision.dialogKey), { dialogKey: decision.dialogKey });
    lock.delete(placedItem.id);
    return;
  }

  // Try to add to inventory first, but don't apply state changes yet
  const inventoryResult = addOneToInventory(getInventoryState().slots, decision.stack);

  if (!inventoryResult.added) {
    showSpeechBubble(inventoryRuleMessages.inventoryFull);
    lock.delete(placedItem.id);
    return;
  }

  // If we get here, inventory has space. Apply both changes atomically:
  // 1. Update inventory
  getInventoryState().setSlots(inventoryResult.slots);

  // 2. Remove from placed items
  getPlacedItemsState().removeItem(decision.placedItemId);

  emitRuntimeEvent(onRuntimeEvent, {
    type: "onDrop",
    outcome: "pickup-success",
    itemId: placedItem.itemId,
    interactionId: placedItem.interactionId,
  });
  showSpeechBubble(getPhrase(decision.successDialogKey));
}

/** Unlocks the items that are no longer placed. */
export function releaseStaleLocks(lock: Set<string>, placedItems: PlacedSceneItem[]): void {
  if (lock.size === 0) return;
  for (const lockedItemId of Array.from(lock)) {
    if (!placedItems.some((item) => item.id === lockedItemId)) {
      lock.delete(lockedItemId);
    }
  }
}
