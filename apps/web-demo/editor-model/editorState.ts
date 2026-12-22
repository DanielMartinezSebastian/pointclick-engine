import type { Command } from "./commands";
import { formatLayout } from "./formatLayout";
import { createHistory, push, redo, seal, undo, type History } from "./history";
import type { SceneDoc } from "./sceneDoc";
import { EMPTY_SELECTION, pruneSelection, select, type Selection } from "./selection";
import { entityKey, type EntityRef } from "./commands";

/**
 * Estado del editor (21.05): el historial del documento, la selección y lo guardado. Un reductor puro; el
 * componente solo despacha. `savedText` es el archivo tal como está en disco (o el del paquete, en solo lectura).
 */
export interface EditorState {
  history: History;
  selection: Selection;
  savedText: string;
  /** `dev`: se lee y se guarda en disco por la ruta de desarrollo; `readonly`: el JSON del paquete. */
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
      // El recuadro y «seleccionar todo»: con `additive` se suman a lo que ya había; el activo es el último.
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

/** Cambios sin guardar: el documento ya no se escribe igual que el archivo (deshacer hasta el principio, limpio). */
export const isDirty = (state: EditorState) => formatLayout(state.history.doc) !== state.savedText;

/** El indicador de la barra: ● sin guardar, ✓ guardado, ⚠ error, … guardando. */
export function saveBadge(state: EditorState): { symbol: string; text: string } {
  if (state.save.status === "saving") return { symbol: "…", text: "Guardando" };
  if (state.save.status === "error") return { symbol: "⚠", text: state.save.message ?? "No se pudo guardar" };
  if (state.mode === "readonly") return { symbol: "—", text: "Solo lectura (fuera de desarrollo)" };
  return isDirty(state) ? { symbol: "●", text: "Cambios sin guardar" } : { symbol: "✓", text: "Guardado" };
}
