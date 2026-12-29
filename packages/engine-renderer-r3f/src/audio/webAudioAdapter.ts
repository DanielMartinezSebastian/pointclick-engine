import type {
  AudioMuteTarget,
  AudioMusicOptions,
  AudioPlayOptions,
  AudioPort,
  SoundDefinition,
  SoundCategory,
} from "@pointclick-engine/engine-core";

import { type AudioSettingsStore, type KeyValueStoragePort } from "@pointclick-engine/engine-core";
import { loadAudioSettings, saveAudioSettings } from "@pointclick-engine/engine-core/advanced";

import { audioSource, preloadAudio } from "./preloadAudio";

const POOL_SIZE = 4;
const DEFAULT_FADE_MS = 800;
const FADE_STEP_MS = 50;

interface MuteState {
  master: boolean;
  music: boolean;
  sfx: boolean;
  voice: boolean;
}

interface VolumeState {
  master: number;
  music: number;
  sfx: number;
  voice: number;
}

/**
 * Audio port for the browser, with `<audio>` elements: music with fades, effects at once, pause, volumes and the permission browsers ask for before
 * letting anything play. It plays the copies of `preloadAudio` if there are any.
 */
export class WebAudioAdapter implements AudioPort {
  private readonly isBrowser = typeof window !== "undefined";
  private readonly sfxPool = new Map<string, HTMLAudioElement[]>();
  private musicEl: HTMLAudioElement | null = null;
  private musicUrl: string | undefined;
  /** The track going out in a fade: if another one comes before it ends, it stops instead of playing on. */
  private fadingOut: HTMLAudioElement | null = null;
  private mute: MuteState = { master: false, music: false, sfx: false, voice: false };
  private vol: VolumeState = { master: 0.8, music: 0.6, sfx: 0.8, voice: 1 };
  private pendingPlay: Array<() => void> = [];
  private unlocked = false;
  private fadeInterval: ReturnType<typeof setInterval> | null = null;
  private removeUnlockListeners = () => {};
  /** The music should be playing (`playMusic` without `stopMusic`): if it is stopped, every gesture tries again. */
  private musicWanted = false;

  constructor() {
    if (this.isBrowser) {
      // Created after a gesture (the start button): the permission is already given.
      this.unlocked = globalThis.navigator?.userActivation?.hasBeenActive ?? false;
      // The browser only lets audio play after a gesture that activates the page. With a finger, `pointerdown` does NOT count in Chrome (`pointerup`,
      // `touchend` and `click` do): a `play()` in it is rejected. So all of them are listened to, while capturing (before the canvas takes the
      // gesture), and audio is not taken as unlocked until something plays: rejected music is tried again on the next gesture instead of being lost.
      const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
      const onGesture = () => {
        this.unlocked = true;
        const pending = this.pendingPlay;
        this.pendingPlay = [];
        pending.forEach((fn) => fn());
        this.resumeMusic();
      };
      this.removeUnlockListeners = () => {
        for (const type of GESTURES) window.removeEventListener(type, onGesture, true);
      };
      for (const type of GESTURES) window.addEventListener(type, onGesture, { capture: true });
    }
  }

  /** Resumes the music that should be playing and is stopped (rejected without a valid gesture, or paused by the system). */
  private resumeMusic(): void {
    const el = this.musicEl;
    // A track without a loop that has ended is paused too: it is not repeated.
    if (!el || !this.musicWanted || !el.paused || el.ended) return;
    el.play().then(() => {
      // It plays: the browser has given permission and there is no need to try again.
      if (this.musicEl === el && !el.paused) this.removeUnlockListeners();
    }).catch(() => {
      // No valid gesture yet: it is tried again on the next one.
    });
  }

  private getOrCreateAudioElement(url: string): HTMLAudioElement {
    let pool = this.sfxPool.get(url);
    if (!pool) {
      pool = [];
      this.sfxPool.set(url, pool);
    }

    // Find a free element
    for (const el of pool) {
      if (el.paused || el.ended) {
        return el;
      }
    }

    // Create new if under pool size
    if (pool.length < POOL_SIZE) {
      const el = new Audio(audioSource(url));
      el.preload = "auto";
      pool.push(el);
      return el;
    }

    // Return first (will cut off)
    return pool[0];
  }

  private isCategoryMuted(category: SoundCategory): boolean {
    if (this.mute.master) return true;
    if (category === "music" && this.mute.music) return true;
    if (category === "voice" && this.mute.voice) return true;
    if (
      (category === "sfx" || category === "ui" || category === "ambient") &&
      this.mute.sfx
    )
      return true;
    return false;
  }

  private effectiveVolume(category: SoundCategory): number {
    if (this.isCategoryMuted(category)) return 0;
    const baseVol =
      category === "music" ? this.vol.music : category === "voice" ? this.vol.voice : this.vol.sfx;
    return baseVol * this.vol.master;
  }

  private tryPlay(fn: () => void): void {
    if (!this.unlocked) {
      this.pendingPlay.push(fn);
      return;
    }
    fn();
  }

  playSound(def: SoundDefinition, opts?: AudioPlayOptions): void {
    if (!this.isBrowser) return;
    // Mute always wins over an explicit per-play volume override.
    if (this.isCategoryMuted(def.category)) return;

    const el = this.getOrCreateAudioElement(def.url);
    el.currentTime = 0;
    el.volume =
      opts?.volume !== undefined
        ? Math.max(0, Math.min(1, opts.volume * this.vol.master))
        : this.effectiveVolume(def.category);

    this.tryPlay(() => {
      el.play().catch(() => {
        // Autoplay blocked, will retry on user interaction
      });
    });
  }

