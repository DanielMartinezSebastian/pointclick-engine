import { describe, expect, it } from "vitest";
import {
  followLimits,
  followParallaxOffset,
  followStep,
  followTarget,
  followViewHeight,
  PLANE_FOCUS_PER_DEPTH,
  planeFocusRadius,
  planeOccludes,
  planePaintKey,
  planeParallaxShift,
  pointInPolygon,
  visiblePlanes,
} from "../game/logic/planes";
import { toRuntimeScene } from "../game/runtime/registry";
import type { GameSceneConfig } from "../game/runtime/types";
import type { ScenePlane } from "../game/types";

const plane = (id: string, extra: Partial<ScenePlane> = {}): ScenePlane => ({ id, depth: 0, ...extra });
const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };

describe("planeParallaxShift", () => {
  it("el fondo (depth 0) no se desplaza respecto al mundo", () => {
    expect(planeParallaxShift(0, [2, -1])).toEqual([0, 0]);
  });
  it("delante se desplaza contra la camara, detras con ella, en proporcion a depth", () => {
    expect(planeParallaxShift(0.5, [2, -1])).toEqual([-1, 0.5]);
    expect(planeParallaxShift(-0.5, [2, -1])).toEqual([1, -0.5]);
  });
  it("en pantalla: el de detras se mueve menos que el fondo y el de delante mas", () => {
    // Pantalla = -camara (mundo) + shift: el fondo se mueve -2 en x.
    const screen = (depth: number) => -2 + planeParallaxShift(depth, [2, 0])[0];
    expect(screen(-0.6)).toBeCloseTo(-0.8);
    expect(screen(0)).toBeCloseTo(-2);
    expect(screen(0.3)).toBeCloseTo(-2.6);
    expect(Math.abs(screen(-0.6))).toBeLessThan(Math.abs(screen(0)));
    expect(Math.abs(screen(0.3))).toBeGreaterThan(Math.abs(screen(0)));
  });
  it("limita depth a -0.95 (un plano no queda clavado en el infinito)", () => {
    expect(planeParallaxShift(-5, [1, 0])[0]).toBeCloseTo(0.95);
  });
});

describe("orden por los pies", () => {
  const frame = plane("frame", { depth: 0.1, baseZ: 3 });
  it("con baseZ tapa a quien esta detras de su linea de suelo, no a quien esta delante", () => {
    expect(planeOccludes(frame, 2.9)).toBe(true);
    expect(planeOccludes(frame, 3)).toBe(false);
    expect(planeOccludes(frame, 8)).toBe(false);
  });
  it("sin baseZ: delante del fondo tapa siempre; detras, nunca", () => {
    expect(planeOccludes(plane("fg", { depth: 0.2 }), 100)).toBe(true);
    expect(planeOccludes(plane("bg", { depth: -0.4 }), -100)).toBe(false);
    expect(planeOccludes(plane("wall", { depth: 0 }), -100)).toBe(false);
  });
  it("la clave de pintado ordena varios planos por baseZ, con los demas en los extremos", () => {
    const planes = [plane("near", { baseZ: 10 }), plane("fg", { depth: 0.3 }), plane("far", { baseZ: -2 }), plane("bg", { depth: -0.5 })];
    const order = [...planes].sort((a, b) => planePaintKey(a) - planePaintKey(b)).map((p) => p.id);
    expect(order).toEqual(["bg", "far", "near", "fg"]);
  });
  it("visiblePlanes filtra por when", () => {
    const planes = [plane("a"), plane("b", { when: { flag: "x" } })];
    expect(visiblePlanes(planes, ctx).map((p) => p.id)).toEqual(["a"]);
    expect(visiblePlanes(planes, { ...ctx, flags: { x: true } }).map((p) => p.id)).toEqual(["a", "b"]);
  });
});

describe("planeFocusRadius", () => {
  const focus = { background: 4, foreground: 10 };
  it("sin foco por capas no desenfoca", () => {
    expect(planeFocusRadius(plane("p", { depth: 0.5 }), null)).toBe(0);
  });
  it("radio del grupo mas el automatico por depth y la correccion", () => {
    expect(planeFocusRadius(plane("p", { depth: 0.5 }), focus)).toBeCloseTo(10 + PLANE_FOCUS_PER_DEPTH * 0.5);
    expect(planeFocusRadius(plane("p", { depth: -0.5, focus: 2 }), focus)).toBeCloseTo(4 + PLANE_FOCUS_PER_DEPTH * 0.5 + 2);
    expect(planeFocusRadius(plane("p", { depth: 0 }), focus)).toBe(4);
    expect(planeFocusRadius(plane("p", { depth: 0, focus: -50 }), focus)).toBe(0);
  });
});

