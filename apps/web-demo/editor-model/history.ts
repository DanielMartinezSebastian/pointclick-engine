import { mergeCommands, type Command } from "./commands";
import type { SceneDoc } from "./sceneDoc";

/** Historial inmutable de un documento (21.02). Cada función devuelve uno nuevo. */
export interface History {
  doc: SceneDoc;
  past: Command[];
  future: Command[];
  /** Clave del último paso mientras se puede fundir con el siguiente (un arrastre en curso). */
  open?: string;
}

/** Más que suficiente: cada paso solo guarda el valor de una ruta. */
export const HISTORY_LIMIT = 1000;

export const createHistory = (doc: SceneDoc): History => ({ doc, past: [], future: [] });

/**
 * Aplica y apunta un comando. Con `coalesce`, si el paso anterior tiene la misma clave y la misma ruta, se funde
 * con él: 30 movimientos de un arrastre son un paso. `seal` cierra el paso al soltar.
 */
export function push(history: History, command: Command, opts: { coalesce?: string } = {}): History {
  const doc = command.apply(history.doc);
  const last = history.past.at(-1);
  if (opts.coalesce && last && history.open === opts.coalesce) {
    const merged = mergeCommands(last, command);
    if (merged) return { doc, past: [...history.past.slice(0, -1), merged], future: [], open: opts.coalesce };
  }
  return { doc, past: [...history.past, command].slice(-HISTORY_LIMIT), future: [], open: opts.coalesce };
}

/** El siguiente `push` empieza un paso nuevo aunque lleve la misma clave. */
export const seal = (history: History): History => (history.open === undefined ? history : { ...history, open: undefined });

export const canUndo = (history: History) => history.past.length > 0;
export const canRedo = (history: History) => history.future.length > 0;

export function undo(history: History): History {
  const last = history.past.at(-1);
  if (!last) return history;
  return { doc: last.revert(history.doc), past: history.past.slice(0, -1), future: [last, ...history.future] };
}

export function redo(history: History): History {
  const [next, ...future] = history.future;
  if (!next) return history;
  return { doc: next.apply(history.doc), past: [...history.past, next], future };
}
