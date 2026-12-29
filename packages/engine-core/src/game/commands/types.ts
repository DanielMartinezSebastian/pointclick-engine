import type { Script } from "../narrative/actions";
import type { DialogDictionary, GameVec3, Locale, SoundCategory, Verb } from "../types";

// Duplicated from ports/audio.ts to avoid circular imports.
type AudioMuteTarget = "master" | SoundCategory;

/**
 * Union exhaustiva de todos los comandos que el motor acepta.
 * Naming: <domain>:<action> (ver ADR-0006).
 */
export type GameCommand =
  // Scene
  | { type: "scene:set"; sceneId: string; spawnPosition?: GameVec3 }
  | { type: "scene:respawn" }
  // Player
  | { type: "player:move"; position: GameVec3 }
  | { type: "player:place"; position: GameVec3 } // lo coloca alli sin andar
  | { type: "player:stop" }
  /** Pasa a manejar a otro personaje (`GameRuntimeConfig.players`). */
  | { type: "player:switch"; playerId: string }
  | { type: "player:walkTo"; position: GameVec3; through?: boolean; straight?: boolean }
  // Inventory
  | { type: "inventory:toggle" }
  | { type: "inventory:pickup"; itemId: string; placedItemId?: string }
  | {
      type: "inventory:drop";
      itemId: string;
      slotIndex: number;
      /** Destino: una interaccion de la escena activa. Como mucho uno de los dos. */
      interactionId?: string;
      /** Destino: un hotspot (equivale a hotspot:interact con verb "useItem"). */
      hotspotId?: string;
    }
  | { type: "inventory:combine"; itemId: string; withItemId: string }
  | { type: "inventory:use"; itemId: string }
  /** Un verbo sobre un ítem del inventario (`verbs` del ítem; `use` es `inventory:use`). */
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
  /** Con `itemId`, el verbo se hace con ese ítem («dar X a Y»). `useItem` equivale a `use` con ítem. */
  | { type: "hotspot:interact"; hotspotId: string; verb: Verb; itemId?: string }
  // Dialogue trees (conversaciones; `dialog:*` es el bocadillo de una frase)
  | { type: "dialogue:start"; dialogueId: string }
  | { type: "dialogue:choose"; index: number }
  | { type: "dialogue:advance" }
  | { type: "dialogue:end" };

export type GameCommandType = GameCommand["type"];
