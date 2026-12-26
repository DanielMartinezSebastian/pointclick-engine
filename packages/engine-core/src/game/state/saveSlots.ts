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

export interface SaveSlotsOptions {
  /** Separa las partidas de cada juego (y de cada versión de su contenido, si las hace incompatibles). */
  gameId: string;
  /** Número de ranuras. Por defecto, seis. */
  count?: number;
}

export interface SaveSlots {
  readonly count: number;
  list(): SaveSlot[];
  /** La partida guardada más reciente que se puede cargar. */
  latest(): Extract<SaveSlot, { status: "saved" }> | null;
  /**
   * Guarda y comprueba que ha quedado escrito. Si no cabe, prueba sin miniatura; si tampoco, la ranura
   * conserva lo que tenía. Nunca lanza.
   */
  save(index: number, snapshot: GameSnapshot, info: Omit<SaveSlotInfo, "sceneId">): SaveSlotResult;
  load(index: number): GameSnapshot | null;
  remove(index: number): void;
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

/** Ranuras de guardado sobre un almacén clave-valor: una clave por ranura, con la partida y su ficha. */
export function createSaveSlots(storage: KeyValueStoragePort, { gameId, count = 6 }: SaveSlotsOptions): SaveSlots {
  const keyOf = (index: number) => `${gameId}:slot-${index}`;
  const valid = (index: number) => Number.isInteger(index) && index >= 0 && index < count;

  const read = (index: number): { slot: SaveSlot; snapshot: GameSnapshot | null } => {
    const none = (status: "empty" | "corrupt" | "incompatible") => ({ slot: { index, status }, snapshot: null });
    if (!valid(index)) return none("empty");
    try {
      const text = storage.getItem(keyOf(index));
      if (!text) return none("empty");
      const parsed: unknown = JSON.parse(text);
      if (!isObj(parsed) || !isObj(parsed.snapshot)) return none("corrupt");
      const snapshot = parseSnapshot(parsed.snapshot);
      if (!snapshot) {
        const { version } = parsed.snapshot;
        return none(typeof version === "number" && version !== SAVE_FORMAT_VERSION ? "incompatible" : "corrupt");
      }
      return { slot: { index, status: "saved", info: parseInfo(parsed.info, snapshot.sceneId) }, snapshot };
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
    remove(index) {
      if (!valid(index)) return;
      if (storage.removeItem) storage.removeItem(keyOf(index));
      else storage.setItem(keyOf(index), "");
    },
  };
}
