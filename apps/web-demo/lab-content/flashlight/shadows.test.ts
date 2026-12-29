import { describe, expect, it } from "vitest";
import { frameReceiver, panelCrossing, panelFront, pointToFrame } from "./shadows";
import { transmission } from "./model";
describe("an upright panel covers the cone", () => {
  it("it only gets in the way if the panel is between source and receiver", () => {
    expect(panelCrossing([-1, 2, 2], [1, 0, -2], 0)).toEqual([0, 1, 0]);
    expect(panelCrossing([-1, 2, 2], [1, 0, 1], 0)).toBeNull();
    expect(panelCrossing([-1, 2, 2], [1, 0, 2], 0)).toBeNull();
  });
  it("the visible side of the panel only gets the flashlight from the front", () => {
    expect(panelFront(12, 10)).toBe(true);
    expect(panelFront(8, 10)).toBe(false);
    expect(panelFront(10, 10)).toBe(true);
  });
  it("the alpha of the bar cuts the ray, and the gap lets it through", () => {
    expect(transmission([1])).toBe(0);
    expect(transmission([0])).toBe(1);
    expect(transmission([0.3])).toBeCloseTo(0.7);
  });
  it("rebuilds floor and back wall without shifting the receiving pixel", () => {
    for (const uv of [[0.4, 0.2], [0.65, 0.5], [0.3, 0.85]]) {
      const back = pointToFrame(frameReceiver(uv, 19.28 * 16 / 9), 19.28 * 16 / 9);
      expect(back[0]).toBeCloseTo(uv[0]); expect(back[1]).toBeCloseTo(uv[1]);
    }
  });
});
