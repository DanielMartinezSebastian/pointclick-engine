import { usePartyStore, type PartyMember } from "./partyStore";
import type { GameVec3, InventorySlotsState, PlacedSceneItem } from "../types";
import { sceneRegistry, toRuntimeScene } from "../runtime/registry";
import type { KeyValueStoragePort } from "./gameStatePersistence";
import { useInventoryStateStore } from "./inventoryStore";
import { usePlacedItemsStateStore } from "./placedItemsReactiveStore";
import { useSceneStore } from "./sceneStore";
import { useWorldStateStore, type FlagValue } from "./worldStateStore";
import { useSceneAnimationStore } from "./sceneAnimationStore";

/** Current version of the save format. Raise it when `GameSnapshot` changes, and add its migration. */
export const SAVE_FORMAT_VERSION = 1;

/** Default key of the single saved game. */
export const SAVE_STORAGE_KEY = "pointclick-save";

/**
 * A complete snapshot of the game (what `JSON.stringify` serialises, `version` first).
 *
 * `playerPosition` is OPTIONAL: when it is missing there is no stored position, and `applySnapshot` uses the default spawn of the scene (the 0.5.0
 * format did not store it).
 */
export interface GameSnapshot {
  version: number;
  sceneId: string;
  playerPosition?: GameVec3;
  inventory: InventorySlotsState;
  placedItems: PlacedSceneItem[];
  seededSceneIds: string[];
  flags: Record<string, FlagValue>;
  visitedSceneIds: string[];
  /** The playable characters, if there is more than one. */
  party?: { active: string; members: Record<string, PartyMember> };
  /** The host's own state (the doors of a demo, for example). Opaque to the core. */
  extra?: Record<string, unknown>;
}

export type SaveOptions = { key?: string };

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Reads the stores and builds the snapshot (copies; it shares no references with the stores). */
export function captureSnapshot(extra?: Record<string, unknown>): GameSnapshot {
  const scene = useSceneStore.getState();
  const world = useWorldStateStore.getState();
  const placed = usePlacedItemsStateStore.getState();
  const snapshot: GameSnapshot = {
    version: SAVE_FORMAT_VERSION,
    sceneId: scene.sceneId,
    playerPosition: [...scene.playerPosition] as GameVec3,
    inventory: cloneJson(useInventoryStateStore.getState().slots),
    placedItems: cloneJson(placed.items),
    seededSceneIds: [...placed.seededSceneIds],
    flags: { ...world.flags },
    visitedSceneIds: [...world.visitedSceneIds],
  };
  const { active, members } = usePartyStore.getState();
  if (active !== null) snapshot.party = cloneJson({ active, members });
  if (extra) snapshot.extra = extra;
  return snapshot;
}

/**
 * Restores the snapshot. In order: inventory, placed items and scenes that already had theirs, flags and visited scenes and, LAST, the scene
 * (`setScene` with the stored position or the default spawn), so that whatever is evaluated on entering sees the state already restored. If the scene
 * is not registered it does not change scene, warns and returns `false` (the rest of the state is already restored).
 */
export function applySnapshot(snapshot: GameSnapshot): boolean {
  restoring = true;
  try { return restore(snapshot); } finally { restoring = false; }
}

let restoring = false;
/** A saved game is being put in place: changing scene is not leaving the previous one. */
export const isRestoringSnapshot = () => restoring;

function restore(snapshot: GameSnapshot): boolean {
  // The scene is checked before touching anything: a snapshot that cannot be applied whole is not applied halfway.
  const sceneConfig = sceneRegistry.get(snapshot.sceneId);
  if (!sceneConfig) {
    console.warn(`[save] applySnapshot — scene not registered: ${snapshot.sceneId}`);
    return false;
  }

  // The state is restored before setting the scene, so that the rules evaluated on entering see it.
  const slots = cloneJson(snapshot.inventory);
  useInventoryStateStore.setState({ slots, slotCount: slots.length });

  if (snapshot.party) usePartyStore.getState().setParty(snapshot.party.active, cloneJson(snapshot.party.members));
  else usePartyStore.getState().reset();

  const placed = usePlacedItemsStateStore.getState();
  placed.setItems(cloneJson(snapshot.placedItems));
  placed.setSeededSceneIds(snapshot.seededSceneIds);

  useWorldStateStore.getState().setAll({
    flags: snapshot.flags,
    visitedSceneIds: snapshot.visitedSceneIds,
  });

  const { sceneId, setScene, placePlayer } = useSceneStore.getState();
  setScene(sceneConfig.id, toRuntimeScene(sceneConfig), snapshot.playerPosition);
  // In the same scene the renderer sees no change: it has to be asked to place the player again.
  if (sceneId === sceneConfig.id) placePlayer(snapshot.playerPosition ?? sceneConfig.playerSpawn);
  return true;
}

