import { describe, expect, it } from "vitest";
import { LENS } from "./room";
import { inPicture, keepInside, nearer, seenOf } from "./view";

const PICTURE = { width: 31.5, height: 21 };
describe("the view of the picture", () => {
  it("shows the same height on a phone, standing or lying down", () => { expect(seenOf(14, 390 / 760, PICTURE)[1]).toBe(14); expect(seenOf(14, 16 / 9, PICTURE)[1]).toBe(14); });
  it("never shows what there is beyond", () => { expect(seenOf(40, 1, PICTURE)).toEqual([21, 21]); expect(seenOf(20, 3, PICTURE)[0]).toBeCloseTo(PICTURE.width); expect(keepInside([99, 99], [10, 10], PICTURE)).toEqual([10.75, 16]); });
  it("knows where somebody stands", () => { const [x, feet, scale] = inPicture(2, 0, 0, PICTURE); expect([x, scale]).toEqual([2, 1]); expect(feet).toBeCloseTo(LENS.horizon * PICTURE.height + LENS.eye); });
  it("goes closer evenly to the eye", () => { expect(nearer(10, 40, 0.5)).toBeCloseTo(20); expect(nearer(10, 40, 2)).toBe(40); });
});
