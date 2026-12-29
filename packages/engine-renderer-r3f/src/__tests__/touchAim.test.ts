import { describe, expect, it } from "vitest";

import { aimAt, aimAtScene, setSceneAim } from "../adapters/touchAim";

const door = { left: 100, top: 50, right: 110, bottom: 200 }, lamp = { left: 150, top: 50, right: 170, bottom: 70 };

describe("a finger's aim", () => {
  it("what is underneath wins, even if something else is close; the first of the list, if they overlap", () => {
    expect(aimAt([105, 60], [door, lamp])).toEqual({ index: 0, at: [105, 60] });
    expect(aimAt([105, 60], [{ ...door, left: 0 }, door])!.index).toBe(0);
  });

  it("close to a narrow door counts as on it, with the point already inside", () => {
    expect(aimAt([78, 120], [door, lamp])).toEqual({ index: 0, at: [102, 120] });
    expect(aimAt([135, 60], [door, lamp])!.index).toBe(1);
  });

  it("next to something big the floor is touched, without a margin", () => {
    const wall = { left: 100, top: 0, right: 400, bottom: 300 };
    expect(aimAt([85, 150], [wall])).toBeNull();
    expect(aimAt([98, 150], [wall])).toBeNull();
    expect(aimAt([105, 210], [door]), "a door is narrow, but tall").toBeNull();
    expect(aimAt([85, 120], [door])!.index).toBe(0);
  });

  it("far from everything there is no correction: it is the floor", () => {
    expect(aimAt([60, 120], [door, lamp])).toBeNull();
    expect(aimAt([60, 120], [])).toBeNull();
  });

  it("something smaller than a pixel can be touched too", () => {
    expect(aimAt([10, 10], [{ left: 20, top: 9, right: 20.5, bottom: 11 }])!.at[0]).toBeCloseTo(20.25);
  });

  it("without a viewport there is nothing to aim at", () => {
    const off = setSceneAim((x, y) => ({ x: x + 1, y }));
    expect(aimAtScene(1, 2, null)).toEqual({ x: 2, y: 2 });
    off();
    expect(aimAtScene(1, 2, null)).toBeNull();
  });
});
