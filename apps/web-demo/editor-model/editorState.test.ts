import { describe, expect, it } from "vitest";
import { loadLayout } from "../adventure-content/scene-layouts";
import { move, remove } from "./commands";
import { editorReducer, initialEditor, isDirty, saveBadge } from "./editorState";

const room = loadLayout("adv-room");
const lamp = { kind: "light", id: "desk-lamp" } as const;

describe("estado del editor (21.05)", () => {
  it("editar ensucia; deshacer hasta el principio vuelve a limpio; guardar limpia", () => {
    let s = initialEditor(room, "dev", "h0");
    expect(saveBadge(s).symbol).toBe("✓");
    s = editorReducer(s, { type: "command", command: move(s.history.doc, lamp, [1, 2, 3]) });
    expect([isDirty(s), saveBadge(s).symbol]).toEqual([true, "●"]);
    s = editorReducer(s, { type: "undo" });
    expect(isDirty(s)).toBe(false);
    s = editorReducer(s, { type: "redo" });
    s = editorReducer(s, { type: "saved", doc: s.history.doc, hash: "h1" });
    expect([isDirty(s), s.hash]).toEqual([false, "h1"]);
    s = editorReducer(s, { type: "save-failed", message: "conflicto" });
    expect(saveBadge(s)).toEqual({ symbol: "⚠", text: "conflicto" });
  });

  it("en solo lectura no se aplican comandos", () => {
    const s = initialEditor(room);
    expect(editorReducer(s, { type: "command", command: move(room, lamp, [0, 0, 0]) })).toBe(s);
    expect(saveBadge(s).symbol).toBe("—");
  });

  it("borrar lo seleccionado limpia la selección", () => {
    let s = initialEditor(room, "dev");
    const hotspot = { kind: "hotspot", id: room.hotspots![0].id } as const;
    s = editorReducer(s, { type: "select", ref: hotspot });
    expect(s.selection.active).toBe(`hotspot:${hotspot.id}`);
    s = editorReducer(s, { type: "command", command: remove(s.history.doc, hotspot) });
    expect(s.selection).toEqual({ keys: [], active: null });
  });
});
