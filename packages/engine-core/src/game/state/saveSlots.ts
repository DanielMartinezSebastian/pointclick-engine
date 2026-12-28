import type { KeyValueStoragePort } from "./gameStatePersistence";
import { parseSnapshot, SAVE_FORMAT_VERSION, type GameSnapshot } from "./saveGame";

/** Lo que enseña un menú de cada partida, sin tener que cargarla. */
export interface SaveSlotInfo {
  name: string;
  sceneId: string;
  /** Fecha del guardado (ms desde 1970). */
  savedAt: number;
  /** Tiempo jugado (ms). */
  playedMs: number;
  /** Miniatura como `data:` URL. */
  thumbnail?: string;
}

/**
 * Estado de una ranura. `corrupt`: hay algo que no se puede leer; `incompatible`: la guardó una versión
 * posterior (o sin migración). Ninguna de las dos se borra sola.
 */
export type SaveSlot =
  | { index: number; status: "empty" | "corrupt" | "incompatible" }
  | { index: number; status: "saved"; info: SaveSlotInfo };

export type SaveSlotResult = { ok: true } | { ok: false; error: unknown };

/** Cómo es la partida de un juego que no guarda la instantánea del motor (`GameSnapshot`). */
export interface SaveFormat<T> {
  /** Comprueba lo leído: la partida, `"incompatible"` si es de otra versión, o `null` si no vale. */
  parse(value: unknown): T | "incompatible" | null;
  /** El sitio que enseña el menú (`SaveSlotInfo.sceneId`). */
  sceneId(snapshot: T): string;
  /** Entiende lo guardado con un formato anterior a estas ranuras, y lo devuelve como `{ info, snapshot }`. */
  upgrade?(stored: Record<string, unknown>): { info: unknown; snapshot: unknown } | null;
}

/** El número de la ranura, o la automática: va aparte y no sale en `list`. */
export type SaveSlotId = number | "auto";
export interface SavedGame<T> { snapshot: T; info: SaveSlotInfo }

export interface SaveSlotsOptions<T = GameSnapshot> {
  /** Por defecto, la instantánea del motor. */
  format?: SaveFormat<T>;
  /** Separa las partidas de cada juego (y de cada versión de su contenido, si las hace incompatibles). */
  gameId: string;
  /** Número de ranuras. Por defecto, seis. */
  count?: number;
}

export interface SaveSlots<T = GameSnapshot> {
  readonly count: number;
  list(): SaveSlot[];
  /** La partida guardada más reciente que se puede cargar. */
  latest(): Extract<SaveSlot, { status: "saved" }> | null;
  /**
   * Guarda y comprueba que ha quedado escrito. Si no cabe, prueba sin miniatura; si tampoco, la ranura
   * conserva lo que tenía. Nunca lanza.
   */
  save(index: SaveSlotId, snapshot: T, info: Omit<SaveSlotInfo, "sceneId">): SaveSlotResult;
  load(index: SaveSlotId): T | null;
  /** La partida con su ficha. */
  open(index: SaveSlotId): SavedGame<T> | null;
  remove(index: SaveSlotId): void;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function parseInfo(value: unknown, sceneId: string): SaveSlotInfo {
  const info = isObj(value) ? value : {};
  const number = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  return {
    name: typeof info.name === "string" ? info.name : "",
    sceneId,
    savedAt: number(info.savedAt),
    playedMs: number(info.playedMs),
    ...(typeof info.thumbnail === "string" && info.thumbnail.startsWith("data:image/") ? { thumbnail: info.thumbnail } : {}),
  };
}

const ENGINE_FORMAT: SaveFormat<GameSnapshot> = {
  parse(value) {
    const snapshot = parseSnapshot(value);
    if (snapshot) return snapshot;
    const version = isObj(value) ? value.version : undefined;
    return typeof version === "number" && version !== SAVE_FORMAT_VERSION ? "incompatible" : null;
  },
  sceneId: ({ sceneId }) => sceneId,
};

/** Ranuras de guardado sobre un almacén clave-valor: una clave por ranura, con la partida y su ficha. */
export function createSaveSlots<T = GameSnapshot>(storage: KeyValueStoragePort, { gameId, count = 6, format = ENGINE_FORMAT as unknown as SaveFormat<T> }: SaveSlotsOptions<T>): SaveSlots<T> {
  const keyOf = (index: SaveSlotId) => (index === "auto" ? `${gameId}:auto` : `${gameId}:slot-${index}`);
  const valid = (index: SaveSlotId) => index === "auto" || Number.isInteger(index) && index >= 0 && index < count;

  const read = (id: SaveSlotId): { slot: SaveSlot; snapshot: T | null } => {
    const index = id === "auto" ? -1 : id;
    const none = (status: "empty" | "corrupt" | "incompatible") => ({ slot: { index, status }, snapshot: null });
    if (!valid(id)) return none("empty");
    try {
      const text = storage.getItem(keyOf(id));
      if (!text) return none("empty");
      const parsed: unknown = JSON.parse(text);
      if (!isObj(parsed)) return none("corrupt");
      const stored = "snapshot" in parsed ? parsed : format.upgrade?.(parsed);
      const snapshot = stored ? format.parse(stored.snapshot) : null;
      if (snapshot === null) return none("corrupt");
      if (snapshot === "incompatible") return none("incompatible");
      const game = snapshot as T;
      return { slot: { index, status: "saved", info: parseInfo(stored!.info, format.sceneId(game)) }, snapshot: game };
    } catch {
      return none("corrupt");
    }
  };

  const list = () => Array.from({ length: count }, (_, index) => read(index).slot);

  return {
    count,
    list,
    latest: () => list().reduce<Extract<SaveSlot, { status: "saved" }> | null>(
      (best, slot) => (slot.status === "saved" && (!best || slot.info.savedAt > best.info.savedAt) ? slot : best), null),
    save(index, snapshot, { thumbnail, ...info }) {
      if (!valid(index)) return { ok: false, error: new RangeError(`slot ${index}`) };
      let error: unknown;
      for (const image of thumbnail ? [thumbnail, undefined] : [undefined]) {
        const text = JSON.stringify({ info: { ...info, ...(image ? { thumbnail: image } : {}) }, snapshot });
        try {
          storage.setItem(keyOf(index), text);
          if (storage.getItem(keyOf(index)) === text) return { ok: true };
          error = new Error("storage did not keep the save");
        } catch (cause) {
          error = cause;
        }
      }
      return { ok: false, error };
    },
    load: (index) => read(index).snapshot,
    open(index) {
      const { slot, snapshot } = read(index);
      return slot.status === "saved" ? { snapshot: snapshot as T, info: slot.info } : null;
    },
    remove(index) {
      if (!valid(index)) return;
      if (storage.removeItem) storage.removeItem(keyOf(index));
      else storage.setItem(keyOf(index), "");
    },
  };
}
