import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { DEFAULT_SCENE_CAMERA, sceneProjection } from "@pointclick-engine/engine-core/advanced";
import { standingPlace } from "../lighting/standingPlace";

const frame: [number, number] = [384, 216], room = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame }), WIDTH = room.viewWidth, HEIGHT = DEFAULT_SCENE_CAMERA.viewHeight;
/** A drawing of 40 × 60 pixels with its foot on (200, 180). */
const rect: [number, number, number, number] = [180 / 384, 120 / 216, 40 / 384, 60 / 216], z = room.floorZ(180, -2.3);

describe("a flat drawing, for the light", () => {
  it("stands on its spot, and each corner is seen where it is painted", () => {
    const { matrix, feet } = standingPlace(rect, WIDTH, HEIGHT, -2.5, z);
    for (const [x, y, column, row] of [[-0.5, 0.5, 180, 120], [0.5, 0.5, 220, 120], [-0.5, -0.5, 180, 180]] as const) {
      const at = new Vector3(x, y, 0).applyMatrix4(matrix), [px, py] = room.worldToPixel([at.x, at.y, at.z]); expect(px).toBeCloseTo(column, 4); expect(py).toBeCloseTo(row, 4); expect(at.z).toBeCloseTo(z, 6);
    }
    expect(feet[1]).toBeCloseTo(-2.3, 4); expect(feet[2]).toBeCloseTo(z, 6);
  });
  it("without a depth of its own, it is on the floor under it", () => expect(standingPlace(rect, WIDTH, HEIGHT, -2.5).feet[2]).toBeCloseTo(z, 4));
  it("goes with a floor that is not in the middle of the world", () => expect(standingPlace(rect, WIDTH, HEIGHT, -2.5, z, false, 7).feet[0]).toBeCloseTo(room.viewX(200) + 7, 4));
  it("mirrored, its left is on the right", () => { const { matrix } = standingPlace(rect, WIDTH, HEIGHT, -2.5, z, true); expect(new Vector3(-0.5, 0, 0).applyMatrix4(matrix).x).toBeCloseTo(room.viewX(220), 4); });
});
