import type {
  AudioMuteTarget,
  AudioMusicOptions,
  AudioPlayOptions,
  AudioPort,
  SoundDefinition,
  SoundCategory,
} from "@pointclick-engine/engine-core";

import { audioSource } from "@pointclick-engine/engine-renderer-r3f";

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

export class WebAudioAdapter implements AudioPort {
  private readonly isBrowser = typeof window !== "undefined";
  private readonly sfxPool = new Map<string, HTMLAudioElement[]>();
  private musicEl: HTMLAudioElement | null = null;
  private musicUrl: string | undefined;
  /** La pista que se apaga en un fundido: si llega otro antes de acabar, se para en vez de quedarse sonando. */
  private fadingOut: HTMLAudioElement | null = null;
  private mute: MuteState = { master: false, music: false, sfx: false, voice: false };
  private vol: VolumeState = { master: 0.8, music: 0.6, sfx: 0.8, voice: 1 };
  private pendingPlay: Array<() => void> = [];
  private unlocked = false;
  private fadeInterval: ReturnType<typeof setInterval> | null = null;
  private removeUnlockListeners = () => {};
  /** La música debería sonar (`playMusic` sin `stopMusic`): si está parada, cada gesto la reintenta. */
  private musicWanted = false;

  constructor() {
    if (this.isBrowser) {
      // Creado después de un gesto (el botón de empezar): el permiso ya está dado.
      this.unlocked = globalThis.navigator?.userActivation?.hasBeenActive ?? false;
      // El navegador solo deja sonar audio tras un gesto que active la página. Con el dedo, `pointerdown` NO cuenta
      // en Chrome (sí `pointerup`, `touchend` y `click`): un `play()` en él se rechaza. Por eso se escuchan todos,
      // en captura (antes de que el canvas consuma el gesto), y no se da el desbloqueo por hecho hasta que algo suena:
      // la música rechazada se reintenta en el siguiente gesto, en vez de perderse.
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

  /** Reanuda la música que debería sonar y está parada (rechazada sin gesto válido, o pausada por el sistema). */
  private resumeMusic(): void {
    const el = this.musicEl;
    // Una pista sin bucle que ya terminó también está en pausa: no se repite.
    if (!el || !this.musicWanted || !el.paused || el.ended) return;
    el.play().then(() => {
      // Ya suena: el navegador ha dado permiso y no hacen falta más reintentos.
      if (this.musicEl === el && !el.paused) this.removeUnlockListeners();
    }).catch(() => {
      // Sin gesto válido todavía: se reintenta en el siguiente.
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
    // La misma pista no se reinicia; si se quedó parada (rechazada antes de un gesto), se reintenta.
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
        // Sin permiso todavía: `resumeMusic` la reintenta en el siguiente gesto.
      });
    });

    // Crossfade if there was previous music
    if (this.musicEl && this.musicUrl !== def.url) {
      const fadeMs = opts?.fadeMs ?? DEFAULT_FADE_MS;
      this.crossfade(this.musicEl, newEl, fadeMs);
    }
    // La pista pedida es ya la actual: otra petición durante el fundido parte de ella, no de la que se apaga.
    // La URL pedida (no `src`, que el navegador hace absoluta): así la misma pista no se vuelve a pedir.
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

  /** Efectos (y voces) que sonaban al entrar en pausa: siguen por donde iban al salir. La música no se para. */
  private held: HTMLAudioElement[] = [];

  setPaused(paused: boolean): void {
    if (paused) {
      this.held = [...this.sfxPool.values()].flat().filter((el) => !el.paused && !el.ended);
      this.held.forEach((el) => el.pause());
      return;
    }
    // Uno reutilizado durante la pausa (el sonido de prueba) ya no es el que se detuvo.
    this.held.forEach((el) => { if (el.paused && !el.ended && el.currentTime > 0) void el.play().catch(() => undefined); });
    this.held = [];
  }

  async preload(urls: string[]): Promise<void> {
    if (!this.isBrowser) return;

    await Promise.all(
      urls.map(
        (url) =>
          new Promise<void>((resolve) => {
            const audio = new Audio(url);
            audio.preload = "auto";
            const onReady = () => {
              audio.removeEventListener("canplaythrough", onReady);
              resolve();
            };
            audio.addEventListener("canplaythrough", onReady, { once: true });
            setTimeout(() => {
              audio.removeEventListener("canplaythrough", onReady);
              resolve();
            }, 5000);
            audio.load();
          })
      )
    );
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

export const webAudioAdapter = new WebAudioAdapter();

// Persistence helper
import {
  loadAudioSettings,
  saveAudioSettings,
  type AudioSettingsStore,
} from "@pointclick-engine/engine-core";
import { localStorageAdapter } from "./platform-web";

export function bindAudioPersistence(store: AudioSettingsStore): () => void {
  const persisted = loadAudioSettings(localStorageAdapter);
  if (persisted) store.hydrate(persisted);

  let timeout: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = store.subscribe((settings) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(
      () => saveAudioSettings(localStorageAdapter, settings),
      250
    );
  });

  return () => {
    if (timeout) clearTimeout(timeout);
    unsubscribe();
  };
}
