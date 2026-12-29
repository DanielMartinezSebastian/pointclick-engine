import type { KeyValueStoragePort } from "./gameStatePersistence";

export interface PreferencesOptions<T extends object> {
  /** Storage key, apart from the saved games: loading one does not change the preferences. */
  key: string;
  defaults: T;
  /** How to read what is stored of a field; `undefined`, the default. Without it, anything of the same type as the default will do. */
  read?: { [K in keyof T]?: (value: unknown) => T[K] | undefined };
}

export interface Preferences<T extends object> {
  readonly defaults: Readonly<T>;
  /** What has been chosen. It is read from the storage the first time it is asked for. */
  get(): Readonly<T>;
  /** Changes some fields, stores them and tells the listeners. */
  set(change: Partial<T>): void;
  /** Goes back to the defaults, except for the fields in `keep`. */
  reset(keep?: readonly (keyof T)[]): void;
  subscribe(listener: () => void): () => void;
}

/**
 * Preferences of the player (language, subtitles, text size…). A storage that is empty, broken, with fields of another version or that cannot be
 * written breaks nothing: the defaults hold, and what is chosen lasts as long as the page.
 */
export function createPreferences<T extends object>(storage: KeyValueStoragePort, { key, defaults, read = {} }: PreferencesOptions<T>): Preferences<T> {
  const listeners = new Set<() => void>();
  let known: T | null = null;
  const load = (): T => {
    let found: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(storage.getItem(key) ?? "{}");
      if (typeof parsed === "object" && parsed !== null) found = parsed as Record<string, unknown>;
    } catch { /* unreadable: the defaults */ }
    const out = { ...defaults };
    for (const field of Object.keys(defaults) as (keyof T & string)[]) {
      if (!Object.prototype.hasOwnProperty.call(found, field)) continue;
      const value = found[field], parse = read[field];
      const chosen = parse ? parse(value) : typeof value === typeof defaults[field] && (value === null) === (defaults[field] === null) ? value as T[typeof field] : undefined;
      if (chosen !== undefined) out[field] = chosen;
    }
    return out;
  };
  const write = (next: T) => {
    known = next;
    try { storage.setItem(key, JSON.stringify(next)); } catch { /* no room or no permission: they last as long as the page */ }
    for (const listener of [...listeners]) listener();
  };
  const get = () => (known ??= load());
  return {
    defaults,
    get,
    set: (change) => write({ ...get(), ...change }),
    reset: (keep = []) => { const now = get(); write({ ...defaults, ...Object.fromEntries(keep.map((field) => [field, now[field]])) }); },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}
