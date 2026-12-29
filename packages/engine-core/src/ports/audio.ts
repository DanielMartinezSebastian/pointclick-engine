import type { SoundCategory, SoundDefinition } from "../game/types";

export type AudioMuteTarget = "master" | SoundCategory;

export interface AudioPlayOptions {
  /** Overrides the volume, 0..1, of this sound only. */
  volume?: number;
}

export interface AudioMusicOptions {
  fadeMs?: number;
  volume?: number;
}

/** Abstract port for playing audio. The web adapter (HTMLAudio/Howler/WebAudio) implements it outside the core. */
export interface AudioPort {
  playSound(def: SoundDefinition, opts?: AudioPlayOptions): void;
  playMusic(def: SoundDefinition, opts?: AudioMusicOptions): void;
  stopMusic(opts?: AudioMusicOptions): void;
  setMuted(target: AudioMuteTarget, muted: boolean): void;
  setVolume(target: AudioMuteTarget, volume: number): void;
  /** The game is paused: the effects that are playing fall silent and go on afterwards. Whatever is asked for during the pause does play. */
  setPaused?(paused: boolean): void;
  preload(urls: string[]): Promise<void>;
  dispose(): void;
}
