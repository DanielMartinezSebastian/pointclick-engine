import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE_CAMERA, sceneProjection } from "../game/logic/sceneProjection";

describe("sceneProjection (21.00a)", () => {
  const p = sceneProjection();
  it("la cámara por defecto es la de siempre", () => {
    expect(DEFAULT_SCENE_CAMERA).toEqual({ position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [1920, 1080] });
    expect(p.unit).toBe(19.28 / 1080);
  });
  it("píxel ↔ mundo es exacto, también con la cámara desplazada", () => {
    for (const offset of [[0, 0], [1.2, -0.3]] as [number, number][]) {
      for (const pixel of [[0, 0], [960, 540], [1700, 900]] as [number, number][]) {
        const back = p.worldToPixel(p.pixelToWorld(pixel, 12, offset), offset);
        expect(back[0]).toBeCloseTo(pixel[0], 9); expect(back[1]).toBeCloseTo(pixel[1], 9);
      }
    }
  });
  it("fila del suelo, altura y profundidad son coherentes", () => {
    const z = p.floorZ(830, -2.3);
    expect(p.floorRow(z, -2.3)).toBeCloseTo(830, 9);
    expect(p.heightAt(830, z)).toBeCloseTo(-2.3, 9);
    expect(p.heightToPixels(p.pixelsToHeight(123))).toBeCloseTo(123, 9);
  });
  it("otra cámara cambia la proyección", () => {
    const wide = sceneProjection({ ...DEFAULT_SCENE_CAMERA, viewHeight: 25 });
    expect(wide.unit).toBeGreaterThan(p.unit);
  });
});
