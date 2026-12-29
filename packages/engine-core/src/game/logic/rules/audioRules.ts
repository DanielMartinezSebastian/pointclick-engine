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
  /** State used to choose the music variants; without it, the base track plays. */
  conditions?: ConditionContext;
}

/** The track for now (`null`, silence): the first variant whose `when` holds or, without any, the base one. Pure. */
export function activeMusicTrack(music: SceneMusicConfig, conditions?: ConditionContext): { trackUrl: string | null; loop: boolean } {
  const track = (conditions && music.variants?.find((variant) => evaluateCondition(variant.when, conditions))) ?? music;
  return { trackUrl: track.trackUrl, loop: track.loop ?? true };
}

/** The audio request that leaves the music of the scene playing, given the state. Pure. */
export function sceneMusicEvent(music: SceneMusicConfig, conditions?: ConditionContext): GameEvent {
  const { trackUrl, loop } = activeMusicTrack(music, conditions);
  const fadeMs = music.fadeMs ?? 800;
  return trackUrl === null ? { type: "audio:musicStopped", fadeMs } : { type: "audio:musicRequested", trackUrl, loop, fadeMs, volume: music.volume };
}

/** Pure resolver: given an event of the game, it returns the audio events that follow from it. The runtime sends them on to the EventBus. */
export function resolveAudioEvents(
  event: GameEvent,
  ctx: AudioRulesContext,
): GameEvent[] {
  switch (event.type) {
    case "scene:changed": {
      const music = event.scene.music;
      const out: GameEvent[] = [];
      if (music) {
        // Changes/starts music
        out.push(sceneMusicEvent(music, ctx.conditions));
      } else if (ctx.previousMusic && !ctx.previousMusic.persistAcrossScenes) {
        // The previous scene had music that does not persist and the new one has none: stop it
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
      // Only placing makes a sound. Returning, consuming and the legacy outcomes that travel outside the type (rule-miss, on-player,
      // pickup-blocked...) are silent.
      if (event.outcome !== "place") return [];
      const item = ctx.items[event.itemId];
      // Priority: specific interaction > item > default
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

/** Helper for the host: the sound of a click of its own (an inventory button, for example). */
export function clickSfxEvent(
  defaults: AudioDefaultsConfig,
  override?: string,
): GameEvent | null {
  const url = override ?? defaults.clickSoundUrl;
  if (!url) return null;
  return { type: "audio:sfxRequested", soundUrl: url, category: "ui" };
}
