import type { Script } from "../narrative/actions";
import type { Condition } from "../narrative/conditions";
import type { DialogKey } from "./items";
import type { GameVec3 } from "./vectors";

// Scene Transitions
export interface BaseSceneTransition {
  id: string;
  targetSceneId: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  /** Optional spawn position in target scene. If omitted, uses scene's playerSpawn. */
  spawnPosition?: GameVec3;
  /** Optional walk target position after spawning. If omitted, no walk animation. */
  targetPosition?: GameVec3;
  preTransitionDialogKey?: DialogKey;
  postTransitionDialogKey?: DialogKey;
  /** Overrides the default sound of this exit. */
  triggerSoundUrl?: string;
  /**
   * Condition for the exit to work (every type). Without it, it always does. If it does not hold there is no change of scene and `blocked` runs, if
   * there is one.
   */
  when?: Condition;
  /** Script that runs on trying the exit when `when` does not hold. */
  blocked?: Script;
  /** Plane of the scene (`ScenePlane.id`) the zone belongs to: it shifts with its parallax. */
  plane?: string;
}

export interface GameSceneTransitionOnCollision extends BaseSceneTransition {
  kind: "collision";
}

export interface GameSceneTransitionOnItemDrop extends BaseSceneTransition {
  kind: "item-drop";
  requiresItemId?: string;
  consumeItem?: boolean;
  hintDialogKeys?: { empty?: DialogKey; occupied?: DialogKey };
}

export interface GameSceneTransitionOnItemConsume extends BaseSceneTransition {
  kind: "item-consume";
  requiresItemId: string;
  preConsumptionDialogKey?: DialogKey;
}

export interface GameSceneTransitionOnItemInteraction extends BaseSceneTransition {
  kind: "item-interaction";
  requiresItemId: string;
  requiresInteractionId?: string;
}

export type GameSceneTransition =
  | GameSceneTransitionOnCollision
  | GameSceneTransitionOnItemDrop
  | GameSceneTransitionOnItemConsume
  | GameSceneTransitionOnItemInteraction;

export interface TransitionState {
  /** Source scene recorded when the transition was last triggered. */
  lastVisitedSceneId?: string;
  /** For item-drop transitions: item currently occupying the zone. */
  itemIdOccupying?: string;
  /** Whether this transition can be triggered. Default true. */
  isAvailable: boolean;
}

// Player walking state (for path-based movement)
export interface PlayerWalkingState {
  /** Target position to walk towards. */
  targetPosition: GameVec3;
  /** Path points to follow (calculated via pathfinding). */
  pathPoints: GameVec3[];
  /** Walk progress: 0 = start, 1 = complete. */
  progress: number;
  /** Whether walk is currently active. */
  isActive: boolean;
  /** Multiplies the usual speed (`act.walkTo`). 1 by default. */
  pace?: number;
}
