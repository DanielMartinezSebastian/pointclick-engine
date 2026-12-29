import { describe, expect, it } from "vitest";
import { emittedLights, glyphPosition, nearestRiver, polylineLength, river, sampleRiver } from "./model";

describe("cauce portable", () => {
  const line = [{ x: 0, y: 0, width: .1 }, { x: .3, y: 0, width: .2 }, { x: .3, y: .4, width: .3 }];
  it("measures segments and interpolates point, tangent and width", () => {
    expect(polylineLength(line)).toBeCloseTo(.7);
    expect(sampleRiver(line, .5)).toEqual({ x: .3, y: .2, width: .25, tangent: { x: 0, y: 1 } });
    expect(sampleRiver(line, -1).x).toBe(0);
    expect(sampleRiver(line, 5).y).toBeCloseTo(.4);
  });
  it("tolerates repeated points and rejects an empty channel", () => {
    expect(sampleRiver([line[0], line[0]], 1).x).toBe(0);
    expect(() => sampleRiver([], 0)).toThrow();
    expect(polylineLength([])).toBe(0);
  });
  it("wraps glyphs, keeps their lane and is deterministic", () => {
    const p = glyphPosition(4, 1250);
    expect(p).toEqual(glyphPosition(4, 1250));
    expect(p).not.toEqual(glyphPosition(4, 2250));
    expect(Math.abs(p.lane)).toBeLessThan(.5);
    expect(glyphPosition(4, 1250 + polylineLength(river) / .045 * 1000).x).toBeCloseTo(p.x);
    expect(glyphPosition(4, 500, 0)).toEqual(glyphPosition(4, 0, 0));
  });
  it("derives flow and lights from the same channel", () => {
    expect(nearestRiver({ x: .15, y: 0 }, line).distance).toBe(0);
    expect(emittedLights(0)).toHaveLength(7);
    expect(emittedLights(0)).toEqual(emittedLights(0));
    expect(emittedLights(1000)[0].position).not.toEqual(emittedLights(0)[0].position);
    expect(emittedLights(1000, 0).every((light) => light.intensity === 0)).toBe(true);
  });
});
