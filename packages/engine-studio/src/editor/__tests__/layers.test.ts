import { describe, expect, it } from "vitest";
import { edited, type ContentTree, type Edits } from "../content";
import { layerChange, layersOf } from "../layers";

const WRITTEN = { items: {}, dialogues: {}, texts: {}, scenes: { hall: { id: "hall", label: "hall", background: "", playerSpawn: [0, 0, 0], ground: { minX: -9, maxX: 9, minZ: 0, maxZ: 9, y: -2 }, walls: [],
  planes: [{ id: "beam", image: "/beam.png", depth: 0.2, baseZ: 4 }, { id: "sky", image: "/sky.png", depth: -0.5, when: { flag: "night" } }],
  sprites: [{ id: "lamp", animation: "off", animations: { off: { frames: [] }, on: { fps: 8, frames: [{ image: "/a.png", rect: [0.1, 0.2, 0.1, 0.1] }, { image: "/b.png", rect: [0.1, 0.2, 0.1, 0.1] }] } } }],
  lighting: { ambient: { color: "#ffffff", intensity: 0.2 }, lights: [{ id: "bulb", kind: "point", position: [1, 2, 3], color: "#ffaa00", intensity: 1, radius: 8 }] },
} } } as unknown as ContentTree;
const change = (edits: Edits, path: string, value: unknown) => { const made = edited(WRITTEN, edits, path, value); if (!made.ok) throw new Error(made.error.message); return made.value; };

describe("the layers that the game already has", () => {
  it("are all told, with what can be changed", () => {
    const list = layersOf(WRITTEN, {}, "hall"); expect(list.map(({ path }) => path)).toEqual(["scenes/hall/planes/beam", "scenes/hall/planes/sky", "scenes/hall/sprites/lamp", "scenes/hall/lighting/lights/bulb"]);
    expect(list[0]).toMatchObject({ images: ["/beam.png"], rect: [0, 0, 1, 1], conditional: false, changed: false, values: { depth: 0.2, "rect/2": 1, receivesLight: true } }); expect(list[1]!.conditional).toBe(true);
    // Its first animation has nothing to be seen: the one that has.
    expect(list[2]).toMatchObject({ images: ["/a.png", "/b.png"], fps: 8 }); expect(list[3]!.values).toMatchObject({ "position/1": 2, hardness: 1 }); expect(layersOf(WRITTEN, {}, "attic")).toEqual([]);
  });
  it("say what is hidden and what is changed, and a rectangle that was not written is taken whole", () => {
    const [beam] = layersOf(WRITTEN, {}, "hall"), to = layerChange(beam!, "rect/0", 0.25); expect(to).toEqual({ path: "scenes/hall/planes/beam/rect", value: [0.25, 0, 1, 1] });
    const edits = change(change({}, to.path, to.value), "scenes/hall/planes/sky/$hidden", true), list = layersOf(WRITTEN, edits, "hall"); expect(list).toHaveLength(4); expect(list[0]).toMatchObject({ changed: true, hidden: false, rect: [0.25, 0, 1, 1] }); expect(list[1]).toMatchObject({ hidden: true });
    expect(layerChange(list[3]!, "position/1", 9)).toEqual({ path: "scenes/hall/lighting/lights/bulb/position/1", value: 9 });
  });
});
