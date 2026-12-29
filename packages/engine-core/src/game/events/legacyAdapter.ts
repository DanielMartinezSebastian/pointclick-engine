import type { GameEvent } from "./types";
import type { RuntimeEvent } from "../types";

/**
 * Known debt: the other legacy outcomes of `onDrop` ("rule-miss", "on-player", "pickup-blocked", "item-interact", "unknown-item") still travel as
 * `item:dropped` with an `outcome` outside its type (the cast below). Consumers have to filter by `outcome`.
 *
 * Maps a legacy RuntimeEvent (onMove/onCollide/onDrop/onDialog) to its GameEvent, so that the `onRuntimeEvent` callback can live on while the bus is
 * the source of truth.
 */
export function legacyRuntimeEventToGameEvent(ev: RuntimeEvent): GameEvent {
  switch (ev.type) {
    case "onMove":
      return { type: "player:moved", position: ev.position, action: ev.action };
    case "onCollide":
      return {
        type: "player:collided",
        reason: ev.reason,
        position: ev.position,
      };
    case "onDrop":
      // Picking an item up is not dropping it: the legacy outcome "pickup-success" goes through the bus as `item:pickedUp` (the legacy callback does
      // not change).
      if (ev.outcome === "pickup-success") {
        return { type: "item:pickedUp", itemId: ev.itemId, quantity: 1 };
      }
      return {
        type: "item:dropped",
        itemId: ev.itemId,
        outcome: ev.outcome,
        interactionId: ev.interactionId,
      };
    case "onDialog":
      return {
        type: "dialog:triggered",
        text: ev.text,
        dialogKey: ev.dialogKey,
        source: ev.source,
      };
  }
}

/**
 * The other way round: GameEvent to RuntimeEvent, only for the four legacy ones. `null` for events without an equivalent (scene:changed, for one).
 */
export function gameEventToLegacyRuntimeEvent(ev: GameEvent): RuntimeEvent | null {
  switch (ev.type) {
    case "player:moved":
      return { type: "onMove", position: ev.position, action: ev.action };
    case "player:collided":
      return { type: "onCollide", reason: ev.reason, position: ev.position };
    case "item:dropped":
      return {
        type: "onDrop",
        itemId: ev.itemId,
        outcome: ev.outcome,
        interactionId: ev.interactionId,
      };
    case "dialog:triggered":
      return {
        type: "onDialog",
        text: ev.text,
        dialogKey: ev.dialogKey,
        source: ev.source as "boundary" | "inventory" | "debug",
      };
    default:
      return null;
  }
}
