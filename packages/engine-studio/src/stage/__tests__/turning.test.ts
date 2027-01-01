import { expect, it } from "vitest";
import { Quaternion, Vector3 } from "three";
import { calm, degreesOf, pieceSpun, quaternionOf, spun } from "../turning";

it("goes round with the mouse, as far as one wants, and says it in one way", () => {
  expect(spun([0, 0, 0], 75, 0)).toEqual([0, 45, 0]); expect(spun([0, 90, 0], 100, 0)).toEqual([0, 150, 0]); expect(spun([0, 150, 0], 100, 0)).toEqual([0, -150, 0]); expect(spun([0, 10, 0], 50, 99, { upright: true })).toEqual([0, 40, 0]); expect(spun([0, 0, 0], 30, 0, { snap: true })).toEqual([0, 15, 0]);
});
it("leans towards whoever looks, wherever they are, and rolls like a wheel", () => {
  expect(spun([0, 0, 0], 0, 50)).toEqual([30, 0, 0]); expect(spun([0, 0, 0], 50, 0, { roll: true })).toEqual([0, 0, -30]);
  // Seen from the right, its top still comes to whoever looks.
  const eye = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), top = new Vector3(0, 1, 0).applyQuaternion(quaternionOf(spun([0, 0, 0], 0, 50, { eye }))); expect(top.x).toBeCloseTo(0.5, 1); expect(top.z).toBeCloseTo(0, 1);
  const any = quaternionOf([20, 130, -40]); expect(quaternionOf(degreesOf(any)).angleTo(any)).toBeLessThan(0.01);
});
it("a piece has an angle and a height to be seen from, and leans", () => {
  const from = { angle: 10, elevation: 10, leanX: 0, leanZ: 170 }; expect(pieceSpun(from, 50, 50)).toEqual({ angle: 340, elevation: 30 }); expect(pieceSpun(from, -50, 50, true)).toEqual({ leanX: 30, leanZ: -160 }); expect(pieceSpun(from, 0, 999)).toMatchObject({ elevation: 85 }); expect([calm(6), calm(20), calm(-20)]).toEqual([0, 12, -12]);
});
