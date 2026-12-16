import { describe, expect, it } from "vitest";

import { exceedsSlop, floatingAxes } from "./floatingJoystick";

describe("joystick flotante", () => {
  it("un dedo casi quieto no es un arrastre", () => {
    expect(exceedsSlop(5, 5, 12)).toBe(false);
    expect(exceedsSlop(10, 9, 12)).toBe(true);
  });

  it("dentro de la zona muerta no mueve", () => {
    expect(floatingAxes(3, 2, 56, 0.12)).toMatchObject({ x: 0, z: 0, active: false });
  });

  it("abajo en pantalla es sur (z positivo) y derecha es x positivo", () => {
    const a = floatingAxes(28, 28, 56);
    expect(a.active).toBe(true);
    expect(a.x).toBeCloseTo(0.5);
    expect(a.z).toBeCloseTo(0.5);
  });

  it("mas alla del radio el mando se queda en el borde y el eje vale 1", () => {
    const a = floatingAxes(0, -200, 56);
    expect(a.knob[1]).toBeCloseTo(-56);
    expect(a.z).toBeCloseTo(-1);
    expect(a.x).toBeCloseTo(0);
  });
});
