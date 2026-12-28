import { usePauseStore, type AudioSettingsStore } from "@pointclick-engine/engine-core";

export interface VoiceLineCallbacks {
  /** Empieza a oírse: el texto ya no se cierra por su largo, sino al acabar la voz. */
  onStart?: () => void;
  /** Ha terminado entera (no llega si se corta con `stop`). */
  onEnd: () => void;
  /** No se puede oír (sin grabación, sin permiso del navegador, silenciada): que el texto dure lo que duraría sin voz. */
  onFail: () => void;
}

/** Una grabación: su dirección, o lo descargado (`null`, no la hay). */
export type VoiceRecording = string | Promise<Blob | null>;

export interface VoicePlayer {
  /** Dice una frase; la anterior se corta. Devuelve cómo pararla. */
  say(recording: VoiceRecording, callbacks: VoiceLineCallbacks): () => void;
  /** Llamar dentro de un gesto (empezar a jugar): Safari en iOS solo deja sonar a elementos que ya sonaron en uno. */
  unlock(): void;
}

/** Un silencio mínimo: 8 bits, 8 kHz, una muestra. */
const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==";

/**
 * Voz de los personajes: una frase cada vez, con el volumen de los ajustes, que se detiene con la pausa del juego y
 * sigue por donde iba. Usa siempre el mismo elemento de audio.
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
        // En pausa espera: empezará al volver.
        if (!usePauseStore.getState().paused) void play().catch(() => { if (!usePauseStore.getState().paused) failed(); });
      }, failed);
      return line.stop;
    },
  };
}
