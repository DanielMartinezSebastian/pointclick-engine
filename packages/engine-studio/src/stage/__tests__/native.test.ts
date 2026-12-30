import { describe, expect, it } from "vitest";
import { gridOf, LARGEST, nativeView, rectAt, trimmed } from "../native";

describe("native pixels", () => {
  it("the grid is that of the game", () => {
    expect(gridOf({ pixelArt: { frame: [448, 252], scale: [1, 1] } })).toEqual([448, 252]);
    expect(gridOf({ pixelArt: { frame: [1600, 1152], scale: [5, 6] } })).toEqual([320, 192]);
    expect(gridOf({})).toEqual([640, 360]);
  });
  it("a piece measures the pixels that are asked for", () => {
    const view = nativeView({ span: 3.4, targetY: 1.3, tall: 2.6, elevation: 0 }, 52);
    expect(2.6 / (view.span / view.size)).toBeCloseTo(52);
    expect(view.span).toBeGreaterThanOrEqual(3.4);
    // Its foot, at a height of zero, is on a whole pixel.
    const foot = view.size / 2 + view.targetY / (view.span / view.size);
    expect(foot).toBeCloseTo(Math.round(foot));
  });
  it("it does not ask for a canvas without end", () => {
    expect(nativeView({ span: 12, targetY: 1, tall: 1, elevation: 10 }, 900).size).toBe(LARGEST);
  });
  it("what is drawn goes to its place, pixel by pixel", () => {
    const data = new Uint8ClampedArray(4 * 4 * 4); data[(1 * 4 + 2) * 4 + 3] = 255; data[(3 * 4 + 1) * 4 + 3] = 255;
    const { box, picture } = trimmed({ width: 4, height: 4, data })!;
    expect(box).toEqual({ x: 1, y: 1, width: 2, height: 3 });
    expect([picture.width, picture.height, picture.data[(0 * 2 + 1) * 4 + 3]]).toEqual([2, 3, 255]);
    expect(rectAt([100, 50], [40, 30], { x: 2, y: 4 }, box)).toEqual([39 / 100, 27 / 50, 2 / 100, 3 / 50]);
    expect(trimmed({ width: 2, height: 2, data: new Uint8ClampedArray(16) })).toBeNull();
  });
});
