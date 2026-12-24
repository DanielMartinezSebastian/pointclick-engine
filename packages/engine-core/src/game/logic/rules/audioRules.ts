import type { GameEvent } from "../../events";
import type {
  GameScene,
  ItemDefinition,
  GameSceneTransition,
  SceneMusicConfig,
} from "../../types";
import { evaluateCondition, type ConditionContext } from "../../narrative/conditions";

export interface AudioDefaultsConfig {
  clickSoundUrl?: string;
  pickupSoundUrl?: string;
  dropSoundUrl?: string;
  transitionSoundUrl?: string;
  dialogSoundUrl?: string;
}

export interface AudioRulesContext {
  defaults: AudioDefaultsConfig;
  currentScene?: GameScene;
  previousMusic?: SceneMusicConfig;
  items: Record<string, ItemDefinition>;
  transitions: Record<string, GameSceneTransition>;
  /** Estado con el que se eligen las variantes de música; sin él, suena la pista base. */
  conditions?: ConditionContext;
}

/** La pista que toca ahora (`null`, silencio): la primera variante cuyo `when` se cumple o, sin ninguna, la base. Pura. */
export function activeMusicTrack(music: SceneMusicConfig, conditions?: ConditionContext): { trackUrl: string | null; loop: boolean } {
  const track = (conditions && music.variants?.find((variant) => evaluateCondition(variant.when, conditions))) ?? music;
  return { trackUrl: track.trackUrl, loop: track.loop ?? true };
}

/** La petición de audio que deja sonando la música de la escena según el estado. Pura. */
export function sceneMusicEvent(music: SceneMusicConfig, conditions?: ConditionContext): GameEvent {
  const { trackUrl, loop } = activeMusicTrack(music, conditions);
  const fadeMs = music.fadeMs ?? 800;
  return trackUrl === null ? { type: "audio:musicStopped", fadeMs } : { type: "audio:musicRequested", trackUrl, loop, fadeMs, volume: music.volume };
}

/**
 * Pure resolver: dado un evento del juego, devuelve los eventos de audio derivados.
 * El runtime se encarga de propagarlos al EventBus.
 */
export function resolveAudioEvents(
  event: GameEvent,
  ctx: AudioRulesContext,
): GameEvent[] {
  switch (event.type) {
    case "scene:changed": {
      const music = event.scene.music;
      const out: GameEvent[] = [];
      if (music) {
        // Cambia/inicia música
        out.push(sceneMusicEvent(music, ctx.conditions));
      } else if (ctx.previousMusic && !ctx.previousMusic.persistAcrossScenes) {
        // La escena anterior tenía música no-persistente y la nueva no tiene → parar
        out.push({ type: "audio:musicStopped", fadeMs: 600 });
      }
      return out;
    }

    case "item:pickedUp": {
      const item = ctx.items[event.itemId];
      const url = item?.pickupSoundUrl ?? ctx.defaults.pickupSoundUrl;
      if (!url) return [];
      return [{ type: "audio:sfxRequested", soundUrl: url, category: "sfx" }];
    }

    case "item:dropped": {
      // Solo colocar suena. Devolver, consumir y los outcomes legacy que
      // viajan fuera del tipo (rule-miss, on-player, pickup-blocked...) son
      // silenciosos.
      if (event.outcome !== "place") return [];
      const item = ctx.items[event.itemId];
      // Prioridad: interacción específica > item > default
      const url = item?.dropSoundUrl ?? ctx.defaults.dropSoundUrl;
      if (!url) return [];
      return [{ type: "audio:sfxRequested", soundUrl: url, category: "sfx" }];
    }

    case "transition:triggered": {
      const t = ctx.transitions[event.transitionId];
      const url = t?.triggerSoundUrl ?? ctx.defaults.transitionSoundUrl;
      if (!url) return [];
      return [{ type: "audio:sfxRequested", soundUrl: url, category: "sfx" }];
    }

    case "dialog:triggered": {
      const url = ctx.defaults.dialogSoundUrl;
      if (!url) return [];
      return [{ type: "audio:sfxRequested", soundUrl: url, category: "ui" }];
    }

    default:
      return [];
  }
}

/** Helper para el host: SFX de click manual (ej. botón de inventario). */
export function clickSfxEvent(
  defaults: AudioDefaultsConfig,
  override?: string,
): GameEvent | null {
  const url = override ?? defaults.clickSoundUrl;
  if (!url) return null;
  return { type: "audio:sfxRequested", soundUrl: url, category: "ui" };
}
