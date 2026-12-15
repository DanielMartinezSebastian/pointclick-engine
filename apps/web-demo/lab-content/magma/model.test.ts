import { describe, expect, it } from "vitest";
import { emittedLights, glyphPosition, nearestRiver, polylineLength, river, sampleRiver } from "./model";

describe("cauce portable", () => {
  const line = [{ x: 0, y: 0, width: .1 }, { x: .3, y: 0, width: .2 }, { x: .3, y: .4, width: .3 }];
  it("mide segmentos e interpola punto, tangente y ancho", () => {
    expect(polylineLength(line)).toBeCloseTo(.7);
    expect(sampleRiver(line, .5)).toEqual({ x: .3, y: .2, width: .25, tangent: { x: 0, y: 1 } });
    expect(sampleRiver(line, -1).x).toBe(0);
    expect(sampleRiver(line, 5).y).toBeCloseTo(.4);
  });
  it("tolera puntos repetidos y rechaza el cauce vacío", () => {
    expect(sampleRiver([line[0], line[0]], 1).x).toBe(0);
    expect(() => sampleRiver([], 0)).toThrow();
    expect(polylineLength([])).toBe(0);
  });
  it("envuelve glifos, conserva su carril y es determinista", () => {
    const p = glyphPosition(4, 1250);
    expect(p).toEqual(glyphPosition(4, 1250));
    expect(p).not.toEqual(glyphPosition(4, 2250));
    expect(Math.abs(p.lane)).toBeLessThan(.5);
    expect(glyphPosition(4, 1250 + polylineLength(river) / .045 * 1000).x).toBeCloseTo(p.x);
    expect(glyphPosition(4, 500, 0)).toEqual(glyphPosition(4, 0, 0));
  });
  it("deriva flujo y luces del mismo cauce", () => {
    expect(nearestRiver({ x: .15, y: 0 }, line).distance).toBe(0);
    expect(emittedLights(0)).toHaveLength(7);
    expect(emittedLights(0)).toEqual(emittedLights(0));
    expect(emittedLights(1000)[0].position).not.toEqual(emittedLights(0)[0].position);
    expect(emittedLights(1000, 0).every((light) => light.intensity === 0)).toBe(true);
  });
});
