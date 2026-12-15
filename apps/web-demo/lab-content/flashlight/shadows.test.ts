import { describe, expect, it } from "vitest";
import { frameReceiver, panelCrossing, panelFront, pointToFrame } from "./shadows";
import { transmission } from "./model";
describe("oclusión del cono por un panel vertical", () => {
  it("solo intercepta si el panel está entre fuente y receptor", () => {
    expect(panelCrossing([-1, 2, 2], [1, 0, -2], 0)).toEqual([0, 1, 0]);
    expect(panelCrossing([-1, 2, 2], [1, 0, 1], 0)).toBeNull();
    expect(panelCrossing([-1, 2, 2], [1, 0, 2], 0)).toBeNull();
  });
  it("la cara visible del panel recibe la linterna solo desde delante", () => {
    expect(panelFront(12, 10)).toBe(true);
    expect(panelFront(8, 10)).toBe(false);
    expect(panelFront(10, 10)).toBe(true);
  });
  it("el alfa del barrote corta el rayo y el hueco lo transmite", () => {
    expect(transmission([1])).toBe(0);
    expect(transmission([0])).toBe(1);
    expect(transmission([0.3])).toBeCloseTo(0.7);
  });
  it("reconstruye suelo y pared del fondo sin desplazar el píxel receptor", () => {
    for (const uv of [[0.4, 0.2], [0.65, 0.5], [0.3, 0.85]]) {
      const back = pointToFrame(frameReceiver(uv, 19.28 * 16 / 9), 19.28 * 16 / 9);
      expect(back[0]).toBeCloseTo(uv[0]); expect(back[1]).toBeCloseTo(uv[1]);
    }
  });
});
