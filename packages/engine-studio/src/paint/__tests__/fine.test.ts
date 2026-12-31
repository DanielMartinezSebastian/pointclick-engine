import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULTS } from "../../pixel/settings";
import { done } from "../../result";
import { createEasel, type Board, type Easel } from "../easel";
import { gradient, grained, lookingTo, lookOfColour, mirrored, mirrorOf, tidied } from "../fine";
import { applyLayers, layerAdded, layerMerged, type Layers } from "../layers";
import { linePoints, type Point } from "../paint";

const RED = "#ff0000", BLUE = "#0000ff", GOLD = "#ffc857", SIZE = 8, FOOT = { x: 4, y: 8 }, PIECE = { kind: "picture" as const, height: 4, angle: 0, settings: DEFAULTS };
/** A red square of four by four, in the middle of a sheet of eight. */
const bare = () => { const data = new Uint8ClampedArray(SIZE * SIZE * 4), normal = data.slice(); for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) { data.set([255, 0, 0, 255], (y * SIZE + x) * 4); normal.set([128, 128, 255, 255], (y * SIZE + x) * 4); } return { width: SIZE, height: SIZE, final: data, albedo: data.slice(), normal }; };
let layers: Layers | undefined, easel: Easel<number>, stops: string[];
const seen = () => applyLayers(bare(), FOOT, layers, PIECE, 0), at = (x: number, y: number, layer: "final" | "normal" = "final") => { const i = (y * SIZE + x) * 4, data = seen()[layer]; return data[i + 3] ? `#${[0, 1, 2].map((c) => data[i + c]!.toString(16).padStart(2, "0")).join("")}` : null; }, spot = (x: number, y: number) => `${x - FOOT.x},${y - FOOT.y}`;
beforeEach(() => { layers = undefined; stops = []; easel = createEasel<number>((index): Board => ({ id: "square", index, piece: PIECE, layers, picture: { width: SIZE, height: SIZE, foot: FOOT, data: seen().final }, put: (next, stroke) => { layers = next; stops.push(stroke); return done(undefined); } })); });

describe("the fine tools", () => {
  it("one side sees the other", async () => {
    expect(mirrored([[0, 0]], mirrorOf("both", { x: 0, y: 0, width: 4, height: 3 }))).toEqual([[0, 0], [3, 0], [0, 2], [3, 2]]); expect(easel.mirror(0, "x")).toMatchObject({ ok: true }); await easel.paint(0, { [spot(2, 2)]: BLUE }); expect([at(2, 2), at(5, 2), at(3, 2)]).toEqual([BLUE, BLUE, RED]);
    easel.mirror(0, null); await easel.paint(0, { [spot(2, 3)]: BLUE }); expect(at(5, 3)).toBe(RED);
  });
  it("a line by hand has no corners, and no gaps", () => { const path: Point[] = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]], clean = tidied(path); expect(clean).toEqual([[0, 0], [1, 1], [2, 2], [3, 2]]); expect(tidied(linePoints([0, 0], [6, 0]))).toHaveLength(7); expect(tidied([[0, 0], [0, 0], [1, 0], [2, 0], [2, 1]])).toEqual([[0, 0], [1, 0], [2, 1]]); });
  it("is woven always in the same places", () => { const all = Array.from({ length: 64 }, (_, i): Point => [(i % 8) - 4, Math.floor(i / 8) - 4]); for (const part of [25, 50, 75, 100]) expect(all.filter((one) => grained(one, part))).toHaveLength((64 * part) / 100); expect(all.filter((one) => grained(one, 25)).every((one) => grained(one, 50))).toBe(true); });
  it("goes from a colour to another with only those two", async () => {
    const made = gradient(Array.from({ length: 16 * 4 }, (_, i) => `${i % 16},${Math.floor(i / 16)}`), [0, 0], [15, 0], RED, BLUE), blues = (x: number) => [0, 1, 2, 3].filter((y) => made[`${x},${y}`] === BLUE).length; expect([blues(0), blues(15)]).toEqual([0, 4]); expect(blues(4)).toBeLessThanOrEqual(blues(11)); expect(new Set(Object.values(made)).size).toBe(2);
    easel.dye(GOLD); easel.dyeOther(BLUE); await easel.gradient(0, [2 - FOOT.x, 3 - FOOT.y], [5 - FOOT.x, 3 - FOOT.y]); expect([at(2, 3), at(5, 3), at(1, 3)]).toEqual([GOLD, BLUE, null]);
  });
  it("has a line around, or inside its edge", async () => { await easel.outline(0, { colour: BLUE }); expect([at(1, 2), at(1, 1), at(2, 2)]).toEqual([BLUE, null, RED]); layers = undefined; await easel.outline(0, { colour: BLUE, corners: true }); expect(at(1, 1)).toBe(BLUE); layers = undefined; await easel.outline(0, { colour: BLUE, inside: true }); expect([at(2, 2), at(3, 3), at(1, 2)]).toEqual([BLUE, RED, null]); });
  it("a colour is changed for another, also only in a part", async () => { easel.select(0, [spot(2, 2), spot(3, 2)]); await easel.replace(0, RED, GOLD); expect([at(2, 2), at(4, 2)]).toEqual([GOLD, RED]); expect(await easel.replace(0, BLUE, GOLD)).toMatchObject({ ok: false, error: { code: "nothing-there" } }); });
  it("which way it looks is painted apart, and only where there is something", async () => {
    expect(lookingTo(0, 0)).toBe("#8080ff"); expect(lookOfColour(lookingTo(1, 0)).right).toBe(1); await easel.addLayer(0, undefined, true); expect(easel.relief(0)).toBe(true); const right = lookingTo(1, 0); easel.look(right); expect(easel.ink(0)).toBe(right); await easel.paint(0, { [spot(2, 2)]: right, [spot(0, 0)]: right });
    expect([at(2, 2), at(2, 2, "normal"), at(3, 2, "normal"), at(0, 0)]).toEqual([RED, right, "#8080ff", null]); expect(await easel.gradient(0, [0, 0], [1, 1])).toMatchObject({ ok: false }); const both = layerAdded(layers, {}); expect(layerMerged(both.layers, both.id)).toBeNull();
  });
});
