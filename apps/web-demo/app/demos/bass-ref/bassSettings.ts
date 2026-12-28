// Preferencias de quien juega (sonido, subtítulos y tamaño del texto), comunes a las demos de BASS. Viven en este
// navegador y aparte de las partidas: cargar una no las cambia.
import { useSyncExternalStore } from "react";
import { createAudioSettingsStore, DEFAULT_AUDIO_SETTINGS, type AudioSettings } from "@pointclick-engine/engine-core";
import { frameOf, SIMPLE, type FrameId } from "../../components/monitor/monitors";
import { NO_SCREEN, screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";
import { localStorageAdapter } from "../../lib/platform-web";

const KEY = "pointclick-bass:settings";
/** La pantalla antigua (`ScreenChoice`) también es una preferencia. */
export interface BassPreferences extends ScreenChoice {
  /** Idioma elegido; null: el del navegador. */
  language: string | null;
  /** Voces de la edición en CD, en inglés. */
  voices: boolean;
  subtitles: boolean;
  largeText: boolean;
  /** Escritorio: solo el juego, sin marco ni barra nuestros. */
  bareView: boolean;
  /** Escritorio: el juego llena la ventana y la cámara sigue a Foster, en vez de verse la sala entera. */
  fillView: boolean;
  /** Escritorio: el marco de la sala entera, el nuestro o un monitor antiguo. */
  frame: FrameId;
}
const DEFAULTS: BassPreferences = { language: null, voices: true, subtitles: true, largeText: false, bareView: false, fillView: false, frame: SIMPLE, ...NO_SCREEN };
const AUDIO: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS, voiceMuted: false, voiceVolume: 1 };

export const bassAudioSettings = createAudioSettingsStore(AUDIO);
let preferences = DEFAULTS;
const listeners = new Set<() => void>();
const save = () => {
  const { masterMuted, masterVolume, musicVolume, sfxVolume, voiceVolume } = bassAudioSettings.getState();
  try { localStorageAdapter.setItem(KEY, JSON.stringify({ ...preferences, audio: { masterMuted, masterVolume, musicVolume, sfxVolume, voiceVolume } })); } catch { /* Sin sitio: valen para esta visita. */ }
};

const number = (value: unknown, fallback: number) => (typeof value === "number" && value >= 0 && value <= 1 ? value : fallback);
let loaded = false;
/** Lee lo guardado, una vez y ya en el navegador (al montar, para no diferir del HTML del servidor). */
export function loadBassSettings() {
  if (loaded) return;
  loaded = true;
  try {
    const stored = JSON.parse(localStorageAdapter.getItem(KEY) ?? "{}") as Partial<BassPreferences> & { audio?: Partial<AudioSettings> };
    const audio = stored.audio ?? {};
    preferences = { language: typeof stored.language === "string" ? stored.language : null, voices: stored.voices !== false, subtitles: stored.subtitles !== false, largeText: stored.largeText === true, bareView: stored.bareView === true, fillView: stored.fillView === true, frame: frameOf(stored.frame), ...screenChoice(stored) };
    bassAudioSettings.hydrate({
      masterMuted: audio.masterMuted === true, masterVolume: number(audio.masterVolume, AUDIO.masterVolume), musicVolume: number(audio.musicVolume, AUDIO.musicVolume),
      sfxVolume: number(audio.sfxVolume, AUDIO.sfxVolume), voiceVolume: number(audio.voiceVolume, 1),
    });
  } catch { /* Ilegible: los valores por defecto. */ }
  listeners.forEach((l) => l());
  bassAudioSettings.subscribe(save);
}
export function setBassPreferences(next: Partial<BassPreferences>) { preferences = { ...preferences, ...next }; save(); listeners.forEach((l) => l()); }
export function resetBassSettings() { bassAudioSettings.hydrate(AUDIO); setBassPreferences({ ...DEFAULTS, language: preferences.language }); }
export const getBassPreferences = () => preferences;
export const subscribeBassPreferences = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const useBassPreferences = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => preferences, () => DEFAULTS);
export const useBassAudio = () => useSyncExternalStore((l) => bassAudioSettings.subscribe(l), bassAudioSettings.getState, () => AUDIO);
