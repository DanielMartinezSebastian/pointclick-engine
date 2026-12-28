// Preferencias de quien juega (sonido, subtítulos y tamaño del texto), comunes a las demos de BASS. Viven en este
// navegador y aparte de las partidas: cargar una no las cambia.
import { useSyncExternalStore } from "react";
import { createAudioSettingsStore, createPreferences, DEFAULT_AUDIO_SETTINGS, type AudioSettings } from "@pointclick-engine/engine-core";
import { usePreferences } from "@pointclick-engine/engine-renderer-r3f";
import { frameOf, SIMPLE, type FrameId } from "../../components/monitor/monitors";
import { NO_SCREEN, screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";
import { localStorageAdapter } from "../../lib/platform-web";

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
const number = (value: unknown, fallback: number) => (typeof value === "number" && value >= 0 && value <= 1 ? value : fallback);
type Volumes = Pick<AudioSettings, "masterMuted" | "masterVolume" | "musicVolume" | "sfxVolume"> & { voiceVolume: number };
const volumes = (from: Partial<AudioSettings>): Volumes => ({
  masterMuted: from.masterMuted === true, masterVolume: number(from.masterVolume, AUDIO.masterVolume), musicVolume: number(from.musicVolume, AUDIO.musicVolume),
  sfxVolume: number(from.sfxVolume, AUDIO.sfxVolume), voiceVolume: number(from.voiceVolume, 1),
});
/** Los volúmenes los lleva su almacén; aquí solo se guardan. */
const store = createPreferences<BassPreferences & { audio: Volumes }>(localStorageAdapter, {
  key: "pointclick-bass:settings", defaults: { ...DEFAULTS, audio: volumes({}) },
  read: {
    language: (value) => (typeof value === "string" ? value : undefined), frame: (value) => frameOf(value as FrameId),
    screen: (value) => screenChoice({ screen: value as string }).screen, tint: (value) => screenChoice({ tint: value as string }).tint, strength: (value) => screenChoice({ strength: value as number }).strength,
    audio: (value) => volumes((value ?? {}) as Partial<AudioSettings>),
  },
});
let bound = false;
/** Recupera los volúmenes, una vez y ya en el navegador, y los guarda al cambiarlos. */
export function loadBassSettings() {
  if (bound) return;
  bound = true;
  bassAudioSettings.hydrate(store.get().audio);
  bassAudioSettings.subscribe((audio) => store.set({ audio: volumes(audio) }));
}
export const setBassPreferences = (next: Partial<BassPreferences>) => store.set(next);
export function resetBassSettings() { bassAudioSettings.hydrate(AUDIO); store.reset(["language"]); }
export const getBassPreferences = (): BassPreferences => store.get(), subscribeBassPreferences = store.subscribe;
export const useBassPreferences = (): BassPreferences => usePreferences(store);
export const useBassAudio = () => useSyncExternalStore((l) => bassAudioSettings.subscribe(l), bassAudioSettings.getState, () => AUDIO);
