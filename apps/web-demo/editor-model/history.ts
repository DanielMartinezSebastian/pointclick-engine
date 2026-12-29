import { mergeCommands, type Command } from "./commands";
import type { SceneDoc } from "./sceneDoc";

/** Immutable history of a document. Each function returns a new one. */
export interface History {
  doc: SceneDoc;
  past: Command[];
  future: Command[];
  /** Key of the last step while it can merge with the next (a drag under way). */
  open?: string;
}

/** More than enough: each step only keeps the value of a path. */
export const HISTORY_LIMIT = 1000;

export const createHistory = (doc: SceneDoc): History => ({ doc, past: [], future: [] });

/**
 * Applies a command and writes it down. With `coalesce`, if the previous step has the same key and the same path, it merges with it: 30 movements of
 * a drag are one step. `seal` closes the step on letting go.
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

/** The next `push` starts a new step even if it has the same key. */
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
