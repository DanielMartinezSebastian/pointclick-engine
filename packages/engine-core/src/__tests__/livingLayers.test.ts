import { describe, expect, it } from "vitest";
import {
  glyphAt,
  glyphCount,
  MAX_GLYPHS,
  nearestOnPolyline,
  planeEmittedLights,
  polylineLength,
  samplePolyline,
} from "../game/logic/livingLayers";
import type { LivingGlyphs, Polyline, ScenePlane } from "../game/types";

// Los cuatro primeros bloques son los tests del prototipo de Codex
// (apps/web-demo/lab-content/magma/model.test.ts), con rutas de [x, y].
const line: Polyline = { points: [[0, 0], [0.3, 0], [0.3, 0.4]], widths: [0.1, 0.2, 0.3] };
const river: Polyline = {
  points: [[0.68, 0.34], [0.6, 0.36], [0.46, 0.395], [0.36, 0.42], [0.45, 0.47], [0.32, 0.49], [0.14, 0.48], [0.17, 0.55], [0.25, 0.56]],
  widths: [0.025, 0.032, 0.044, 0.055, 0.065, 0.08, 0.08, 0.105, 0.11],
};
const glyphs = (extra: Partial<LivingGlyphs> = {}): LivingGlyphs => ({ path: river, speed: 0.045, spacing: 0.022, ...extra });

describe("cauce portable (prototipo de /lab/magma)", () => {
  it("mide segmentos e interpola punto, tangente y ancho", () => {
    expect(polylineLength(line.points)).toBeCloseTo(0.7);
    const s = samplePolyline(line, 0.5);
    expect(s.point[0]).toBeCloseTo(0.3);
    expect(s.point[1]).toBeCloseTo(0.2);
    expect(s.width).toBeCloseTo(0.25);
    expect(s.tangent).toEqual([0, 1]);
    expect(samplePolyline(line, -1).point[0]).toBe(0);
    expect(samplePolyline(line, 5).point[1]).toBeCloseTo(0.4);
  });
  it("tolera puntos repetidos y rechaza la ruta vacía", () => {
    expect(samplePolyline({ points: [[0, 0], [0, 0]] }, 1).point[0]).toBe(0);
    expect(() => samplePolyline({ points: [] }, 0)).toThrow();
    expect(polylineLength([])).toBe(0);
  });
  it("envuelve glifos, conserva su carril y es determinista", () => {
    const p = glyphAt(glyphs(), 4, 1250);
    expect(p).toEqual(glyphAt(glyphs(), 4, 1250));
    expect(p).not.toEqual(glyphAt(glyphs(), 4, 2250));
    expect(Math.abs(p.lane)).toBeLessThan(0.5);
    const lap = (polylineLength(river.points) / 0.045) * 1000;
    expect(glyphAt(glyphs(), 4, 1250 + lap).point[0]).toBeCloseTo(p.point[0]);
    expect(glyphAt(glyphs({ speed: 0 }), 4, 500)).toEqual(glyphAt(glyphs({ speed: 0 }), 4, 0));
  });
  it("deriva flujo y luces del mismo cauce", () => {
    expect(nearestOnPolyline(line, [0.15, 0]).distance).toBe(0);
    const plane: ScenePlane = { id: "magma", depth: 0, living: { glyphs: glyphs({ speed: 0.018 }), emit: { count: 7, color: "#ffb04e", intensity: 0.24, radius: 2.7 } } };
    const toWorld = ([x, y]: [number, number]): [number, number, number] => [x * 10, (1 - y) * 10, 0];
    expect(planeEmittedLights(plane, 0, toWorld)).toHaveLength(7);
    expect(planeEmittedLights(plane, 0, toWorld)).toEqual(planeEmittedLights(plane, 0, toWorld));
    expect(planeEmittedLights(plane, 1000, toWorld)[0]!.position).not.toEqual(planeEmittedLights(plane, 0, toWorld)[0]!.position);
    const off = { ...plane, living: { ...plane.living, emit: { ...plane.living!.emit!, intensity: 0 } } };
    expect(planeEmittedLights(off, 1000, toWorld).every((light) => light.intensity === 0)).toBe(true);
    // Sin grupo, luces de siempre; con grupo (ADR-0016), llegan a su plano y al interior.
    expect(planeEmittedLights(plane, 0, toWorld)[0]!.groups).toBeUndefined();
    expect(planeEmittedLights({ ...plane, group: "lejos" }, 0, toWorld)[0]!.groups).toEqual(["background", "lejos"]);
  });
});

