import { describe, expect, it } from "vitest";
import { isDoubleClick } from "../sprite/player/running";

describe("a double click on the floor", () => {
  const first = { x: 2, z: 1, at: 1000 };
  it("is two in a moment, in the same place", () => { expect(isDoubleClick(first, { x: 2.3, z: 0.8, at: 1200 })).toBe(true); });
  it("is not one alone, nor two apart", () => { expect(isDoubleClick(null, first)).toBe(false); expect(isDoubleClick(first, { ...first, at: 1600 })).toBe(false); expect(isDoubleClick(first, { x: 6, z: 1, at: 1100 })).toBe(false); });
});