/** Stores the current snapshot as JSON under a single key. */
export function saveGame(
  storage: KeyValueStoragePort,
  opts: SaveOptions & { extra?: Record<string, unknown> } = {},
): void {
  storage.setItem(opts.key ?? SAVE_STORAGE_KEY, JSON.stringify(captureSnapshot(opts.extra)));
}

// ---------------------------------------------------------------------------
// Migrations by version
// ---------------------------------------------------------------------------

export type SnapshotMigration = (snapshot: Record<string, unknown>) => Record<string, unknown>;

/**
 * Table `{ [fromVersion]: migration to fromVersion + 1 }`. Empty today: there is only v1. On raising `SAVE_FORMAT_VERSION` to N, add the entry N-1.
 */
export const SAVE_MIGRATIONS: Record<number, SnapshotMigration> = {};

/**
 * Chains the migrations from `raw.version` to `target`. Returns null if a link is missing or the version is invalid / above `target`. `target` and
 * `migrations` can be injected, to test the mechanism.
 */
export function applySaveMigrations(
  raw: Record<string, unknown>,
  target: number = SAVE_FORMAT_VERSION,
  migrations: Record<number, SnapshotMigration> = SAVE_MIGRATIONS,
): Record<string, unknown> | null {
  let current = raw;
  let version = current.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (version > target) return null;
  while (version < target) {
    const step: SnapshotMigration | undefined = migrations[version];
    if (!step) return null;
    version += 1;
    current = { ...step(current), version };
  }
  return current;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrArr = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === "string");

function isValidSnapshot(v: Record<string, unknown>): boolean {
  const pos = v.playerPosition;
  return (
    typeof v.sceneId === "string" &&
    Array.isArray(v.inventory) &&
    Array.isArray(v.placedItems) &&
    isStrArr(v.seededSceneIds) &&
    isObj(v.flags) &&
    isStrArr(v.visitedSceneIds) &&
    (pos === undefined ||
      (Array.isArray(pos) && pos.length === 3 && pos.every((n) => typeof n === "number"))) &&
    (v.party === undefined || (isObj(v.party) && typeof v.party.active === "string" && isObj(v.party.members))) &&
    (v.extra === undefined || isObj(v.extra))
  );
}

/** Migrates and checks a snapshot already read; null if it is no good (unexpected shape, later version or no migration). */
export function parseSnapshot(value: unknown): GameSnapshot | null {
  if (!isObj(value)) return null;
  const migrated = applySaveMigrations(value);
  return migrated && isValidSnapshot(migrated) ? (migrated as unknown as GameSnapshot) : null;
}

/**
 * Reads and checks the saved game. Returns null if there is none, or for invalid JSON, an unexpected shape, a version above the supported one or
 * without a migration. Never throws.
 */
export function loadGame(storage: KeyValueStoragePort, opts: SaveOptions = {}): GameSnapshot | null {
  try {
    const text = storage.getItem(opts.key ?? SAVE_STORAGE_KEY);
    if (!text) return null;
    return parseSnapshot(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Deletes ONLY the save key (never `clear()`). If the port has no `removeItem`, it leaves it empty (`loadGame` takes an empty string as "no saved
 * game").
 */
export function clearSave(storage: KeyValueStoragePort, opts: SaveOptions = {}): void {
  const key = opts.key ?? SAVE_STORAGE_KEY;
  if (storage.removeItem) storage.removeItem(key);
  else storage.setItem(key, "");
}

/** Empties the stores of the game (inventory at its current size, items, scenes already seeded, world). It does not change scene. */
export function resetGameState(): void {
  useInventoryStateStore.getState().reset();
  usePlacedItemsStateStore.getState().reset();
  useWorldStateStore.getState().reset();
  useSceneAnimationStore.getState().reset();
  usePartyStore.getState().reset();
}
