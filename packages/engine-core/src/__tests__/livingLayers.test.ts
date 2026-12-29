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

// The first four blocks are the tests of the prototype (apps/web-demo/lab-content/magma/model.test.ts), with routes of [x, y].
const line: Polyline = { points: [[0, 0], [0.3, 0], [0.3, 0.4]], widths: [0.1, 0.2, 0.3] };
const river: Polyline = {
  points: [[0.68, 0.34], [0.6, 0.36], [0.46, 0.395], [0.36, 0.42], [0.45, 0.47], [0.32, 0.49], [0.14, 0.48], [0.17, 0.55], [0.25, 0.56]],
  widths: [0.025, 0.032, 0.044, 0.055, 0.065, 0.08, 0.08, 0.105, 0.11],
};
const glyphs = (extra: Partial<LivingGlyphs> = {}): LivingGlyphs => ({ path: river, speed: 0.045, spacing: 0.022, ...extra });

describe("portable channel (prototype of /lab/magma)", () => {
  it("measures segments and interpolates point, tangent and width", () => {
    expect(polylineLength(line.points)).toBeCloseTo(0.7);
    const s = samplePolyline(line, 0.5);
    expect(s.point[0]).toBeCloseTo(0.3);
    expect(s.point[1]).toBeCloseTo(0.2);
    expect(s.width).toBeCloseTo(0.25);
    expect(s.tangent).toEqual([0, 1]);
    expect(samplePolyline(line, -1).point[0]).toBe(0);
    expect(samplePolyline(line, 5).point[1]).toBeCloseTo(0.4);
  });
  it("tolerates repeated points and rejects an empty route", () => {
    expect(samplePolyline({ points: [[0, 0], [0, 0]] }, 1).point[0]).toBe(0);
    expect(() => samplePolyline({ points: [] }, 0)).toThrow();
    expect(polylineLength([])).toBe(0);
  });
  it("wraps glyphs, keeps their lane and is deterministic", () => {
    const p = glyphAt(glyphs(), 4, 1250);
    expect(p).toEqual(glyphAt(glyphs(), 4, 1250));
    expect(p).not.toEqual(glyphAt(glyphs(), 4, 2250));
    expect(Math.abs(p.lane)).toBeLessThan(0.5);
    const lap = (polylineLength(river.points) / 0.045) * 1000;
    expect(glyphAt(glyphs(), 4, 1250 + lap).point[0]).toBeCloseTo(p.point[0]);
    expect(glyphAt(glyphs({ speed: 0 }), 4, 500)).toEqual(glyphAt(glyphs({ speed: 0 }), 4, 0));
  });
  it("derives flow and lights from the same channel", () => {
    expect(nearestOnPolyline(line, [0.15, 0]).distance).toBe(0);
    const plane: ScenePlane = { id: "magma", depth: 0, living: { glyphs: glyphs({ speed: 0.018 }), emit: { count: 7, color: "#ffb04e", intensity: 0.24, radius: 2.7 } } };
    const toWorld = ([x, y]: [number, number]): [number, number, number] => [x * 10, (1 - y) * 10, 0];
    expect(planeEmittedLights(plane, 0, toWorld)).toHaveLength(7);
    expect(planeEmittedLights(plane, 0, toWorld)).toEqual(planeEmittedLights(plane, 0, toWorld));
    expect(planeEmittedLights(plane, 1000, toWorld)[0]!.position).not.toEqual(planeEmittedLights(plane, 0, toWorld)[0]!.position);
    const off = { ...plane, living: { ...plane.living, emit: { ...plane.living!.emit!, intensity: 0 } } };
    expect(planeEmittedLights(off, 1000, toWorld).every((light) => light.intensity === 0)).toBe(true);
    // Without a group, the usual lights; with a group (ADR-0016), they reach their plane and indoors.
    expect(planeEmittedLights(plane, 0, toWorld)[0]!.groups).toBeUndefined();
    expect(planeEmittedLights({ ...plane, group: "far" }, 0, toWorld)[0]!.groups).toEqual(["background", "far"]);
  });
});

describe("glyphs", () => {
  it("the seed changes lanes and characters; without a seed it is that of the prototype", () => {
    expect(glyphAt(glyphs({ seed: 3 }), 2, 0).lane).not.toBe(glyphAt(glyphs(), 2, 0).lane);
    expect(glyphAt(glyphs({ seed: 0 }), 2, 0)).toEqual(glyphAt(glyphs(), 2, 0));
  });
  it("cell is within the charset, brightness in [0.65, 1], default size grows downwards", () => {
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
  it("glyphCount: length / spacing, with a limit", () => {
    expect(glyphCount(glyphs())).toBe(Math.floor(polylineLength(river.points) / 0.022));
    expect(glyphCount(glyphs({ spacing: 0.0001 }))).toBe(MAX_GLYPHS);
    expect(glyphCount(glyphs({ spacing: 0 }))).toBe(0);
  });
});

describe("planeEmittedLights", () => {
  const toWorld = ([x, y]: [number, number]): [number, number, number] => [x, y, -3];
  it("none without emit or without a route", () => {
    expect(planeEmittedLights({ id: "p", depth: 0 }, 0, toWorld)).toEqual([]);
    expect(planeEmittedLights({ id: "p", depth: 0, living: { emit: { count: 2, color: "#fff", intensity: 1, radius: 2 } } }, 0, toWorld)).toEqual([]);
  });
  it("ids, colour, radius, profile and world position with mapToWorld; spread along the route", () => {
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
    // With the route of flow it moves at flow.speed * 0.04 per second.
    expect(planeEmittedLights(plane, 1000, toWorld)[0]!.position[0]).toBeCloseTo(0.04);
  });
});
