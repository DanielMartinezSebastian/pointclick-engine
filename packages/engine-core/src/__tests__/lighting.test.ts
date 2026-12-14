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
// Linterna hacia +x con apertura de 60 grados (semiangulo 30) y borde duro.
const spot = (extra: Partial<SceneLight> = {}): SceneLight =>
  point({ id: "s", kind: "spot", direction: [1, 0, 0], angle: Math.PI / 3, softness: 0, ...extra });

describe("parseHexColor", () => {
  it("acepta #rgb y #rrggbb y rechaza lo demas", () => {
    expect(parseHexColor("#ff0000")).toEqual([1, 0, 0]);
    expect(parseHexColor("#0f0")).toEqual([0, 1, 0]);
    expect(parseHexColor("red")).toBeNull();
    expect(parseHexColor("#12345")).toBeNull();
  });
});

describe("evaluateLight: luz puntual", () => {
  it("vale intensity en el centro, cae con suavidad y es 0 desde radius", () => {
    expect(evaluateLight([point()], [0, 0, 0], dark).intensity).toBeCloseTo(1);
    // smoothstep(10, 0, 5) = 0.5
    expect(evaluateLight([point()], [5, 0, 0], dark).intensity).toBeCloseTo(0.5);
    expect(evaluateLight([point()], [3, 0, 4], dark).intensity).toBeCloseTo(0.5);
    expect(evaluateLight([point()], [10, 0, 0], dark).intensity).toBe(0);
    expect(evaluateLight([point()], [0, 0, 20], dark).intensity).toBe(0);
  });
  it("la caida es monotona", () => {
    const at = (d: number) => lightContribution(point(), [d, 0, 0]);
    expect(at(1)).toBeGreaterThan(at(2));
    expect(at(2)).toBeGreaterThan(at(8));
  });
  it("da el color de la luz", () => {
    expect(evaluateLight([point({ color: "#ff8000" })], [1, 0, 0], dark).color).toEqual([1, 128 / 255, 0]);
  });
});

describe("evaluateLight: cono (spot)", () => {
  it("ilumina dentro del cono", () => {
    expect(evaluateLight([spot()], [5, 0, 0], dark).intensity).toBeCloseTo(0.5);
    // 20 grados fuera del eje, dentro del semiangulo de 30.
    const p20: [number, number, number] = [5 * Math.cos(Math.PI / 9), 0, 5 * Math.sin(Math.PI / 9)];
    expect(evaluateLight([spot()], p20, dark).intensity).toBeCloseTo(0.5);
  });
  it("no ilumina fuera del cono ni detras", () => {
    const p45: [number, number, number] = [5 * Math.cos(Math.PI / 4), 0, 5 * Math.sin(Math.PI / 4)];
    expect(evaluateLight([spot()], p45, dark).intensity).toBe(0);
    expect(evaluateLight([spot()], [-5, 0, 0], dark).intensity).toBe(0);
  });
  it("softness difumina el borde: a mitad de la franja, la mitad de luz", () => {
    // semiangulo 30, softness 0.5: pleno hasta 15 grados, 0 desde 30; en 22.5, smoothstep = 0.5.
    const s = spot({ softness: 0.5 });
    const at = (deg: number) => lightContribution(s, [Math.cos((deg * Math.PI) / 180), 0, Math.sin((deg * Math.PI) / 180)]);
    const center = at(0);
    expect(at(10) / center).toBeCloseTo(1);
    expect(at(22.5) / center).toBeCloseTo(0.5);
    expect(at(31)).toBe(0);
  });
  it("la direccion no necesita estar normalizada", () => {
    expect(evaluateLight([spot({ direction: [7, 0, 0] })], [5, 0, 0], dark).intensity).toBeCloseTo(0.5);
  });
});

describe("evaluateLight: ambiente y suma", () => {
  it("sin luces devuelve el ambiente", () => {
    expect(evaluateLight([], [0, 0, 0], { color: "#336699", intensity: 0.3 })).toEqual({
      color: [0x33 / 255, 0x66 / 255, 0x99 / 255],
      intensity: 0.3,
    });
  });
  it("todo a oscuras: intensidad 0 y el color del ambiente", () => {
    expect(evaluateLight([], [0, 0, 0], dark)).toEqual({ color: [0, 0, 0], intensity: 0 });
  });
  it("suma ambiente y luces, limitada a 1", () => {
    const amb = { color: "#ffffff", intensity: 0.2 };
    expect(evaluateLight([point()], [5, 0, 0], amb).intensity).toBeCloseTo(0.7);
    expect(evaluateLight([point(), point({ id: "q" })], [0, 0, 0], amb).intensity).toBe(1);
  });
  it("el color es la media ponderada por el aporte", () => {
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
  it("filtra por when y conserva el orden", () => {
    const lights = [point({ id: "a" }), point({ id: "b", when: { flag: "lamp" } }), point({ id: "c" })];
    expect(selectActiveLights(lights, ctx({})).map((l) => l.id)).toEqual(["a", "c"]);
    expect(selectActiveLights(lights, ctx({ lamp: true })).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(selectActiveLights(undefined, ctx({}))).toEqual([]);
  });
});

describe("facingToDirection", () => {
  it("norte se aleja de la camara, sur se acerca", () => {
    expect(facingToDirection("north")).toEqual([0, 0, -1]);
    expect(facingToDirection("south")).toEqual([0, 0, 1]);
    expect(facingToDirection("east")).toEqual([1, 0, 0]);
    expect(facingToDirection("west")).toEqual([-1, 0, 0]);
  });
});

describe("flickerFactor", () => {
  it("sin parpadeo vale 1", () => {
    expect(flickerFactor(undefined, 1234)).toBe(1);
    expect(flickerFactor(0, 1234)).toBe(1);
  });
  it("es determinista, continuo y esta en [1 - amount, 1]", () => {
    for (let t = 0; t < 3000; t += 17) {
      const v = flickerFactor(0.4, t);
      expect(v).toBe(flickerFactor(0.4, t));
      expect(v).toBeGreaterThanOrEqual(0.6);
      expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(flickerFactor(0.4, t + 1) - v)).toBeLessThan(0.05);
    }
  });
});
