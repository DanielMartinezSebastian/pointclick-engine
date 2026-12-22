import type { GameVec2, GameVec3 } from "@pointclick-engine/engine-core";
import type { EntityKind, SceneDoc } from "./sceneDoc";

/** Ruta dentro del documento: claves de objeto e índices de lista. */
export type DocPath = readonly (string | number)[];

/**
 * Una edición pura y reversible (21.02). Todas se reducen a cambiar el valor de una ruta (`before` -> `after`),
 * así deshacer deja el documento idéntico y dos pasos sobre la misma ruta se funden en uno (un arrastre).
 */
export interface Command {
  label: string;
  path: DocPath;
  /** `undefined`: la clave no existía. */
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

/** Copia solo lo que hay en la ruta; `undefined` quita la clave. No muta `value`. */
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

/** Cambia el valor de `path`. El valor de antes se toma de `doc`, el estado en el que se crea el comando. */
export function setAt(doc: SceneDoc, path: DocPath, after: unknown, label = `Cambiar ${path.join(".")}`): Command {
  const before = getIn(doc, path);
  // Quitar una clave cambia su objeto entero: al deshacer vuelve a su sitio, no al final (el diff del JSON).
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

/** Dos comandos seguidos sobre la misma ruta: uno solo, del primer `before` al último `after`. */
export function mergeCommands(first: Command, next: Command): Command | undefined {
  if (first.path.length !== next.path.length || first.path.some((k, i) => k !== next.path[i])) return undefined;
  // Dos lotes con la misma clave (un arrastre de varios): sus valores son absolutos, basta el primero al deshacer.
  if (first.path[0] === BATCH) return { ...next, label: next.label, before: first.before, revert: first.revert };
  const { path, before } = first, { after } = next;
  return { label: next.label, path, before, after, apply: (d) => setIn(d, path, after), revert: (d) => setIn(d, path, before) };
}

const BATCH = "__batch";

/**
 * Varias ediciones como un solo paso (21.10: mover, duplicar o borrar una selección). Cada comando se crea sobre el
 * documento que dejan los anteriores (`makers`), así dos borrados de la misma lista no se pisan. `key` funde
 * lotes seguidos (un arrastre de varios).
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

/** Dónde vive cada tipo de entidad en el documento. Las listas tienen ruta de lista; las únicas, la suya. */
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

/** Clave única de una entidad (los ids solo son únicos dentro de su tipo). */
export const entityKey = (ref: EntityRef) => `${ref.kind}:${ref.id}`;

export const collectionPath = (kind: EntityKind): DocPath | undefined => COLLECTIONS[kind];

/** Ruta de la entidad, o `undefined` si no está en el documento. */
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

/** Campo de la posición en mundo de cada tipo (el inicio es la posición misma). */
function positionPath(doc: SceneDoc, ref: EntityRef): DocPath {
  const path = requirePath(doc, ref);
  if (ref.kind === "spawn") return path;
  return [...path, ref.kind === "item" ? "worldPosition" : "position"];
}

/** Mover una entidad. Con el mismo `path`, un arrastre se funde en un paso (`History.push` con `coalesce`). */
export const move = (doc: SceneDoc, ref: EntityRef, position: GameVec3) =>
  setAt(doc, positionPath(doc, ref), [...position], `Mover ${ref.id}`);

/** Mover un vértice de un polígono (zona transitable, máscara, silueta…): `polygon` es la ruta de la lista. */
export const moveVertex = (doc: SceneDoc, polygon: DocPath, index: number, point: GameVec2) =>
  setAt(doc, [...polygon, index], [...point], `Mover vértice ${index}`);

/** Cambiar una propiedad de una entidad por su ruta relativa (`["halo", "strength"]`). `undefined` la quita. */
export const setProperty = (doc: SceneDoc, ref: EntityRef, property: DocPath, value: unknown) =>
  setAt(doc, [...requirePath(doc, ref), ...property], value, `Cambiar ${property.join(".")} de ${ref.id}`);

/**
 * Cambia la lista entera de un tipo. Si no existía (ni sus padres), el comando parte de lo más alto que falte,
 * para que deshacer no deje un `lighting: {}` vacío.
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

/** Añadir una entidad (al final, o en `index`). Su id no puede repetirse en su tipo. */
export function add(doc: SceneDoc, kind: EntityKind, entity: { id: string }, index?: number): Command {
  const list = listOf(doc, kind);
  if (list.some((e) => e.id === entity.id)) throw new Error(`Ya hay ${kind}:${entity.id}`);
  const next = list.slice();
  next.splice(index ?? next.length, 0, structuredClone(entity));
  return setCollection(doc, kind, next, `Añadir ${entity.id}`);
}

/** Id libre en su tipo a partir de otro: `lamp` -> `lamp-2`, `lamp-3`… */
export function freeId(doc: SceneDoc, kind: EntityKind, from: string): string {
  const taken = new Set(listOf(doc, kind).map((e) => e.id));
  const stem = from.replace(/-\d+$/, "");
  for (let n = 2; ; n++) if (!taken.has(`${stem}-${n}`)) return `${stem}-${n}`;
}

/** Duplicar justo detrás del original, con un id libre (o `newId`). */
export function duplicate(doc: SceneDoc, ref: EntityRef, newId = freeId(doc, ref.kind, ref.id)): Command {
  const list = listOf(doc, ref.kind);
  const index = list.findIndex((e) => e.id === ref.id);
  if (index < 0) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  return { ...add(doc, ref.kind, { ...list[index], id: newId }, index + 1), label: `Duplicar ${ref.id}` };
}

/** Borrar. Deshacer la devuelve a su sitio. */
export function remove(doc: SceneDoc, ref: EntityRef): Command {
  const list = listOf(doc, ref.kind);
  if (!list.some((e) => e.id === ref.id)) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  return setCollection(doc, ref.kind, list.filter((e) => e.id !== ref.id), `Borrar ${ref.id}`);
}

/** Llevar una entidad a otra posición de su lista (el orden de los planos y las capas importa). */
export function reorder(doc: SceneDoc, ref: EntityRef, toIndex: number): Command {
  const next = listOf(doc, ref.kind).slice();
  const from = next.findIndex((e) => e.id === ref.id);
  if (from < 0) throw new Error(`No hay ${entityKey(ref)} en el documento`);
  const [entity] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, entity);
  return setCollection(doc, ref.kind, next, `Reordenar ${ref.id}`);
}
