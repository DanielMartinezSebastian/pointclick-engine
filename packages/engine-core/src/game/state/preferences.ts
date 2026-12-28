import type { KeyValueStoragePort } from "./gameStatePersistence";

export interface PreferencesOptions<T extends object> {
  /** Clave de guardado, aparte de las partidas: cargar una no cambia las preferencias. */
  key: string;
  defaults: T;
  /**
   * Cómo se lee lo guardado de un campo; `undefined`, el valor por defecto. Sin ella, vale lo que sea del mismo tipo que el
   * valor por defecto.
   */
  read?: { [K in keyof T]?: (value: unknown) => T[K] | undefined };
}

export interface Preferences<T extends object> {
  readonly defaults: Readonly<T>;
  /** Lo elegido. Se lee del almacén la primera vez que se pide. */
  get(): Readonly<T>;
  /** Cambia unos campos, los guarda y avisa. */
  set(change: Partial<T>): void;
  /** Vuelve a los valores por defecto, salvo los campos de `keep`. */
  reset(keep?: readonly (keyof T)[]): void;
  subscribe(listener: () => void): () => void;
}

/**
 * Preferencias de quien juega (idioma, subtítulos, tamaño del texto…). Un almacén vacío, roto, con campos de otra versión o que no
 * deja escribir no rompe nada: valen los valores por defecto, y lo que se elija dura lo que la página.
 */
export function createPreferences<T extends object>(storage: KeyValueStoragePort, { key, defaults, read = {} }: PreferencesOptions<T>): Preferences<T> {
  const listeners = new Set<() => void>();
  let known: T | null = null;
  const load = (): T => {
    let found: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(storage.getItem(key) ?? "{}");
      if (typeof parsed === "object" && parsed !== null) found = parsed as Record<string, unknown>;
    } catch { /* ilegible: los valores por defecto */ }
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
    try { storage.setItem(key, JSON.stringify(next)); } catch { /* sin sitio o sin permiso: duran lo que la página */ }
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
