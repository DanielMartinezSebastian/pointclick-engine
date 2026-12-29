import type { Condition } from "../narrative/conditions";

export type SoundCategory = "music" | "sfx" | "ui" | "ambient" | "voice";

export interface SoundDefinition {
  id: string;
  url: string;
  /** 0..1, default 1. */
  volume?: number;
  /** false by default for effects, true for music. */
  loop?: boolean;
  category: SoundCategory;
}

/** Track that replaces the one of the scene while `when` holds. */
export interface SceneMusicVariant {
  when: Condition;
  /** `null`: silencio. */
  trackUrl: string | null;
  /** With `false`, it plays once and goes silent. true by default. */
  loop?: boolean;
}

export interface SceneMusicConfig {
  trackUrl: string;
  /** With `false`, it plays once and goes silent. true by default. */
  loop?: boolean;
  /** Other tracks by state: the first whose `when` holds plays; without any, `trackUrl`. */
  variants?: SceneMusicVariant[];
  /** If true, it does not start again on changing scene until one with other music is entered. */
  persistAcrossScenes?: boolean;
  /** 0..1, default 1. */
  volume?: number;
  /** Crossfade in ms on entering/leaving. 800 by default. */
  fadeMs?: number;
}

export interface AudioSettings {
  masterMuted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  /** 0..1 each. */
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  /** Voices: without these values, at full volume. */
  voiceMuted?: boolean;
  voiceVolume?: number;
  /** Track playing now (to bring it back after unmuting / reloading). */
  currentMusicTrackUrl?: string;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterMuted: false,
  musicMuted: false,
  sfxMuted: false,
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.8,
};
