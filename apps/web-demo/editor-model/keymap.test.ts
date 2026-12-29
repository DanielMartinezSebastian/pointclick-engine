import { describe, expect, it } from "vitest";
import { chordOf, keyLabel, matchShortcut, SHORTCUTS, shortcutAllowed } from "./keymap";
import { clampPanel, DEFAULT_PANELS, parsePanels } from "./panels";

describe("atajos (21.05)", () => {
  it("normalises the combination, and Cmd counts as Ctrl", () => {
    expect(chordOf({ key: "Z", code: "KeyZ", ctrlKey: true, shiftKey: true })).toBe("ctrl+shift+z");
    expect(matchShortcut({ key: "z", code: "KeyZ", metaKey: true })?.id).toBe("undo");
    expect(matchShortcut({ key: "Z", code: "KeyZ", ctrlKey: true, shiftKey: true })?.id).toBe("redo");
    // Alt+1 on a keyboard that types «¡» is still Alt+1.
    expect(matchShortcut({ key: "¡", code: "Digit1", altKey: true })?.id).toBe("focus-outliner");
    expect(matchShortcut({ key: "j", code: "KeyJ" })).toBeUndefined();
    expect(matchShortcut({ key: "q", code: "KeyQ" })?.id).toBe("tool-select");
  });

  it("each combination belongs to a single shortcut", () => {
    const all = SHORTCUTS.flatMap((s) => s.keys);
    expect(new Set(all).size).toBe(all.length);
  });

  it("while typing in a field only saving works", () => {
    const undo = SHORTCUTS.find((s) => s.id === "undo")!;
    const save = SHORTCUTS.find((s) => s.id === "save")!;
    expect(shortcutAllowed(undo, { tag: "INPUT" })).toBe(false);
    expect(shortcutAllowed(undo, { editable: true })).toBe(false);
    expect(shortcutAllowed(save, { tag: "TEXTAREA" })).toBe(true);
    expect(shortcutAllowed(undo, { tag: "BUTTON" })).toBe(true);
  });

  it("etiquetas legibles", () => expect(keyLabel("ctrl+shift+z")).toBe("Ctrl+Mayús+Z"));
});

describe("paneles (21.05)", () => {
  it("what is stored is cleaned up and limited", () => {
    expect(parsePanels(null)).toEqual(DEFAULT_PANELS);
    expect(parsePanels("{roto")).toEqual(DEFAULT_PANELS);
    const panels = parsePanels(JSON.stringify({ outliner: 5000, console: "x", hidden: { inspector: true, console: 3 } }));
    expect(panels.outliner).toBe(clampPanel("outliner", 5000));
    expect(panels.console).toBe(DEFAULT_PANELS.console);
    expect(panels.hidden).toEqual({ outliner: false, inspector: true, console: false });
  });
});
