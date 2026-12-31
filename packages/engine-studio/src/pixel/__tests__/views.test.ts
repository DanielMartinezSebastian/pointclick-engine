import { describe, expect, it } from "vitest";
import { DEFAULTS } from "../settings";
import { gridFor, inner, joined, newView, readViews, sections } from "../views";
import type { Frame } from "../pixels";

const VIEW = { ...DEFAULTS, size: 320, height: 180, span: 8, elevation: 0, targetY: 2 };

describe("a big picture in pieces", () => {
  it("each piece is a whole canvas away from the next", () => {
    const list = sections(VIEW, { columns: 3, rows: 2 }); expect(list).toHaveLength(6);
    expect(list.map(({ at }) => at)).toEqual([[0, 0], [320, 0], [640, 0], [0, 180], [320, 180], [640, 180]]);
    expect(list.map(({ camera }) => camera.targetX)).toEqual([-8, 0, 8, -8, 0, 8]);
    expect(list[0]!.camera.targetY).toBeCloseTo(2 + 4.5 / 2, 9); expect(list[3]!.camera.targetY).toBeCloseTo(2 - 4.5 / 2, 9);
  });
  it("with a margin the pixel is the same one", () => {
    const [piece] = sections(VIEW, { columns: 1, rows: 1 }, 4); expect(piece!.camera).toMatchObject({ size: 328, height: 188, targetX: 0, targetY: 2 }); expect(piece!.camera.span / 328).toBeCloseTo(8 / 320, 12);
  });
  it("knows how many it takes", () => {
    expect(gridFor(VIEW, { width: 8, height: 4.5 })).toEqual({ columns: 1, rows: 1 }); expect(gridFor(VIEW, { width: 20, height: 5 })).toEqual({ columns: 3, rows: 2 });
    expect(gridFor({ size: 96, height: 0, span: 2 }, { width: 3, height: 1 })).toEqual({ columns: 2, rows: 1 });
  });
  it("the margin is thrown away, and the pieces are put together", () => {
    const final = new Uint8ClampedArray(4 * 4 * 4); final.forEach((_, i) => { final[i] = Math.floor(i / 4); });
    const middle = inner({ width: 4, height: 4, final } as unknown as Frame, "final", 1); expect([middle.width, middle.height, ...middle.data.filter((_, i) => i % 4 === 0)]).toEqual([2, 2, 5, 6, 9, 10]);
    const both = joined([{ picture: middle, at: [0, 0] }, { picture: middle, at: [2, 0] }]); expect([both.width, both.height, ...both.data.filter((_, i) => i % 4 === 0)]).toEqual([4, 2, 5, 6, 5, 6, 9, 10, 9, 10]);
  });
});

describe("views that are kept", () => {
  it("each has its own name, and only the camera", () => {
    const one = newView([], VIEW), two = newView([one], VIEW, "Vista 1"), three = newView([one, two], VIEW); expect([one.id, two.id, three.name]).toEqual(["vista-1", "vista-1-2", "Vista 3"]);
    expect(one.camera).toMatchObject({ span: 8, size: 320, height: 180 }); expect(one.camera).not.toHaveProperty("palette");
    expect(readViews(JSON.stringify([one, { id: "no" }]))).toEqual([one]); expect(readViews("{oh")).toEqual([]); expect(readViews(null)).toEqual([]);
  });
});