  playMusic(def: SoundDefinition, opts?: AudioMusicOptions): void {
    if (!this.isBrowser) return;

    this.musicWanted = true;
    // The same track does not start again; if it was left stopped (rejected before a gesture), it is tried again.
    if (this.musicUrl === def.url && this.musicEl) {
      this.resumeMusic();
      return;
    }

    const newEl = new Audio(audioSource(def.url));
    newEl.loop = def.loop ?? true;
    newEl.volume = opts?.volume ?? this.effectiveVolume("music");
    newEl.preload = "auto";

    this.tryPlay(() => {
      newEl.play().then(() => this.removeUnlockListeners()).catch(() => {
        // No permission yet: `resumeMusic` tries again on the next gesture.
      });
    });

    // Crossfade if there was previous music
    if (this.musicEl && this.musicUrl !== def.url) {
      const fadeMs = opts?.fadeMs ?? DEFAULT_FADE_MS;
      this.crossfade(this.musicEl, newEl, fadeMs);
    }
    // The requested track is already the current one: another request during the fade starts from it, not from the one going out. The requested URL
    // (not `src`, which the browser makes absolute): that way the same track is not asked for again.
    this.musicEl = newEl;
    this.musicUrl = def.url;
  }

  private crossfade(
    oldEl: HTMLAudioElement,
    newEl: HTMLAudioElement,
    fadeMs: number
  ): void {
    if (this.fadeInterval) clearInterval(this.fadeInterval);
    this.fadingOut?.pause();
    this.fadingOut = oldEl;

    const steps = Math.ceil(fadeMs / FADE_STEP_MS);
    let step = 0;

    this.fadeInterval = setInterval(() => {
      step++;
      const progress = Math.min(step / steps, 1);
      oldEl.volume = (1 - progress) * (this.effectiveVolume("music") || oldEl.volume);
      newEl.volume = progress * this.effectiveVolume("music");

      if (progress >= 1) {
        clearInterval(this.fadeInterval!);
        this.fadeInterval = null;
        oldEl.pause();
        this.fadingOut = null;
      }
    }, FADE_STEP_MS);
  }

  stopMusic(opts?: AudioMusicOptions): void {
    this.musicWanted = false;
    if (!this.isBrowser || !this.musicEl) return;

    const fadeMs = opts?.fadeMs ?? DEFAULT_FADE_MS;
    const steps = Math.ceil(fadeMs / FADE_STEP_MS);
    let step = 0;
    const startVol = this.musicEl.volume;

    if (this.fadeInterval) clearInterval(this.fadeInterval);
    this.fadingOut?.pause();
    this.fadingOut = null;

    this.fadeInterval = setInterval(() => {
      step++;
      const progress = Math.min(step / steps, 1);
      if (this.musicEl) {
        this.musicEl.volume = startVol * (1 - progress);
      }

      if (progress >= 1) {
        clearInterval(this.fadeInterval!);
        this.fadeInterval = null;
        if (this.musicEl) {
          this.musicEl.pause();
          this.musicEl = null;
          this.musicUrl = undefined;
        }
      }
    }, FADE_STEP_MS);
  }

  setMuted(target: AudioMuteTarget, muted: boolean): void {
    if (!this.isBrowser) return;

    if (target === "master") {
      this.mute.master = muted;
    } else if (target === "music") {
      this.mute.music = muted;
    } else if (target === "voice") {
      this.mute.voice = muted;
    } else {
      this.mute.sfx = muted;
    }

    // Update music volume if muted
    if (target === "master" || target === "music") {
      if (this.musicEl) {
        this.musicEl.volume = this.effectiveVolume("music");
      }
    }
  }

  setVolume(target: AudioMuteTarget, volume: number): void {
    if (!this.isBrowser) return;

    const v = Math.max(0, Math.min(1, volume));

    if (target === "master") {
      this.vol.master = v;
    } else if (target === "music") {
      this.vol.music = v;
    } else if (target === "voice") {
      this.vol.voice = v;
    } else {
      this.vol.sfx = v;
    }

    // Update music volume
    if ((target === "master" || target === "music") && this.musicEl) {
      this.musicEl.volume = this.effectiveVolume("music");
    }
  }

  /** Effects (and voices) that were playing when the pause came: they go on from there afterwards. The music does not stop. */
  private held: HTMLAudioElement[] = [];

  setPaused(paused: boolean): void {
    if (paused) {
      this.held = [...this.sfxPool.values()].flat().filter((el) => !el.paused && !el.ended);
      this.held.forEach((el) => el.pause());
      return;
    }
    // One reused during the pause (the test sound) is no longer the one that was stopped.
    this.held.forEach((el) => { if (el.paused && !el.ended && el.currentTime > 0) void el.play().catch(() => undefined); });
    this.held = [];
  }

  preload(urls: string[]): Promise<void> {
    return preloadAudio(urls);
  }

  dispose(): void {
    if (!this.isBrowser) return;
    this.removeUnlockListeners();

    if (this.fadeInterval) clearInterval(this.fadeInterval);

    this.fadingOut?.pause();
    this.fadingOut = null;
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl = null;
    }

    for (const pool of this.sfxPool.values()) {
      for (const el of pool) {
        el.pause();
      }
    }
    this.sfxPool.clear();

    this.pendingPlay = [];
  }
}

/** Keeps the volumes between visits: it loads them now and stores them when they change. Returns how to stop doing it. */
export function bindAudioPersistence(store: AudioSettingsStore, storage: KeyValueStoragePort): () => void {
  const persisted = loadAudioSettings(storage);
  if (persisted) store.hydrate(persisted);
  let timeout: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = store.subscribe((settings) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => saveAudioSettings(storage, settings), 250);
  });
  return () => {
    if (timeout) clearTimeout(timeout);
    unsubscribe();
  };
}
