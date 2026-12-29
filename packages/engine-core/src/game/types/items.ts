import type { Branch } from "../narrative/actions";
import type { Condition } from "../narrative/conditions";
import type { Verb } from "./hotspots";
import type { GameVec3 } from "./vectors";

export interface GameSceneInteraction {
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  hasCollision?: boolean;
}

// Items
export type PlacedSceneItem = {
  id: string;
  itemId: string;
  interactionId: string;
  name: string;
  spriteUrl: string;
  worldPosition: GameVec3;
  canPickup: boolean;
  hasCollision?: boolean;
  collisionHalfSize?: GameVec3;
  pickupSuccessDialogKey?: string;
  pickupBlockedDialogKey?: string;
  sceneId?: string; // Tracks which scene this item belongs to for multi-scene management
  /** Plane of the scene (`ScenePlane.id`) it belongs to: it shifts with its parallax. */
  plane?: string;
  /** It casts a shadow from the lights if the scene has `lighting.spriteShadows`. Off by default. */
  castShadow?: boolean;
  /** `false`: only the ambient reaches it, no light does (ADR-0020). On by default. */
  receivesLight?: boolean;
};

export type ItemInteractionRule = {
  outcome: "place" | "consume" | "return";
  hitDialogKey?: DialogKey;
  missDialogKey?: DialogKey;
  placeCanPickup?: boolean;
  placeHasCollision?: boolean;
  placeCollisionHalfSize?: GameVec3;
  pickupSuccessDialogKey?: DialogKey;
  pickupBlockedDialogKey?: DialogKey;
  /** Overrides the default sound when dropping on this very interaction. */
  dropSoundUrl?: string;
};

export type ItemDefinition = {
  id: string;
  name: string;
  spriteUrl: string;
  descriptionDialogKey?: string;
  interactionRules: Record<string, ItemInteractionRule>;
  defaultRule: ItemInteractionRule;
  /** Overrides the default sound when picking this item up. */
  pickupSoundUrl?: string;
  /** Overrides the default sound when dropping this item. */
  dropSoundUrl?: string;
  /** Conditional branches to combine this item with another one, by id. */
  combine?: Record<string, Branch[]>;
  /** Branches for using the item from the inventory (`inventory:use`): switching a flashlight on, reading a note. */
  use?: Branch[];
  /** Other verbs on the item in the inventory (`inventory:interact`): looking at it, opening it. */
  verbs?: Partial<Record<Verb, Branch[]>>;
};

// Inventory state
export type InventoryStackState = {
  id: string;
  name: string;
  spriteUrl: string;
  quantity: number;
};

export type InventorySlotsState = Array<InventoryStackState | null>;

// Dialog key (simple string alias)
export type DialogKey = string;

// Scene interaction dialog keys
export interface GameSceneInteractionDialogKeys {
  hit: DialogKey;
  miss: DialogKey;
}

// Scene interaction hint dialog keys
export interface GameSceneInteractionHintDialogKeys {
  empty: DialogKey;
  occupied: DialogKey;
}

// Enhanced Scene Interaction (with editor fields)
export interface GameSceneInteractionFull extends GameSceneInteraction {
  id: string;
  kind: "drop-target";
  hasCollision?: boolean;
  acceptsItemIds?: string[];
  dialogKeys: GameSceneInteractionDialogKeys;
  hintDialogKeys?: GameSceneInteractionHintDialogKeys;
  label: string;
}

export interface SceneInitialItem {
  item: PlacedSceneItem;
  when?: Condition;
}
