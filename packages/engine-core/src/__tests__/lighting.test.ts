import { describe, expect, it } from "vitest";
import {
  evaluateLight,
  facingToDirection,
  flickerFactor,
  lightContribution,
  parseHexColor,
  selectActiveLights,
} from "../game/logic/lighting";
import type { ConditionContext } from "../game/narrative/conditions";
import type { SceneAmbientLight, SceneLight } from "../game/types";

const dark: SceneAmbientLight = { color: "#000000", intensity: 0 };
const point = (extra: Partial<SceneLight> = {}): SceneLight => ({
  id: "p",
  kind: "point",
  position: [0, 0, 0],
  color: "#ffffff",
  intensity: 1,
  radius: 10,
  ...extra,
});
// Flashlight towards +x with an angle of 60 degrees (half of it, 30) and a hard edge.
const spot = (extra: Partial<SceneLight> = {}): SceneLight =>
  point({ id: "s", kind: "spot", direction: [1, 0, 0], angle: Math.PI / 3, softness: 0, ...extra });

describe("parseHexColor", () => {
  it("accepts #rgb and #rrggbb and rejects the rest", () => {
    expect(parseHexColor("#ff0000")).toEqual([1, 0, 0]);
    expect(parseHexColor("#0f0")).toEqual([0, 1, 0]);
    expect(parseHexColor("red")).toBeNull();
    expect(parseHexColor("#12345")).toBeNull();
  });
});

describe("evaluateLight: point light", () => {
  it("is intensity at the centre, falls softly and is 0 from radius", () => {
    expect(evaluateLight([point()], [0, 0, 0], dark).intensity).toBeCloseTo(1);
    // smoothstep(10, 0, 5) = 0.5
    expect(evaluateLight([point()], [5, 0, 0], dark).intensity).toBeCloseTo(0.5);
    expect(evaluateLight([point()], [3, 0, 4], dark).intensity).toBeCloseTo(0.5);
    expect(evaluateLight([point()], [10, 0, 0], dark).intensity).toBe(0);
    expect(evaluateLight([point()], [0, 0, 20], dark).intensity).toBe(0);
  });
  it("the falloff is monotonic", () => {
    const at = (d: number) => lightContribution(point(), [d, 0, 0]);
    expect(at(1)).toBeGreaterThan(at(2));
    expect(at(2)).toBeGreaterThan(at(8));
  });
  it("gives the colour of the light", () => {
    expect(evaluateLight([point({ color: "#ff8000" })], [1, 0, 0], dark).color).toEqual([1, 128 / 255, 0]);
  });
});

describe("evaluateLight: cone (spot)", () => {
  it("lights inside the cone", () => {
    expect(evaluateLight([spot()], [5, 0, 0], dark).intensity).toBeCloseTo(0.5);
    // 20 degrees off the axis, within the half angle of 30.
    const p20: [number, number, number] = [5 * Math.cos(Math.PI / 9), 0, 5 * Math.sin(Math.PI / 9)];
    expect(evaluateLight([spot()], p20, dark).intensity).toBeCloseTo(0.5);
  });
  it("does not light outside the cone or behind", () => {
    const p45: [number, number, number] = [5 * Math.cos(Math.PI / 4), 0, 5 * Math.sin(Math.PI / 4)];
    expect(evaluateLight([spot()], p45, dark).intensity).toBe(0);
    expect(evaluateLight([spot()], [-5, 0, 0], dark).intensity).toBe(0);
  });
  it("softness blurs the edge: halfway through the band, half the light", () => {
    // half angle 30, softness 0.5: full up to 15 degrees, 0 from 30; at 22.5, smoothstep = 0.5.
    const s = spot({ softness: 0.5 });
    const at = (deg: number) => lightContribution(s, [Math.cos((deg * Math.PI) / 180), 0, Math.sin((deg * Math.PI) / 180)]);
    const center = at(0);
    expect(at(10) / center).toBeCloseTo(1);
    expect(at(22.5) / center).toBeCloseTo(0.5);
    expect(at(31)).toBe(0);
  });
  it("the direction does not have to be normalised", () => {
    expect(evaluateLight([spot({ direction: [7, 0, 0] })], [5, 0, 0], dark).intensity).toBeCloseTo(0.5);
  });
});

describe("evaluateLight: ambient and sum", () => {
  it("without lights it returns the ambient", () => {
    expect(evaluateLight([], [0, 0, 0], { color: "#336699", intensity: 0.3 })).toEqual({
      color: [0x33 / 255, 0x66 / 255, 0x99 / 255],
      intensity: 0.3,
    });
  });
  it("all dark: intensity 0 and the colour of the ambient", () => {
    expect(evaluateLight([], [0, 0, 0], dark)).toEqual({ color: [0, 0, 0], intensity: 0 });
  });
  it("adds ambient and lights, limited to 1", () => {
    const amb = { color: "#ffffff", intensity: 0.2 };
    expect(evaluateLight([point()], [5, 0, 0], amb).intensity).toBeCloseTo(0.7);
    expect(evaluateLight([point(), point({ id: "q" })], [0, 0, 0], amb).intensity).toBe(1);
  });
  it("the colour is the average weighted by what each gives", () => {
    const red = point({ id: "r", color: "#ff0000" });
    const blue = point({ id: "b", color: "#0000ff", intensity: 3 });
    const { color } = evaluateLight([red, blue], [0, 0, 0], dark);
    expect(color[0]).toBeCloseTo(0.25);
    expect(color[1]).toBeCloseTo(0);
    expect(color[2]).toBeCloseTo(0.75);
  });
});

describe("selectActiveLights", () => {
  const ctx = (flags: Record<string, boolean>): ConditionContext => ({
    flags,
    inventory: [],
    placedItems: [],
    sceneId: "s",
    visitedSceneIds: [],
  });
  it("filters by when and keeps the order", () => {
    const lights = [point({ id: "a" }), point({ id: "b", when: { flag: "lamp" } }), point({ id: "c" })];
    expect(selectActiveLights(lights, ctx({})).map((l) => l.id)).toEqual(["a", "c"]);
    expect(selectActiveLights(lights, ctx({ lamp: true })).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(selectActiveLights(undefined, ctx({}))).toEqual([]);
  });
});

describe("facingToDirection", () => {
  it("north goes away from the camera, south comes closer", () => {
    expect(facingToDirection("north")).toEqual([0, 0, -1]);
    expect(facingToDirection("south")).toEqual([0, 0, 1]);
    expect(facingToDirection("east")).toEqual([1, 0, 0]);
    expect(facingToDirection("west")).toEqual([-1, 0, 0]);
  });
});

describe("flickerFactor", () => {
  it("without flicker it is 1", () => {
    expect(flickerFactor(undefined, 1234)).toBe(1);
    expect(flickerFactor(0, 1234)).toBe(1);
  });
  it("is deterministic, continuous and within [1 - amount, 1]", () => {
    for (let t = 0; t < 3000; t += 17) {
      const v = flickerFactor(0.4, t);
      expect(v).toBe(flickerFactor(0.4, t));
      expect(v).toBeGreaterThanOrEqual(0.6);
      expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(flickerFactor(0.4, t + 1) - v)).toBeLessThan(0.05);
    }
  });
});
