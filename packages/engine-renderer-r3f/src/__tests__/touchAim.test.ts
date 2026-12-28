import { describe, expect, it } from "vitest";

import { aimAt, aimAtScene, setSceneAim } from "../adapters/touchAim";

const door = { left: 100, top: 50, right: 110, bottom: 200 }, lamp = { left: 150, top: 50, right: 170, bottom: 70 };

describe("la puntería de un dedo", () => {
  it("lo que está debajo gana, aunque otra cosa quede cerca; el primero de la lista, si se solapan", () => {
    expect(aimAt([105, 60], [door, lamp])).toEqual({ index: 0, at: [105, 60] });
    expect(aimAt([105, 60], [{ ...door, left: 0 }, door])!.index).toBe(0);
  });

  it("cerca de una puerta estrecha cuenta como en ella, con el punto ya dentro", () => {
    expect(aimAt([78, 120], [door, lamp])).toEqual({ index: 0, at: [102, 120] });
    expect(aimAt([135, 60], [door, lamp])!.index).toBe(1);
  });

  it("junto a algo grande se toca el suelo, sin margen", () => {
    const wall = { left: 100, top: 0, right: 400, bottom: 300 };
    expect(aimAt([85, 150], [wall])).toBeNull();
    expect(aimAt([98, 150], [wall])).toBeNull();
    expect(aimAt([105, 210], [door]), "una puerta es estrecha, pero alta").toBeNull();
    expect(aimAt([85, 120], [door])!.index).toBe(0);
  });

  it("lejos de todo no se corrige: es el suelo", () => {
    expect(aimAt([60, 120], [door, lamp])).toBeNull();
    expect(aimAt([60, 120], [])).toBeNull();
  });

  it("algo de menos de un píxel también se puede tocar", () => {
    expect(aimAt([10, 10], [{ left: 20, top: 9, right: 20.5, bottom: 11 }])!.at[0]).toBeCloseTo(20.25);
  });

  it("sin visor no hay a qué apuntar", () => {
    const off = setSceneAim((x, y) => ({ x: x + 1, y }));
    expect(aimAtScene(1, 2, null)).toEqual({ x: 2, y: 2 });
    off();
    expect(aimAtScene(1, 2, null)).toBeNull();
  });
});
