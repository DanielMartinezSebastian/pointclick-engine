import { describe, expect, it } from "vitest";
import { Mesh, Raycaster, Vector3 } from "three";
import type { GameVec3 } from "@pointclick-engine/engine-core";
import { fovFor } from "../scene/SceneVolume";
import { shapeGeometry } from "../scene/shapeGeometry";

describe("scenes with volume", () => {
  it("have plain shapes that stand on their foot and look outwards", () => {
    for (const shape of ["box", "cylinder", "ramp", "stairs"] as const) {
      const geometry = shapeGeometry(shape, [2, 1, 4] as GameVec3); geometry.computeBoundingBox(); const { min, max } = geometry.boundingBox!;
      [min.x, min.y, min.z, max.x, max.y, max.z].forEach((n, i) => expect(n).toBeCloseTo([-1, 0, -2, 1, 1, 2][i]!, 5));
      // From every side there is a face that looks at whoever looks.
      const mesh = new Mesh(geometry), seen = (from: [number, number, number], to: [number, number, number]) => new Raycaster(new Vector3(...from), new Vector3(...to)).intersectObject(mesh).length;
      expect(seen([0.1, 5, -1.5], [0, -1, 0])).toBeGreaterThan(0); expect(seen([5, 0.2, -1.2], [-1, 0, 0])).toBeGreaterThan(0); expect(seen([-5, 0.2, -1.2], [1, 0, 0])).toBeGreaterThan(0); expect(seen([0.1, 0.5, -9], [0, 0, 1])).toBeGreaterThan(0); expect(seen([0.1, 0.05, 9], [0, 0, -1])).toBeGreaterThan(0); expect(seen([0.1, -3, 0.3], [0, 1, 0])).toBeGreaterThan(0);
    }
  });
  it("take in more from top to bottom on a narrow screen", () => { expect(fovFor(42, 16 / 9)).toBe(42); expect(fovFor(42, 0.5)).toBeGreaterThan(80); });
});