describe("seguimiento de camara", () => {
  it("followTarget limita al maximo de cada eje", () => {
    expect(followTarget({ x: 1.5, y: 0.5 }, [4, -0.2])).toEqual([1.5, -0.2]);
    expect(followTarget({ x: 1.5 }, [-4, 3])).toEqual([-1.5, 0]);
  });
  it("followStep suaviza hacia el objetivo y llega de golpe sin suavizado", () => {
    const [x] = followStep([0, 0], [1, 0], 350, 0.35);
    expect(x).toBeCloseTo(1 - Math.exp(-1));
    expect(followStep([0, 0], [1, 2], 16, 0)).toEqual([1, 2]);
    // Converge.
    let c: [number, number] = [0, 0];
    for (let i = 0; i < 200; i++) c = followStep(c, [1, 1], 16, 0.35);
    expect(c[0]).toBeCloseTo(1, 3);
  });
  it("followLimits: en 16:9 son los de follow; en vertical dejan recorrer todo el fondo", () => {
    const H = 19.28, A = 16 / 9, follow = { x: 0.8, y: 0.3 };
    expect(followLimits(H, A, A, follow)).toEqual([0.8, 0.3]);
    // Movil en vertical: la vista (alto H - 2y) es estrecha; la camara llega a los bordes del fondo.
    const aspect = 390 / 844;
    const [lx, ly] = followLimits(H, A, aspect, follow);
    const h = followViewHeight(H, A, aspect, follow);
    expect(lx + (h * aspect) / 2).toBeCloseTo((H * A) / 2);
    expect(ly).toBeCloseTo(0.3);
    // Pantalla muy ancha: sobra recorrido vertical.
    const [wx, wy] = followLimits(H, A, 21 / 9, follow);
    expect(wx).toBeCloseTo(0.8);
    expect(wy).toBeGreaterThan(0.3);
  });
  it("followTarget con topes propios y el parallax limitado a follow", () => {
    expect(followTarget({ x: 0.8 }, [9, 0], [12, 0])).toEqual([9, 0]);
    expect(followParallaxOffset({ x: 0.8, y: 0.3 }, [9, -2])).toEqual([0.8, -0.3]);
  });
  it("followViewHeight acerca la vista lo justo para no enseñar los bordes del fondo", () => {
    expect(followViewHeight(19.28, 16 / 9, 16 / 9, undefined)).toBe(19.28);
    const h = followViewHeight(19.28, 16 / 9, 16 / 9, { x: 1, y: 0.5 });
    expect(h).toBeCloseTo(Math.min(19.28 - 1, (19.28 * 16 / 9 - 2) / (16 / 9)));
    expect(h * (16 / 9) + 2).toBeLessThanOrEqual(19.28 * 16 / 9 + 1e-9);
    expect(h + 1).toBeLessThanOrEqual(19.28 + 1e-9);
  });
});

describe("pointInPolygon", () => {
  const notch: [number, number][] = [[0, 0], [1, 0], [1, 0.6], [0.6, 0.6], [0.6, 0.2], [0.4, 0.2], [0.4, 0.6], [0, 0.6]];
  it("dentro, fuera y en la muesca", () => {
    expect(pointInPolygon([0.1, 0.3], notch)).toBe(true);
    expect(pointInPolygon([0.5, 0.1], notch)).toBe(true);
    expect(pointInPolygon([0.5, 0.4], notch)).toBe(false);
    expect(pointInPolygon([0.5, 0.8], notch)).toBe(false);
  });
});

describe("toRuntimeScene", () => {
  it("conserva planes", () => {
    const planes = [plane("p", { mask: [[0, 0], [1, 0], [0, 1]] })];
    const config = { id: "a", label: "a", background: "", playerSpawn: [0, 0, 0], ground: {}, walls: [], interactions: [], planes } as unknown as GameSceneConfig;
    expect(toRuntimeScene(config).planes).toBe(planes);
  });
});
