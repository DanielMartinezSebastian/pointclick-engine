import { entityKey, type EntityRef } from "./commands";
import { entities, GLOBAL_KINDS, type EntityKind, type SceneDoc } from "./sceneDoc";

/** What is selected (keys `type:id`) and the active one, which the inspector shows. */
export interface Selection {
  keys: string[];
  active: string | null;
}

export const EMPTY_SELECTION: Selection = { keys: [], active: null };

/** Selecting: only this entity or, with `additive` (Shift), adding it to the selection or taking it out. */
export function select(selection: Selection, ref: EntityRef, opts: { additive?: boolean } = {}): Selection {
  const key = entityKey(ref);
  if (!opts.additive) return { keys: [key], active: key };
  if (!selection.keys.includes(key)) return { keys: [...selection.keys, key], active: key };
  const keys = selection.keys.filter((k) => k !== key);
  return { keys, active: selection.active === key ? (keys.at(-1) ?? null) : selection.active };
}

/** Removes what is no longer in the document (after deleting or undoing); the active one becomes the last one left. */
export function pruneSelection(selection: Selection, doc: SceneDoc): Selection {
  // The settings of the adventure (flashlight, surface) share history and reducer, but are not a scene.
  if (!Array.isArray(doc.walls)) return selection;
  const present = new Set(entities(doc).map(entityKey));
  // What belongs to the whole adventure (the flashlight) is not in the document of the scene, and is not removed.
  for (const key of selection.keys) if (GLOBAL_KINDS.has(key.slice(0, key.indexOf(":")) as EntityKind)) present.add(key);
  const keys = selection.keys.filter((k) => present.has(k));
  if (keys.length === selection.keys.length) return selection;
  const active = selection.active !== null && present.has(selection.active) ? selection.active : (keys.at(-1) ?? null);
  return { keys, active };
}
