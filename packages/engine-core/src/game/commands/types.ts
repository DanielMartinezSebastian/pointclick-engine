import type { Script } from "../narrative/actions";
import type { DialogDictionary, GameVec3, Locale, SoundCategory, Verb } from "../types";

// Duplicated from ports/audio.ts to avoid circular imports.
type AudioMuteTarget = "master" | SoundCategory;

/** Every command the engine accepts. Naming: <domain>:<action> (see ADR-0006). */
export type GameCommand =
  // Scene
  | { type: "scene:set"; sceneId: string; spawnPosition?: GameVec3 }
  | { type: "scene:respawn" }
  // Player
  | { type: "player:move"; position: GameVec3 }
  | { type: "player:place"; position: GameVec3 } // puts them there without walking
  | { type: "player:stop" }
  /** Switches to another character (`GameRuntimeConfig.players`). */
  | { type: "player:switch"; playerId: string }
  | { type: "player:walkTo"; position: GameVec3; through?: boolean; straight?: boolean; pace?: number }
  // Inventory
  | { type: "inventory:toggle" }
  | { type: "inventory:pickup"; itemId: string; placedItemId?: string }
  | {
      type: "inventory:drop";
      itemId: string;
      slotIndex: number;
      /** Target: an interaction of the active scene. At most one of the two. */
      interactionId?: string;
      /** Target: a hotspot (the same as hotspot:interact with the verb "useItem"). */
      hotspotId?: string;
    }
  | { type: "inventory:combine"; itemId: string; withItemId: string }
  | { type: "inventory:use"; itemId: string }
  /** A verb on an item of the inventory (`verbs` of the item; `use` is `inventory:use`). */
  | { type: "inventory:interact"; itemId: string; verb: Verb }
  // Dialog
  | { type: "dialog:trigger"; dialogKey: string; speaker?: string; voice?: string; ms?: number }
  | { type: "dialog:dismiss" }
  // Transitions
  | { type: "transition:activate"; transitionId: string }
  | { type: "transition:cancel"; transitionId: string }
  // Audio
  | { type: "audio:playSfx"; soundUrl: string; category?: SoundCategory; volume?: number }
  | { type: "audio:setMuted"; target: AudioMuteTarget; muted: boolean }
  | { type: "audio:setVolume"; target: AudioMuteTarget; volume: number }
  // i18n
  | { type: "i18n:setLocale"; locale: Locale }
  | { type: "i18n:registerDictionary"; locale: Locale; dict: DialogDictionary }
  // World state
  | { type: "state:setFlag"; name: string; value: boolean | number | string }
  | { type: "state:clearFlag"; name: string }
  // Save / load
  | { type: "game:save"; extra?: Record<string, unknown> }
  | { type: "game:load" }
  | { type: "game:reset" }
  // Narrative scripts
  | { type: "script:run"; script: Script; interrupt?: boolean; lane?: string }
  | { type: "script:cancelAll"; lane?: string }
  // Hotspots
  /** With `itemId`, the verb is done with that item ("give X to Y"). `useItem` is the same as `use` with an item. */
  | { type: "hotspot:interact"; hotspotId: string; verb: Verb; itemId?: string }
  // Dialogue trees (conversations; `dialog:*` is the bubble of a single line)
  | { type: "dialogue:start"; dialogueId: string }
  | { type: "dialogue:choose"; index: number }
  | { type: "dialogue:advance" }
  | { type: "dialogue:end" };

export type GameCommandType = GameCommand["type"];
