import { describe, expect, it } from "vitest";
import { stickAt } from "../GameControls";

describe("stickAt", () => {
  it("does not move with a tremble", () => { expect(stickAt(3, -4)).toEqual([0, 0]); });
  it("says how far the finger is, each way", () => { const [x, y] = stickAt(17, 0); expect(x).toBeCloseTo(0.5); expect(y).toBe(0); });
  it("never goes beyond its circle", () => { const [x, y] = stickAt(-300, 400); expect(Math.hypot(x, y)).toBeCloseTo(1); expect(x).toBeCloseTo(-0.6); expect(y).toBeCloseTo(0.8); });
});
