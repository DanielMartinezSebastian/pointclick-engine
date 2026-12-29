import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from "../types";
import { createAudioSettingsStore, type AudioSettingsStore } from "./audioSettingsStore";
import type { KeyValueStoragePort } from "./gameStatePersistence";
import { createPreferences, type PreferencesOptions } from "./preferences";

/** Lo que todo juego deja ajustar, además de los volúmenes. */
export interface CommonSettings {
  /** El idioma elegido; `null`, el que entienda quien juega. */
  language: string | null;
  subtitles: boolean;
}
export type SettingsVolumes = Required<Omit<AudioSettings, "currentMusicTrackUrl">>;
export interface GameLanguage<L extends string = string> {
  id: L;
  /** Su nombre, en él mismo. */
  label: string;
  /** Otros códigos que también lo entienden (`ca`, `eu` y `gl`, el español). */
  also?: readonly string[];
}

export interface GameSettingsOptions<T extends object, L extends string> {
  /** Clave de guardado, aparte de las partidas: cargar una no cambia los ajustes. */
  key: string;
  /** Los idiomas del juego, en el orden del menú. El primero es el de antes de llegar al navegador. */
  languages: readonly GameLanguage<L>[];
  /** Si no se entiende ninguno. Por defecto, inglés si lo hay; si no, el primero. */
  fallback?: L;
  /** Lo que prefiere quien juega, de más a menos (el renderer da `webLanguages`). */
  preferred?: () => readonly string[];
  /** Ajustes propios del juego y sus valores por defecto. También puede cambiar el de `subtitles`. */
  defaults?: T & { subtitles?: boolean };
  /** Cómo se leen los propios (ver `createPreferences`). */
  read?: PreferencesOptions<T>["read"];
  volumes?: Partial<SettingsVolumes>;
  /** Lo que guardaba con otras claves una versión anterior: se mira una vez, si aún no hay volúmenes guardados con esta. */
  inherit?: (storage: KeyValueStoragePort) => Partial<T & CommonSettings> & { audio?: Partial<AudioSettings> | null };
}

export interface GameSettings<T extends object = object, L extends string = string> {
  readonly languages: readonly GameLanguage<L>[];
  readonly defaults: Readonly<T & CommonSettings>;
  /** Los volúmenes: para el reproductor, las voces y los controles. Se guardan solos tras `start`. */
  readonly volumes: AudioSettingsStore;
  get(): Readonly<T & CommonSettings>;
  set(change: Partial<T & CommonSettings>): void;
  subscribe(listener: () => void): () => void;
  /** El idioma del juego: el elegido o el que entienda quien juega. */
  language(): L;
  /** Recupera los volúmenes, ya en el navegador. Llamarla más de una vez no hace nada. */
  start(): void;
  /** Todo como al principio, menos el idioma. */
  reset(): void;
}

const MUTES = ["masterMuted", "musicMuted", "sfxMuted", "voiceMuted"] as const;
const level = (value: unknown, fallback: number) => (typeof value === "number" && value >= 0 && value <= 1 ? value : fallback);
const volumesOf = (from: Partial<AudioSettings>, base: SettingsVolumes): SettingsVolumes => ({
  ...Object.fromEntries(MUTES.map((name) => [name, typeof from[name] === "boolean" ? from[name] : base[name]])) as Pick<SettingsVolumes, (typeof MUTES)[number]>,
  masterVolume: level(from.masterVolume, base.masterVolume),
  musicVolume: level(from.musicVolume, base.musicVolume),
  sfxVolume: level(from.sfxVolume, base.sfxVolume),
  voiceVolume: level(from.voiceVolume, base.voiceVolume),
});

/** El primero de `wanted` que el juego habla. Pura. */
export function matchLanguage<L extends string>(wanted: readonly string[], languages: readonly GameLanguage<L>[], fallback?: L): L {
  for (const tag of wanted) {
    const base = tag.toLowerCase().split("-")[0]!, found = languages.find(({ id, also }) => id.toLowerCase() === tag.toLowerCase() || id === base || also?.includes(base));
    if (found) return found.id;
  }
  return fallback ?? languages.find(({ id }) => id === "en")?.id ?? languages[0]!.id;
}

/**
 * Los ajustes de un juego en un solo sitio: volúmenes, idioma, subtítulos y los suyos propios. Se guardan juntos y se recuperan validados: un
 * almacén vacío, roto o bloqueado no rompe nada.
 */
export function createGameSettings<T extends object = object, L extends string = string>(
  storage: KeyValueStoragePort,
  { key, languages, fallback, preferred = () => [], defaults, read, volumes = {}, inherit }: GameSettingsOptions<T, L>,
): GameSettings<T, L> {
  type All = T & CommonSettings & { audio: SettingsVolumes | null };
  const base = volumesOf(volumes, { ...DEFAULT_AUDIO_SETTINGS, voiceMuted: false, voiceVolume: 1 });
  const initial = { language: null, subtitles: true, ...defaults, audio: null } as unknown as All;
  const store = createPreferences<All>(storage, {
    key, defaults: initial,
    read: {
      ...read,
      language: (value: unknown) => (typeof value === "string" ? value : undefined),
      audio: (value: unknown) => (typeof value === "object" && value !== null ? volumesOf(value, base) : undefined),
    } as PreferencesOptions<All>["read"],
  });
  const audio = createAudioSettingsStore(base);
  let started = false;

  return {
    languages, defaults: initial, volumes: audio,
    get: store.get,
    set: (change) => store.set(change as Partial<All>),
    subscribe: store.subscribe,
    language: () => languages.find(({ id }) => id === store.get().language)?.id ?? matchLanguage(preferred(), languages, fallback),
    start() {
      if (started) return;
      started = true;
      if (store.get().audio === null && inherit) {
        let before: ReturnType<typeof inherit> = {};
        try { before = inherit(storage); } catch { /* ilegible: se empieza de nuevo */ }
        const { audio: old, ...rest } = before, now = store.get() as Record<string, unknown>, first = initial as Record<string, unknown>;
        // Lo que ya esté elegido con la clave de ahora manda.
        const fresh = Object.fromEntries(Object.entries(rest).filter(([name, value]) => value !== undefined && now[name] === first[name]));
        store.set({ ...fresh, audio: volumesOf(old ?? {}, base) } as unknown as Partial<All>);
      }
      audio.hydrate(store.get().audio ?? base);
      audio.subscribe((next) => store.set({ audio: volumesOf(next, base) } as unknown as Partial<All>));
    },
    reset() {
      audio.hydrate(base);
      store.reset(["language", "audio"]);
    },
  };
}
