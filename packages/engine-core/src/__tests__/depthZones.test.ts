import { describe, expect, it } from "vitest";

import { characterHeightAt, depthRatioAt } from "../game/logic/depthScale";
import type { SceneDepthScale } from "../game/types";

const scale: SceneDepthScale = {
  far: { z: 0, height: 2 }, near: { z: 10, height: 4 },
  zones: [{ area: [-2, 0, 2, 10], far: { z: 0, height: 1 }, near: { z: 10, height: 2 } }, { area: [1, 4, 5, 4], far: { z: 4, height: 3 }, near: { z: 4, height: 3 } }],
};

describe("depthScale.zones", () => {
  it("manda la primera zona que contiene los pies", () => {
    expect(characterHeightAt(scale, 5, 0)).toBeCloseTo(1.5);
    expect(characterHeightAt(scale, 4, 1.5)).toBeCloseTo(1.4);
    expect(characterHeightAt(scale, 4, 3)).toBe(3);
  });
  it("fuera de las zonas, o sin x, vale la escala de siempre", () => {
    expect(characterHeightAt(scale, 5, 9)).toBe(3);
    expect(characterHeightAt(scale, 5)).toBe(3);
    expect(depthRatioAt(scale, 5, 0)).toBeCloseTo(1.5 / 4);
  });
});
