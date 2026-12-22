import { entityKey, type EntityRef } from "./commands";
import { entities, GLOBAL_KINDS, type EntityKind, type SceneDoc } from "./sceneDoc";

/** Lo seleccionado (claves `tipo:id`) y el activo, el que muestra el inspector (21.02). */
export interface Selection {
  keys: string[];
  active: string | null;
}

export const EMPTY_SELECTION: Selection = { keys: [], active: null };

/** Seleccionar: solo esta entidad, o con `additive` (Mayús) añadirla o quitarla de la selección. */
export function select(selection: Selection, ref: EntityRef, opts: { additive?: boolean } = {}): Selection {
  const key = entityKey(ref);
  if (!opts.additive) return { keys: [key], active: key };
  if (!selection.keys.includes(key)) return { keys: [...selection.keys, key], active: key };
  const keys = selection.keys.filter((k) => k !== key);
  return { keys, active: selection.active === key ? (keys.at(-1) ?? null) : selection.active };
}

/** Quita lo que ya no está en el documento (tras borrar o deshacer); el activo pasa al último que quede. */
export function pruneSelection(selection: Selection, doc: SceneDoc): Selection {
  // Los ajustes de la aventura (linterna, superficie) comparten historial y reductor, pero no son una escena.
  if (!Array.isArray(doc.walls)) return selection;
  const present = new Set(entities(doc).map(entityKey));
  // Lo de toda la aventura (la linterna) no está en el documento de la escena y no se quita.
  for (const key of selection.keys) if (GLOBAL_KINDS.has(key.slice(0, key.indexOf(":")) as EntityKind)) present.add(key);
  const keys = selection.keys.filter((k) => present.has(k));
  if (keys.length === selection.keys.length) return selection;
  const active = selection.active !== null && present.has(selection.active) ? selection.active : (keys.at(-1) ?? null);
  return { keys, active };
}
