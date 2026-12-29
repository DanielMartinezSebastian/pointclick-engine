import { usePauseStore, type AudioSettingsStore } from "@pointclick-engine/engine-core";

export interface VoiceLineCallbacks {
  /** It starts to be heard: the text no longer closes by its length, but when the voice ends. */
  onStart?: () => void;
  /** It has ended whole (it does not come if it is cut with `stop`). */
  onEnd: () => void;
  /** It cannot be heard (no recording, no permission from the browser, muted): let the text last as long as it would without a voice. */
  onFail: () => void;
}

/** A recording: its address, or what was downloaded (`null`, there is none). */
export type VoiceRecording = string | Promise<Blob | null>;

export interface VoicePlayer {
  /** Says a phrase; the previous one is cut. Returns how to stop it. */
  say(recording: VoiceRecording, callbacks: VoiceLineCallbacks): () => void;
  /** Call it inside a gesture (starting to play): Safari on iOS only lets elements play that already played in one. */
  unlock(): void;
}

/** The smallest silence: 8 bits, 8 kHz, one sample. */
const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==";

/**
 * The characters' voice: one phrase at a time, at the volume of the settings, that stops with the pause of the game and goes on from there. It always
 * uses the same audio element.
 */
export function createVoicePlayer(settings: AudioSettingsStore): VoicePlayer {
  let element: HTMLAudioElement | null = null;
  let current: { stop: () => void } | null = null;
  const audio = () => (element ??= new Audio());
  const volume = () => settings.getEffectiveVolume("voice");
  settings.subscribe(() => { if (element) element.volume = volume(); });

  return {
    unlock() {
      const el = audio();
      if (current) return;
      el.src = SILENCE;
      void el.play().catch(() => undefined);
    },
    say(recording, { onStart, onEnd, onFail }) {
      current?.stop();
      let over = false, url = "", owned = false;
      const el = audio();
      const line = { stop: () => finish() };
      const finish = (after?: () => void) => {
        if (over) return;
        over = true;
        offPause();
        el.removeEventListener("ended", ended);
        el.removeEventListener("error", failed);
        if (current === line) { current = null; el.pause(); }
        if (owned) URL.revokeObjectURL(url);
        after?.();
      };
      const ended = () => finish(onEnd), failed = () => finish(onFail);
      const play = () => el.play().then(() => { if (!over) onStart?.(); });
      const offPause = usePauseStore.subscribe(({ paused }) => {
        if (over || !url) return;
        if (paused) el.pause(); else void play().catch(failed);
      });
      current = line;
      void Promise.resolve(recording).then((blob) => {
        if (over) return;
        if (!blob || volume() <= 0) { failed(); return; }
        owned = typeof blob !== "string";
        url = typeof blob === "string" ? blob : URL.createObjectURL(blob);
        el.addEventListener("ended", ended);
        el.addEventListener("error", failed);
        el.src = url;
        el.volume = volume();
        // While paused it waits: it will start afterwards.
        if (!usePauseStore.getState().paused) void play().catch(() => { if (!usePauseStore.getState().paused) failed(); });
      }, failed);
      return line.stop;
    },
  };
}
