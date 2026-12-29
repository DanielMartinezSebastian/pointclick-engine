import { describe, expect, it } from "vitest";

import { exceedsSlop, floatingAxes } from "./floatingJoystick";

describe("joystick flotante", () => {
  it("un dedo casi quieto no es un arrastre", () => {
    expect(exceedsSlop(5, 5, 12)).toBe(false);
    expect(exceedsSlop(10, 9, 12)).toBe(true);
  });

  it("inside the dead zone it does not move", () => {
    expect(floatingAxes(3, 2, 56, 0.12)).toMatchObject({ x: 0, z: 0, active: false });
  });

  it("down the screen is south (positive z) and right is positive x", () => {
    const a = floatingAxes(28, 28, 56);
    expect(a.active).toBe(true);
    expect(a.x).toBeCloseTo(0.5);
    expect(a.z).toBeCloseTo(0.5);
  });

  it("beyond the radius the stick stays at the edge and the axis is 1", () => {
    const a = floatingAxes(0, -200, 56);
    expect(a.knob[1]).toBeCloseTo(-56);
    expect(a.z).toBeCloseTo(-1);
    expect(a.x).toBeCloseTo(0);
  });
});
