import type { Command } from "./commands";
import { formatLayout } from "./formatLayout";
import { createHistory, push, redo, seal, undo, type History } from "./history";
import type { SceneDoc } from "./sceneDoc";
import { EMPTY_SELECTION, pruneSelection, select, type Selection } from "./selection";
import { entityKey, type EntityRef } from "./commands";

/**
 * State of the editor: the history of the document, the selection and what is saved. A pure reducer; the component only dispatches. `savedText` is
 * the file as it is on disk (or that of the bundle, in read-only mode).
 */
export interface EditorState {
  history: History;
  selection: Selection;
  savedText: string;
  /** `dev`: read from and saved to disk through the development route; `readonly`: the JSON of the bundle. */
  mode: "dev" | "readonly";
  hash?: string;
  save: { status: "idle" | "saving" | "error"; message?: string };
}

export type EditorAction =
  | { type: "load"; doc: SceneDoc; mode: EditorState["mode"]; hash?: string }
  | { type: "command"; command: Command; coalesce?: string }
  | { type: "seal" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "select"; ref: EntityRef | null; additive?: boolean }
  | { type: "select-many"; refs: EntityRef[]; additive?: boolean }
  | { type: "saving" }
  | { type: "saved"; doc: SceneDoc; hash: string }
  | { type: "save-failed"; message: string };

export const initialEditor = (doc: SceneDoc, mode: EditorState["mode"] = "readonly", hash?: string): EditorState => ({
  history: createHistory(doc), selection: EMPTY_SELECTION, savedText: formatLayout(doc), mode, hash, save: { status: "idle" },
});

const withDoc = (state: EditorState, history: History): EditorState => ({
  ...state, history, selection: pruneSelection(state.selection, history.doc),
});

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "load":
      return initialEditor(action.doc, action.mode, action.hash);
    case "command":
      if (state.mode === "readonly") return state;
      return withDoc(state, push(state.history, action.command, { coalesce: action.coalesce }));
    case "seal":
      return { ...state, history: seal(state.history) };
    case "undo":
      return withDoc(state, undo(state.history));
    case "redo":
      return withDoc(state, redo(state.history));
    case "select":
      return { ...state, selection: action.ref ? select(state.selection, action.ref, { additive: action.additive }) : EMPTY_SELECTION };
    case "select-many": {
      // The box and "select all": with `additive` they join what was there; the active one is the last.
      const keys = [...new Set([...(action.additive ? state.selection.keys : []), ...action.refs.map(entityKey)])];
      return { ...state, selection: { keys, active: keys.at(-1) ?? null } };
    }
    case "saving":
      return { ...state, save: { status: "saving" } };
    case "saved":
      return { ...state, savedText: formatLayout(action.doc), hash: action.hash, save: { status: "idle" } };
    case "save-failed":
      return { ...state, save: { status: "error", message: action.message } };
  }
}

/** Unsaved changes: the document is no longer written like the file (undoing to the beginning, clean). */
export const isDirty = (state: EditorState) => formatLayout(state.history.doc) !== state.savedText;

/** The indicator of the bar: ● unsaved, ✓ saved, ⚠ error, … saving. */
export function saveBadge(state: EditorState): { symbol: string; text: string } {
  if (state.save.status === "saving") return { symbol: "…", text: "Guardando" };
  if (state.save.status === "error") return { symbol: "⚠", text: state.save.message ?? "No se pudo guardar" };
  if (state.mode === "readonly") return { symbol: "—", text: "Solo lectura (fuera de desarrollo)" };
  return isDirty(state) ? { symbol: "●", text: "Cambios sin guardar" } : { symbol: "✓", text: "Guardado" };
}
