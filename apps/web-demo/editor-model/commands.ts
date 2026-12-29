import type { GameVec2, GameVec3 } from "@pointclick-engine/engine-core";
import type { EntityKind, SceneDoc } from "./sceneDoc";

/** Path inside the document: object keys and list indices. */
export type DocPath = readonly (string | number)[];

/**
 * A pure, reversible edit. They all come down to changing the value of a path (`before` -> `after`), so undoing leaves the document identical, and
 * two steps on the same path merge into one (a drag).
 */
export interface Command {
  label: string;
  path: DocPath;
  /** `undefined`: the key did not exist. */
  before: unknown;
  after: unknown;
  apply(doc: SceneDoc): SceneDoc;
  revert(doc: SceneDoc): SceneDoc;
}

export function getIn(value: unknown, path: DocPath): unknown {
  let at = value;
  for (const key of path) {
    if (at === null || typeof at !== "object") return undefined;
    at = (at as Record<string | number, unknown>)[key];
  }
  return at;
}

/** It only copies what is on the path; `undefined` removes the key. It does not mutate `value`. */
export function setIn<T>(value: T, path: DocPath, next: unknown): T {
  if (path.length === 0) return next as T;
  const [key, ...rest] = path;
  const node = (value ?? (typeof key === "number" ? [] : {})) as Record<string | number, unknown>;
  const child = setIn(node[key], rest, next);
  if (Array.isArray(node)) {
    if (child === undefined) throw new Error(`setIn: no se quita el índice ${String(key)} de una lista; cambia la lista entera`);
    const copy = node.slice();
    copy[key as number] = child;
    return copy as T;
  }
  const copy = { ...node };
  if (child === undefined) delete copy[key];
  else copy[key] = child;
  return copy as T;
}

/** Changes the value of `path`. The previous one is taken from `doc`, the state in which the command is created. */
export function setAt(doc: SceneDoc, path: DocPath, after: unknown, label = `Cambiar ${path.join(".")}`): Command {
  const before = getIn(doc, path);
  // Removing a key changes its whole object: on undoing it goes back to its place, not to the end (the diff of the JSON).
  if (after === undefined && before !== undefined && path.length > 0) {
    const parent = path.slice(0, -1);
    return setAt(doc, parent, setIn(getIn(doc, parent), path.slice(-1), undefined), label);
  }
  return {
    label, path, before, after,
    apply: (d) => setIn(d, path, after),
    revert: (d) => setIn(d, path, before),
  };
}

/** Two commands in a row on the same path: a single one, from the first `before` to the last `after`. */
export function mergeCommands(first: Command, next: Command): Command | undefined {
  if (first.path.length !== next.path.length || first.path.some((k, i) => k !== next.path[i])) return undefined;
  // Two batches with the same key (a drag of several things): their values are absolute, so the first one is enough to undo.
  if (first.path[0] === BATCH) return { ...next, label: next.label, before: first.before, revert: first.revert };
  const { path, before } = first, { after } = next;
  return { label: next.label, path, before, after, apply: (d) => setIn(d, path, after), revert: (d) => setIn(d, path, before) };
}

const BATCH = "__batch";

/**
 * Several edits as a single step (moving, duplicating or deleting a selection). Each command is created over the document the previous ones leave
 * (`makers`), so two deletions in the same list do not tread on each other. `key` merges batches in a row (a drag of several things).
 */
export function batch(doc: SceneDoc, label: string, key: string, makers: ((d: SceneDoc) => Command)[]): Command {
  const commands: Command[] = [];
  let at = doc;
  for (const make of makers) {
    const command = make(at);
    commands.push(command);
    at = command.apply(at);
  }
  return {
    label, path: [BATCH, key], before: commands, after: undefined,
    apply: (d) => commands.reduce((acc, c) => c.apply(acc), d),
    revert: (d) => commands.reduceRight((acc, c) => c.revert(acc), d),
  };
}

/** Where each kind of entity lives in the document. Lists have a list path; single ones, their own. */
const COLLECTIONS: Partial<Record<EntityKind, DocPath>> = {
  wall: ["walls"], interaction: ["interactions"], transition: ["transitions"], hotspot: ["hotspots"], npc: ["npcs"],
  item: ["items"], overlay: ["overlays"], light: ["lighting", "lights"], particles: ["lighting", "particles"],
  "shadow-wall": ["lighting", "shadowWalls"], plane: ["planes"], atmosphere: ["atmosphere"],
};
const SINGLES: Partial<Record<EntityKind, DocPath>> = {
  scene: [], background: [], spawn: ["playerSpawn"], ground: ["ground"], camera: ["camera"], "depth-scale": ["depthScale"],
  lighting: ["lighting"], "player-light": ["playerLight"], "character-surface": ["characterSurface"],
};

export interface EntityRef {
  kind: EntityKind;
  id: string;
}

/** Unique key of an entity (ids are only unique within their type). */
export const entityKey = (ref: EntityRef) => `${ref.kind}:${ref.id}`;

