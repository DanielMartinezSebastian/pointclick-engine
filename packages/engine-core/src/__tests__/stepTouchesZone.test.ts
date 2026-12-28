import { describe, expect, it } from "vitest";
import { stepTouchesZone } from "../advanced";

describe("salidas independientes de los fps (stepTouchesZone)", () => {
  const center: [number, number] = [0, 0], half: [number, number] = [1, 0.75];
  it("un paso largo que atraviesa la zona la toca aunque empiece y acabe fuera", () => {
    expect(stepTouchesZone([0, 3], [0, -3], center, half)).toBe(true);
    expect(stepTouchesZone([-5, 0.2], [5, 0.2], center, half)).toBe(true);
  });
  it("un paso que acaba dentro, empieza dentro o se queda quieto dentro, también", () => {
    expect(stepTouchesZone([0, 3], [0.5, 0.5], center, half)).toBe(true);
    expect(stepTouchesZone([0.2, 0.2], [0.2, 0.2], center, half)).toBe(true);
  });
  it("los que pasan por al lado, no", () => {
    expect(stepTouchesZone([2, 3], [2, -3], center, half)).toBe(false);
    expect(stepTouchesZone([-3, 2], [3, 1.5], center, half)).toBe(false);
    expect(stepTouchesZone([3, 3], [3, 3], center, half)).toBe(false);
  });
});
