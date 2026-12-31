import { describe, expect, it } from "vitest";
import { applied, childrenOf, edited, found, pathOf, playable, readAt, type ContentTree, type Edits } from "../content";

const room = (id: string, more: object) => ({ id, label: id, background: "", playerSpawn: [0, 0, 0], ground: { minX: -9, maxX: 9, minZ: 0, maxZ: 9, y: -2 }, walls: [], ...more });
const WRITTEN = {
  scenes: { hall: room("hall", { hotspots: [{ id: "door", label: "name.door", position: [0, 0, 0], halfSize: [1, 1, 1], verbs: { use: [{ do: [{ say: "door.locked" }, { changeScene: "yard" }] }] } }, { id: "a/b", label: "x", position: [0, 0, 0], halfSize: [1, 1, 1] }], lighting: { ambient: { color: "#203040", intensity: 0.2 }, lights: [{ id: "bulb", kind: "point", position: [1, 2, 3], color: "#ffaa00", intensity: 1, radius: 8 }] } }), yard: room("yard", {}) },
  items: { key: { id: "key", name: "name.key", spriteUrl: "", interactionRules: {}, defaultRule: { outcome: "return" } } }, dialogues: { guard: { id: "guard", start: "a", nodes: [{ id: "a", line: "guard.halt", next: "b" }, { id: "b", line: "guard.ok" }] } },
  texts: { en: { "door.locked": "It is locked.", "guard.halt": "Halt!" }, es: { "door.locked": "Está cerrada." } },
} as unknown as ContentTree;
const change = (edits: Edits, path: string, value: unknown) => { const made = edited(WRITTEN, edits, path, value); if (!made.ok) throw new Error(`${made.error.code}: ${made.error.message}`); return made.value; };
const wrong = (path: string, value: unknown) => { const made = edited(WRITTEN, {}, path, value); return made.ok ? null : made.error; };

describe("the content of a game, by its paths", () => {
  it("each value has one, by the id of what it is in", () => {
    expect(readAt(WRITTEN, "scenes/hall/lighting/lights/bulb/position/1")).toBe(2); expect(readAt(WRITTEN, "dialogues/guard/nodes/b/line")).toBe("guard.ok"); expect(readAt(WRITTEN, `scenes/hall/hotspots/${pathOf("a/b")}/label`)).toBe("x"); expect(readAt(WRITTEN, "scenes/attic/label")).toBeUndefined(); expect(readAt(WRITTEN, "scenes/toString")).toBeUndefined();
    expect(childrenOf(readAt(WRITTEN, "scenes/hall/hotspots"), "scenes/hall/hotspots").map(({ path }) => path)).toEqual(["scenes/hall/hotspots/door", "scenes/hall/hotspots/a~1b"]);
  });
  it("is changed without touching what was written, and only what changes is another object", () => {
    const edits = change(change(change({}, "scenes/hall/lighting/lights/bulb/intensity", 0.5), "texts/es/door.locked", "¡Cerrada!"), "dialogues/guard/nodes/a/next", "a"), now = applied(WRITTEN, edits);
    expect(readAt(now, "scenes/hall/lighting/lights/bulb")).toMatchObject({ intensity: 0.5, radius: 8 }); expect(now.texts.es!["door.locked"]).toBe("¡Cerrada!"); expect(now.scenes.yard).toBe(WRITTEN.scenes.yard); expect(now.items).toBe(WRITTEN.items); expect(readAt(WRITTEN, "scenes/hall/lighting/lights/bulb/intensity")).toBe(1);
  });
  it("an entry is taken away, and comes back", () => {
    const edits = change({}, "scenes/hall/hotspots/door/$hidden", true); expect(childrenOf(readAt(applied(WRITTEN, edits), "scenes/hall/hotspots"))).toHaveLength(1);
    // What was changed in it waits for it.
    const both = change(edits, "scenes/hall/hotspots/door/label", "name.gate"); expect(readAt(applied(WRITTEN, change(both, "scenes/hall/hotspots/door/$hidden", false)), "scenes/hall/hotspots/door/label")).toBe("name.gate");
  });
  it("a whole object, and then something in it; and back to what was written", () => {
    const edits = change(change({}, "scenes/hall/lighting/ambient", { color: "#000000", intensity: 1 }), "scenes/hall/lighting/ambient/intensity", 0.7); expect(readAt(applied(WRITTEN, edits), "scenes/hall/lighting/ambient")).toEqual({ color: "#000000", intensity: 0.7 });
    expect(change(edits, "scenes/hall/lighting/ambient", undefined)).toEqual({}); expect(change(edits, "", undefined)).toEqual({}); expect(Object.keys(change(edits, "scenes/hall/lighting/ambient", { color: "#111111", intensity: 0 }))).toHaveLength(1);
    // Something that could be there and was not written.
    expect(readAt(applied(WRITTEN, change({}, "scenes/hall/lighting/lights/bulb/profile", "bulb")), "scenes/hall/lighting/lights/bulb/profile")).toBe("bulb");
  });
  it("says what is wrong, and what there is", () => {
    expect(wrong("scenes/hall/hotspots/window/label", "x")).toMatchObject({ code: "no-such-path", hint: expect.stringContaining("door") }); expect(wrong("scenes/hall", {})!.code).toBe("bad-path"); expect(wrong("scenes/hall/lighting/lights/bulb/intensity", "a lot")).toMatchObject({ code: "bad-value", hint: "Now it is 1." });
    expect(wrong("scenes/hall/lighting/ambient/color", "blue")!.code).toBe("bad-value"); expect(wrong("scenes/hall/hotspots/door/id", "gate")!.code).toBe("bad-path"); expect(wrong("scenes/hall/label", { a: () => 1 })!.code).toBe("bad-value");
  });
  it("what would break the game is refused", () => {
    expect(wrong("scenes/hall/hotspots/door/verbs/use/0/do/1/changeScene", "attic")).toMatchObject({ code: "breaks-the-game", message: expect.stringContaining("attic") }); expect(wrong("dialogues/guard/nodes/a/next", "z")!.code).toBe("breaks-the-game"); expect(wrong("dialogues/guard/nodes/b/$hidden", true)!.code).toBe("breaks-the-game");
  });
  it("is searched by what it says", () => { expect(found(WRITTEN, "locked").map(({ path }) => path).sort()).toEqual(["scenes/hall/hotspots/door/verbs/use/0/do/0/say", "texts/en/door.locked", "texts/es/door.locked"]); expect(found(WRITTEN, " ")).toEqual([]); });
  it("knows what can be played", () => { expect(playable(readAt(WRITTEN, "scenes/hall/hotspots/door/verbs/use"))).toBe(true); expect(playable(readAt(WRITTEN, "scenes/hall/hotspots/door/verbs/use/0/do"))).toBe(true); expect(playable(readAt(WRITTEN, "scenes/hall/hotspots"))).toBe(false); expect(playable([])).toBe(false); });
});