export const collectionPath = (kind: EntityKind): DocPath | undefined => COLLECTIONS[kind];

/** Path of the entity, or `undefined` if it is not in the document. */
export function entityPath(doc: SceneDoc, ref: EntityRef): DocPath | undefined {
  const single = SINGLES[ref.kind];
  if (single) return single;
  const list = COLLECTIONS[ref.kind]!;
  const index = ((getIn(doc, list) as { id: string }[] | undefined) ?? []).findIndex((e) => e.id === ref.id);
  return index < 0 ? undefined : [...list, index];
}

function requirePath(doc: SceneDoc, ref: EntityRef): DocPath {
  const path = entityPath(doc, ref);
  if (!path) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  return path;
}

/** Field with the world position of each type (the start is the position itself). */
function positionPath(doc: SceneDoc, ref: EntityRef): DocPath {
  const path = requirePath(doc, ref);
  if (ref.kind === "spawn") return path;
  return [...path, ref.kind === "item" ? "worldPosition" : "position"];
}

/** Moving an entity. With the same `path`, a drag merges into one step (`History.push` with `coalesce`). */
export const move = (doc: SceneDoc, ref: EntityRef, position: GameVec3) =>
  setAt(doc, positionPath(doc, ref), [...position], `Mover ${ref.id}`);

/** Moving a vertex of a polygon (walkable area, mask, silhouette…): `polygon` is the path of the list. */
export const moveVertex = (doc: SceneDoc, polygon: DocPath, index: number, point: GameVec2) =>
  setAt(doc, [...polygon, index], [...point], `Mover vértice ${index}`);

/** Changing a property of an entity by its relative path (`["halo", "strength"]`). `undefined` removes it. */
export const setProperty = (doc: SceneDoc, ref: EntityRef, property: DocPath, value: unknown) =>
  setAt(doc, [...requirePath(doc, ref), ...property], value, `Cambiar ${property.join(".")} de ${ref.id}`);

/**
 * Changes the whole list of a type. If it did not exist (or its parents), the command starts from the highest one missing, so that undoing does not
 * leave an empty `lighting: {}`.
 */
function setCollection(doc: SceneDoc, kind: EntityKind, next: { id: string }[], label: string): Command {
  const list = COLLECTIONS[kind];
  if (!list) throw new Error(`${kind} no es una lista`);
  let base = list.length;
  while (base > 1 && getIn(doc, list.slice(0, base - 1)) === undefined) base--;
  const root = list.slice(0, base);
  const after = setIn(getIn(doc, root), list.slice(base), next);
  return setAt(doc, root, after, label);
}

const listOf = (doc: SceneDoc, kind: EntityKind) => ((getIn(doc, COLLECTIONS[kind] ?? []) as { id: string }[] | undefined) ?? []);

/** Adding an entity (at the end, or at `index`). Its id cannot be repeated within its type. */
export function add(doc: SceneDoc, kind: EntityKind, entity: { id: string }, index?: number): Command {
  const list = listOf(doc, kind);
  if (list.some((e) => e.id === entity.id)) throw new Error(`Ya hay ${kind}:${entity.id}`);
  const next = list.slice();
  next.splice(index ?? next.length, 0, structuredClone(entity));
  return setCollection(doc, kind, next, `Añadir ${entity.id}`);
}

/** A free id within its type, from another: `lamp` -> `lamp-2`, `lamp-3`… */
export function freeId(doc: SceneDoc, kind: EntityKind, from: string): string {
  const taken = new Set(listOf(doc, kind).map((e) => e.id));
  const stem = from.replace(/-\d+$/, "");
  for (let n = 2; ; n++) if (!taken.has(`${stem}-${n}`)) return `${stem}-${n}`;
}

/** Duplicating right after the original, with a free id (or `newId`). */
export function duplicate(doc: SceneDoc, ref: EntityRef, newId = freeId(doc, ref.kind, ref.id)): Command {
  const list = listOf(doc, ref.kind);
  const index = list.findIndex((e) => e.id === ref.id);
  if (index < 0) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  return { ...add(doc, ref.kind, { ...list[index], id: newId }, index + 1), label: `Duplicar ${ref.id}` };
}

/** Deleting. Undoing puts it back in its place. */
export function remove(doc: SceneDoc, ref: EntityRef): Command {
  const list = listOf(doc, ref.kind);
  if (!list.some((e) => e.id === ref.id)) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  return setCollection(doc, ref.kind, list.filter((e) => e.id !== ref.id), `Borrar ${ref.id}`);
}

/** Taking an entity to another position of its list (the order of planes and layers matters). */
export function reorder(doc: SceneDoc, ref: EntityRef, toIndex: number): Command {
  const next = listOf(doc, ref.kind).slice();
  const from = next.findIndex((e) => e.id === ref.id);
  if (from < 0) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  const [entity] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, entity);
  return setCollection(doc, ref.kind, next, `Reordenar ${ref.id}`);
}
