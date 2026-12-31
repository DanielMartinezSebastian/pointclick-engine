import { describe, expect, it } from "vitest";
import { DEFAULTS } from "../../pixel/settings";
import { applyPixels, boxPoints, brushed, fillPoints, fromText, hexAt, linePoints, painted, pixelsOf, toText, viewOf } from "../paint";

const PIECE = { kind: "model" as const, height: 40, angle: 0, settings: { ...DEFAULTS, clip: "idle", frames: 1 } };
/** Letters to a picture: r, g and nothing. */
const picture = (...rows: string[]) => { const width = rows[0]!.length, data = new Uint8ClampedArray(width * rows.length * 4); rows.join("").split("").forEach((c, i) => { if (c !== ".") data.set(c === "r" ? [255, 0, 0, 255] : [0, 255, 0, 255], i * 4); }); return { width, height: rows.length, data }; };

describe("what is painted by hand", () => {
  it("belongs to the way it is seen and to its frame, and waits there", () => {
    const paint = painted(undefined, PIECE, 0, { "0,-1": "#ff0000" }), turned = { ...PIECE, angle: 90 };
    expect(pixelsOf(paint, PIECE, 0)).toEqual({ "0,-1": "#ff0000" }); expect(pixelsOf(paint, PIECE, 1)).toBeUndefined(); expect(pixelsOf(paint, turned, 0)).toBeUndefined();
    const both = painted(paint, turned, 0, { "1,1": "" }); expect(pixelsOf(both, PIECE, 0)).toEqual({ "0,-1": "#ff0000" }); expect(painted(both, turned, 0, null)).toEqual(paint); expect(painted(paint, PIECE, 0, null)).toEqual({});
  });
  it("its colours and its light do not move it", () => { expect(viewOf({ ...PIECE, settings: { ...PIECE.settings, palette: "pico8", light: 90, outline: "none" } })).toBe(viewOf(PIECE)); expect(viewOf({ ...PIECE, settings: { ...PIECE.settings, elevation: 40 } })).not.toBe(viewOf(PIECE)); });
  it("goes over the drawing, with the slope of its neighbours, and leaves the first one alone", () => {
    const { width, height, data } = picture("r..", "r..", "..."), normal = new Uint8ClampedArray(data.length); normal.set([200, 100, 50, 255], 0); normal.set([200, 100, 50, 255], 12);
    const frame = { width, height, final: data, albedo: data.slice(), normal }, made = applyPixels(frame, { x: 1, y: 2 }, { "0,-1": "#00ff00", "1,-1": "#0000ff", "-1,-2": "", "9,9": "#ffffff" });
    expect(hexAt({ width, height, data: made.albedo }, 1, 1)).toBe("#00ff00"); expect([...made.normal.slice(16, 24)]).toEqual([200, 100, 50, 255, 200, 100, 50, 255]); expect(made.final[3]).toBe(0); expect(frame.final[3]).toBe(255);
    // One on its own looks to the front.
    expect([...applyPixels({ ...frame, normal: new Uint8ClampedArray(data.length) }, { x: 0, y: 0 }, { "2,2": "#ffffff" }).normal.slice(32, 36)]).toEqual([128, 128, 255, 255]);
  });
});

describe("the tools", () => {
  it("a line has no gaps, from either end", () => { const line = linePoints([0, 0], [5, 2]); expect(line).toHaveLength(6); expect(line.every(([x, y], i) => i === 0 || (Math.abs(x - line[i - 1]![0]) <= 1 && Math.abs(y - line[i - 1]![1]) <= 1))).toBe(true); expect(linePoints([3, 3], [3, 3])).toEqual([[3, 3]]); expect(linePoints([2, 0], [0, 0])).toEqual([[2, 0], [1, 0], [0, 0]]); });
  it("a box, empty or full, whichever corner comes first", () => { expect(boxPoints([2, 2], [0, 0])).toHaveLength(8); expect(boxPoints([0, 0], [2, 2], true)).toHaveLength(9); });
  it("a wide brush does not repeat itself", () => { expect(brushed([[0, 0], [1, 0]], 2)).toHaveLength(6); expect(brushed([[0, 0]], 3)).toHaveLength(9); });
  it("fills what is joined and of the same colour, also the empty part", () => { const p = picture("rrg", "grg", "g.g"); expect(fillPoints(p, [0, 0])).toHaveLength(3); expect(fillPoints(p, [1, 2])).toEqual([[1, 2]]); expect(fillPoints(p, [9, 9])).toEqual([]); });
});

describe("a picture as text", () => {
  it("goes and comes back", () => {
    const text = toText(picture("rr.", "g.r")); expect(text).toEqual({ rows: ["AA.", "B.A"], legend: { A: "#ff0000", B: "#00ff00" } });
    expect(fromText({ rows: [" B", ". "], legend: text.legend }, [4, 5])).toEqual([{ at: [5, 5], colour: "#00ff00" }, { at: [4, 6], colour: "" }]);
  });
  it("says what is wrong", () => { expect(fromText({ rows: ["Z"], legend: {} })).toContain("\"Z\""); expect(fromText({ rows: "A" as unknown as string[], legend: {} })).toContain("rows"); });
});
