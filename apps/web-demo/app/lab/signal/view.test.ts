import { describe, expect, it } from "vitest";
import { PICTURE } from "../../../lab-content/signal/scene";
import { inPicture, keepInside, seenOf } from "./view";

describe("the view of the picture", () => {
  it("shows the same height on a phone, standing or lying down", () => { expect(seenOf(14, 390 / 760)[1]).toBe(14); expect(seenOf(14, 16 / 9)[1]).toBe(14); });
  it("never shows what there is beyond", () => { expect(seenOf(40, 1)).toEqual([21, 21]); expect(seenOf(20, 3)[0]).toBeCloseTo(PICTURE.width); expect(keepInside([99, 99], [10, 10])).toEqual([10.75, 16]); });
  it("knows where somebody stands", () => { const [x, feet, scale] = inPicture(2, 0, 0); expect([x, scale]).toEqual([2, 1]); expect(feet).toBeCloseTo(PICTURE.horizon * PICTURE.height + PICTURE.eye); });
});
