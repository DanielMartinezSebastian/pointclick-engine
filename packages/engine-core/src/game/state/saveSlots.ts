import type { KeyValueStoragePort } from "./gameStatePersistence";
import { parseSnapshot, SAVE_FORMAT_VERSION, type GameSnapshot } from "./saveGame";

/** What a menu shows of each saved game, without having to load it. */
export interface SaveSlotInfo {
  name: string;
  sceneId: string;
  /** When it was saved (ms since 1970). */
  savedAt: number;
  /** Time played (ms). */
  playedMs: number;
  /** Thumbnail as a `data:` URL. */
  thumbnail?: string;
}

/**
 * State of a slot. `corrupt`: there is something that cannot be read; `incompatible`: a later version saved it (or there is no migration). Neither is
 * deleted by itself.
 */
export type SaveSlot =
  | { index: number; status: "empty" | "corrupt" | "incompatible" }
  | { index: number; status: "saved"; info: SaveSlotInfo };

export type SaveSlotResult = { ok: true } | { ok: false; error: unknown };

/** What a saved game is in a game that does not store the engine's snapshot (`GameSnapshot`). */
export interface SaveFormat<T> {
  /** Checks what has been read: the saved game, `"incompatible"` if it is of another version, or `null` if it is no good. */
  parse(value: unknown): T | "incompatible" | null;
  /** The place the menu shows (`SaveSlotInfo.sceneId`). */
  sceneId(snapshot: T): string;
  /** Understands what was saved in a format older than these slots, and returns it as `{ info, snapshot }`. */
  upgrade?(stored: Record<string, unknown>): { info: unknown; snapshot: unknown } | null;
}

/** The number of the slot, or the automatic one: that one is apart and does not appear in `list`. */
export type SaveSlotId = number | "auto";
export interface SavedGame<T> { snapshot: T; info: SaveSlotInfo }

export interface SaveSlotsOptions<T = GameSnapshot> {
  /** By default, the engine's snapshot. */
  format?: SaveFormat<T>;
  /** Keeps the saved games of each game apart (and of each version of its content, if they are not compatible). */
  gameId: string;
  /** Number of slots. Six by default. */
  count?: number;
}

export interface SaveSlots<T = GameSnapshot> {
  readonly count: number;
  list(): SaveSlot[];
  /** The most recent saved game that can be loaded. */
  latest(): Extract<SaveSlot, { status: "saved" }> | null;
  /**
   * Saves and checks that it has been written. If it does not fit, it tries without the thumbnail; if it still does not, the slot keeps what it had.
   * Never throws.
   */
  save(index: SaveSlotId, snapshot: T, info: Omit<SaveSlotInfo, "sceneId">): SaveSlotResult;
  load(index: SaveSlotId): T | null;
  /** The saved game with its card. */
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

/** Save slots over a key-value storage: one key per slot, with the saved game and its card. */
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
