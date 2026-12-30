import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from "../types";
import { createAudioSettingsStore, type AudioSettingsStore } from "./audioSettingsStore";
import type { KeyValueStoragePort } from "./gameStatePersistence";
import { createPreferences, type PreferencesOptions } from "./preferences";

/** What every game lets players set, besides the volumes. */
export interface CommonSettings {
  /** The chosen language; `null`, one the player understands. */
  language: string | null;
  subtitles: boolean;
  /** Tapping (or the left button) does what holding (or the right one) did, and the other way round. For `useTouchMouseButtons`. */
  swapButtons: boolean;
  /** How long a finger has to be held to count as the other button (ms). For `useTouchMouseButtons`. */
  longPressMs: number;
}
/** Between which times holding makes sense (ms): less is a slow tap, and more is tiring. */
export const LONG_PRESS_RANGE = [200, 1200] as const;
export type SettingsVolumes = Required<Omit<AudioSettings, "currentMusicTrackUrl">>;
export interface GameLanguage<L extends string = string> {
  id: L;
  /** Its name, in the language itself. */
  label: string;
  /** Other codes whose speakers understand it (`ca`, `eu` and `gl`, for Spanish). */
  also?: readonly string[];
}

export interface GameSettingsOptions<T extends object, L extends string> {
  /** Storage key, apart from the saved games: loading one does not change the settings. */
  key: string;
  /** The languages of the game, in the order of the menu. The first is the one used before reaching the browser. */
  languages: readonly GameLanguage<L>[];
  /** If none is understood. By default, English if there is one; if not, the first. */
  fallback?: L;
  /** What the player prefers, from most to least (the renderer provides `webLanguages`). */
  preferred?: () => readonly string[];
  /** Settings of the game's own and their defaults. It can also change that of `subtitles`. */
  defaults?: T & { subtitles?: boolean };
  /** How to read its own (see `createPreferences`). */
  read?: PreferencesOptions<T>["read"];
  volumes?: Partial<SettingsVolumes>;
  /** What an earlier version kept under other keys: looked at once, if there are no volumes stored under this one yet. */
  inherit?: (storage: KeyValueStoragePort) => Partial<T & CommonSettings> & { audio?: Partial<AudioSettings> | null };
}

export interface GameSettings<T extends object = object, L extends string = string> {
  readonly languages: readonly GameLanguage<L>[];
  readonly defaults: Readonly<T & CommonSettings>;
  /** The volumes: for the player, the voices and the controls. They are stored by themselves after `start`. */
  readonly volumes: AudioSettingsStore;
  get(): Readonly<T & CommonSettings>;
  set(change: Partial<T & CommonSettings>): void;
  subscribe(listener: () => void): () => void;
  /** The language of the game: the chosen one or one the player understands. */
  language(): L;
  /** Brings back the volumes, once in the browser. Calling it more than once does nothing. */
  start(): void;
  /** Everything as at the beginning, except the language. */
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

/** The first of `wanted` that the game speaks. Pure. */
export function matchLanguage<L extends string>(wanted: readonly string[], languages: readonly GameLanguage<L>[], fallback?: L): L {
  for (const tag of wanted) {
    const base = tag.toLowerCase().split("-")[0]!, found = languages.find(({ id, also }) => id.toLowerCase() === tag.toLowerCase() || id === base || also?.includes(base));
    if (found) return found.id;
  }
  return fallback ?? languages.find(({ id }) => id === "en")?.id ?? languages[0]!.id;
}

/**
 * The settings of a game in one place: volumes, language, subtitles and its own. They are stored together and checked when read: an empty, broken or
 * blocked storage breaks nothing.
 */
export function createGameSettings<T extends object = object, L extends string = string>(
  storage: KeyValueStoragePort,
  { key, languages, fallback, preferred = () => [], defaults, read, volumes = {}, inherit }: GameSettingsOptions<T, L>,
): GameSettings<T, L> {
  type All = T & CommonSettings & { audio: SettingsVolumes | null };
  const base = volumesOf(volumes, { ...DEFAULT_AUDIO_SETTINGS, voiceMuted: false, voiceVolume: 1 });
  const initial = { language: null, subtitles: true, swapButtons: false, longPressMs: 400, ...defaults, audio: null } as unknown as All;
  const store = createPreferences<All>(storage, {
    key, defaults: initial,
    read: {
      ...read,
      language: (value: unknown) => (typeof value === "string" ? value : undefined),
      longPressMs: (value: unknown) => (typeof value === "number" && value >= LONG_PRESS_RANGE[0] && value <= LONG_PRESS_RANGE[1] ? value : undefined),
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
        try { before = inherit(storage); } catch { /* unreadable: start again */ }
        const { audio: old, ...rest } = before, now = store.get() as Record<string, unknown>, first = initial as Record<string, unknown>;
        // Whatever has already been chosen under the current key rules.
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
