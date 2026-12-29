import type { GameVec3 } from "@pointclick-engine/engine-core";

/** Reasons the renderer can give for an interrupted walk. */
export type WalkInterruptionReason = "user-input" | "collision";

/** Event to emit on a change (or `null` if none). */
export type WalkEventDecision =
  | { type: "player:walkCompleted"; position: GameVec3 }
  | { type: "player:walkAborted"; reason: WalkInterruptionReason }
  | null;

export interface WalkTransitionInput {
  /** Identity of the walk being tracked on the previous frame (`null` if none). */
  tracked: string | null;
  /** Identity of the walk by route that is active now (`null` if there is none). */
  current: string | null;
  /** The current walk has reached progress 1 on this frame. */
  reached: boolean;
  /** Last point of the route; the position reported on arrival. */
  endPosition: GameVec3 | null;
  /** The core has already told of the interruption (`player:stop` emits `walkAborted`, for example). */
  abortedByCore: boolean;
  /** Cause of an interruption noticed by the renderer. By default, `user-input`. */
  interruption?: WalkInterruptionReason;
}

export interface WalkTransitionResult {
  event: WalkEventDecision;
  /** Walk to track from now on. */
  tracked: string | null;
}

/**
 * Decides which event to emit on going from the tracked walk to the current one. Pure: without bus, store or React.
 *
 * - the tracked walk arrives -> `walkCompleted` (only once; it is no longer tracked);
 * - the tracked walk disappears or another route replaces it -> `walkAborted`, unless the core has already emitted it (`player:stop`);
 * - without a tracked walk nothing is emitted (moving by hand never tells).
 */
export function decideWalkEvent(input: WalkTransitionInput): WalkTransitionResult {
  const { tracked, current, reached, endPosition, abortedByCore } = input;
  const reason = input.interruption ?? "user-input";

  if (tracked === null) {
    return { event: null, tracked: current };
  }

  if (current === tracked) {
    if (reached && endPosition) {
      return { event: { type: "player:walkCompleted", position: endPosition }, tracked: null };
    }
    return { event: null, tracked };
  }

  // The tracked walk is gone (stopped) or another route has replaced it.
  return {
    event: abortedByCore ? null : { type: "player:walkAborted", reason },
    tracked: current,
  };
}
