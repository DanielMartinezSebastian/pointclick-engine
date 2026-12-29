import { describe, expect, it } from "vitest";
import { loadLayout } from "../adventure-content/scene-layouts";
import { move, remove, setAt } from "./commands";
import { editorReducer, initialEditor, isDirty, saveBadge } from "./editorState";

const room = loadLayout("adv-room");
const lamp = { kind: "light", id: "desk-lamp" } as const;

describe("state of the editor", () => {
  it("editing makes it dirty; undoing to the beginning cleans it again; saving cleans it", () => {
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

  it("in read-only mode no commands are applied", () => {
    const s = initialEditor(room);
    expect(editorReducer(s, { type: "command", command: move(room, lamp, [0, 0, 0]) })).toBe(s);
    expect(saveBadge(s).symbol).toBe("—");
  });

  it("deleting what is selected clears the selection", () => {
    let s = initialEditor(room, "dev");
    const hotspot = { kind: "hotspot", id: room.hotspots![0].id } as const;
    s = editorReducer(s, { type: "select", ref: hotspot });
    expect(s.selection.active).toBe(`hotspot:${hotspot.id}`);
    s = editorReducer(s, { type: "command", command: remove(s.history.doc, hotspot) });
    expect(s.selection).toEqual({ keys: [], active: null });
  });
});

describe("settings of the adventure in the same reducer", () => {
  it("editing the flashlight does not prune the selection with entities of the scene", () => {
    const game = { id: "game", playerLight: { id: "torch", intensity: 3 } } as unknown as typeof room;
    let s = initialEditor(game, "dev");
    s = editorReducer(s, { type: "select", ref: { kind: "player-light", id: "torch" } });
    s = editorReducer(s, { type: "command", command: setAt(s.history.doc, ["playerLight", "intensity"], 2) });
    expect(s.selection.active).toBe("player-light:torch");
    expect((s.history.doc as unknown as { playerLight: { intensity: number } }).playerLight.intensity).toBe(2);
  });
});
