import { describe, expect, it } from "vitest";
import type { GameContent } from "../game/narrative/validateTypes";
import { readWork, textsWithWork, withWork, type GameWork } from "../game/narrative/work";

const CONTENT = { scenes: [{ id: "pier", lighting: { lights: [{ id: "moon", intensity: 1 }, { id: "lamp", intensity: 2 }] }, sprites: [{ id: "gull" }] }, { id: "hall" }], items: [{ id: "oil", name: "name.oil" }], dialogues: [{ id: "captain", start: "a", nodes: [{ id: "a", line: "hello" }] }] } as unknown as GameContent;
const work = (changes: GameWork["changes"], sprites = {}): GameWork => ({ version: 1, changes, sprites });

describe("what was done in the editor, over the content", () => {
  it("changes what it says and leaves the rest as the same objects", () => {
    const made = withWork(CONTENT, work({ "scenes/pier/lighting/lights/moon/intensity": 0.5, "scenes/pier/lighting/lights/lamp/$hidden": true, "dialogues/captain/nodes/a/line": "bye" }));
    expect(made.scenes[0]!.lighting!.lights).toEqual([{ id: "moon", intensity: 0.5 }]); expect(made.scenes[1]).toBe(CONTENT.scenes[1]); expect(made.items).toBe(CONTENT.items); expect(made.dialogues![0]).toMatchObject({ nodes: [{ line: "bye" }] }); expect(CONTENT.scenes[0]!.lighting!.lights).toHaveLength(2);
  });
  it("puts its sprites after those of the room", () => { const { scenes } = withWork(CONTENT, work({}, { pier: [{ id: "chair" }], nowhere: [{ id: "lost" }] })); expect(scenes[0]!.sprites!.map(({ id }) => id)).toEqual(["gull", "chair"]); expect(scenes[1]!.sprites).toBeUndefined(); });
  it("without a file, or with one that no longer fits, the game is as it was written", () => { expect(withWork(CONTENT, null)).toBe(CONTENT); expect(withWork(CONTENT, work({ "scenes/attic/background": "/a.png", "scenes/pier/lighting/lights/sun/intensity": 3 })).scenes[0]!.lighting).toEqual(CONTENT.scenes[0]!.lighting); });
  it("brings what is new: a room, a thing in a list that was not there, an object, a conversation and their texts", () => {
    const made = withWork({ ...CONTENT, dialogKeys: new Set(["hello"]) }, work({ "scenes/attic": { id: "attic", label: "name.attic" }, "scenes/attic/label": "name.loft", "scenes/hall/hotspots/door": { id: "door" }, "scenes/pier/lighting/lights/sun": { id: "sun", intensity: 3 }, "items/key": { id: "key" }, "dialogues/cook": { id: "cook" }, "texts/en/name.loft": "Loft" }));
    expect(made.scenes.map(({ id }) => id)).toEqual(["pier", "hall", "attic"]); expect(made.scenes[2]!.label).toBe("name.loft"); expect(made.scenes[1]!.hotspots).toEqual([{ id: "door" }]); expect(made.scenes[0]!.lighting!.lights).toHaveLength(3); expect(made.items).toHaveLength(2); expect(made.dialogues).toHaveLength(2); expect([...made.dialogKeys!]).toEqual(["hello", "name.loft"]);
  });
  it("the texts change in their language", () => { const texts = { en: { "a/b": { phrases: ["one", "two"] } }, es: {} }; expect(textsWithWork(texts, work({ "texts/en/a~1b": "three" }))).toEqual({ en: { "a/b": { phrases: ["three"] } }, es: {} }); expect(texts.en["a/b"].phrases).toHaveLength(2); });
  it("knows its own files", () => { expect(readWork({ version: 1, changes: {}, sprites: {} })).not.toBeNull(); for (const bad of [null, [], { version: 2, changes: {}, sprites: {} }, { version: 1, changes: {} }, { version: 1, changes: {}, sprites: { a: 1 } }]) expect(readWork(bad)).toBeNull(); });
});