describe("glifos", () => {
  it("la semilla cambia carriles y caracteres; sin semilla es la del prototipo", () => {
    expect(glyphAt(glyphs({ seed: 3 }), 2, 0).lane).not.toBe(glyphAt(glyphs(), 2, 0).lane);
    expect(glyphAt(glyphs({ seed: 0 }), 2, 0)).toEqual(glyphAt(glyphs(), 2, 0));
  });
  it("cell está dentro del charset, brillo en [0.65, 1], tamaño por defecto crece hacia abajo", () => {
    for (let i = 0; i < 40; i++) {
      const g = glyphAt(glyphs({ charset: "AB" }), i, i * 37);
      expect(g.cell).toBeGreaterThanOrEqual(0);
      expect(g.cell).toBeLessThan(2);
      expect(g.brightness).toBeGreaterThanOrEqual(0.65);
      expect(g.brightness).toBeLessThanOrEqual(1);
      expect(g.size).toBeCloseTo(0.006 + g.point[1] * 0.024);
    }
    expect(glyphAt(glyphs({ size: 0.05 }), 1, 0).size).toBe(0.05);
  });
  it("glyphCount: longitud / spacing, con tope", () => {
    expect(glyphCount(glyphs())).toBe(Math.floor(polylineLength(river.points) / 0.022));
    expect(glyphCount(glyphs({ spacing: 0.0001 }))).toBe(MAX_GLYPHS);
    expect(glyphCount(glyphs({ spacing: 0 }))).toBe(0);
  });
});

describe("planeEmittedLights", () => {
  const toWorld = ([x, y]: [number, number]): [number, number, number] => [x, y, -3];
  it("sin emit o sin ruta, ninguna", () => {
    expect(planeEmittedLights({ id: "p", depth: 0 }, 0, toWorld)).toEqual([]);
    expect(planeEmittedLights({ id: "p", depth: 0, living: { emit: { count: 2, color: "#fff", intensity: 1, radius: 2 } } }, 0, toWorld)).toEqual([]);
  });
  it("ids, color, radio, perfil y posición en mundo con mapToWorld; repartidas por la ruta", () => {
    const plane: ScenePlane = {
      id: "hall", depth: -0.5,
      living: { flow: { speed: 1, path: { points: [[0, 0.5], [1, 0.5]] } }, emit: { count: 4, color: "#ff8800", intensity: 0.5, radius: 6, profile: "flame" } },
    };
    const lights = planeEmittedLights(plane, 0, toWorld);
    expect(lights.map((l) => l.id)).toEqual(["hall:emit-0", "hall:emit-1", "hall:emit-2", "hall:emit-3"]);
    expect(lights.map((l) => l.position[0])).toEqual([0, 0.25, 0.5, 0.75]);
    expect(lights.every((l) => l.position[1] === 0.5 && l.position[2] === -3)).toBe(true);
    expect(lights[0]).toMatchObject({ kind: "point", color: "#ff8800", radius: 6, profile: "flame" });
    expect(lights[0]!.intensity).toBeCloseTo(0.5);
    // Con la ruta de flow avanza a flow.speed * 0.04 por segundo.
    expect(planeEmittedLights(plane, 1000, toWorld)[0]!.position[0]).toBeCloseTo(0.04);
  });
});
