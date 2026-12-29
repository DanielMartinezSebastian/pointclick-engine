import { describe, expect, it } from "vitest";
import { stepTouchesZone } from "../advanced";

describe("exits that do not depend on the fps (stepTouchesZone)", () => {
  const center: [number, number] = [0, 0], half: [number, number] = [1, 0.75];
  it("a long step through the zone touches it even if it starts and ends outside", () => {
    expect(stepTouchesZone([0, 3], [0, -3], center, half)).toBe(true);
    expect(stepTouchesZone([-5, 0.2], [5, 0.2], center, half)).toBe(true);
  });
  it("a step that ends inside, starts inside or stays still inside does too", () => {
    expect(stepTouchesZone([0, 3], [0.5, 0.5], center, half)).toBe(true);
    expect(stepTouchesZone([0.2, 0.2], [0.2, 0.2], center, half)).toBe(true);
  });
  it("those that pass next to it do not", () => {
    expect(stepTouchesZone([2, 3], [2, -3], center, half)).toBe(false);
    expect(stepTouchesZone([-3, 2], [3, 1.5], center, half)).toBe(false);
    expect(stepTouchesZone([3, 3], [3, 3], center, half)).toBe(false);
  });
});
