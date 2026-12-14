import { describe, expect, it } from "vitest";
import {
  effectiveLayerDistance, layerFocusBlur, layerPaintOrder, layerPlacement,
  orthographicParallax, type DepthLayer, type DepthLayerState, type LayerViewSettings,
} from "../layers/layerDepth";

const view: LayerViewSettings = {
  projection: "perspective", depth: 1, panX: 0, panY: 0, dolly: 0, zoom: 1,
  yaw: 0, pitch: 0, roll: 0, pointer: false, travel: false, focus: 17, aperture: 1,
  outlines: false, exploded: false, occlusion: true, actorX: 0.5, actorWalk: false, quality: "medium",
};
const layer = (distance: number): DepthLayer => ({
  id: "plane", label: "Plane", image: "/plane.svg", rect: [0.1, 0.2, 0.3, 0.4], distance, color: "#ffffff",
});
const state = (distance: number): DepthLayerState => ({ distance, opacity: 1, blur: 0, visible: true });

describe("image-plane depth", () => {
  it("keeps the authored framing aligned in perspective at rest at every distance", () => {
    const near = layerPlacement(layer(8), state(8), view);
    const far = layerPlacement(layer(30), state(30), view);
    expect(near.x * 20 / 8).toBeCloseTo(far.x * 20 / 30);
    expect(near.y * 20 / 8).toBeCloseTo(far.y * 20 / 30);
    expect(near.width * 20 / 8).toBeCloseTo(far.width * 20 / 30);
  });

  it("moving a calibrated plane closer makes it larger in perspective", () => {
    const original = layerPlacement(layer(20), state(20), view);
    const closer = layerPlacement(layer(20), state(10), view);
    expect(closer.width).toBe(original.width);
    expect(closer.z).toBeGreaterThan(original.z);
    expect(closer.width / 10).toBeGreaterThan(original.width / 20);
  });

  it("flat mode removes geometric distance while keeping the reference image placement", () => {
    const flat = { ...view, depth: 0 };
    expect(layerPlacement(layer(8), state(8), flat)).toEqual(layerPlacement(layer(30), state(30), flat));
    expect(effectiveLayerDistance(8, 0)).toBe(20);
  });

  it("orthographic compensation moves near objects more than distant scenery", () => {
    const cameraX = 1;
    const near = -cameraX + orthographicParallax(cameraX, 8);
    const far = -cameraX + orthographicParallax(cameraX, 30);
    expect(Math.abs(near)).toBeGreaterThan(Math.abs(far));
    expect(orthographicParallax(cameraX, 20)).toBe(0);
  });

  it("focus is sharp at the target, adjustable and bounded even at extreme distances", () => {
    expect(layerFocusBlur(17, 17, 3)).toBe(0);
    expect(layerFocusBlur(8, 17, 1)).toBeGreaterThan(layerFocusBlur(24, 17, 1));
    expect(layerFocusBlur(8, 17, 0)).toBe(0);
    expect(layerFocusBlur(17, 17, 0, 5)).toBe(5);
    expect(layerFocusBlur(0, 1000, 100)).toBe(32);
    expect(effectiveLayerDistance(0, 1.5)).toBeGreaterThan(3);
  });

  it("foreground cutouts cover the actor, with an explicit comparison bypass", () => {
    expect(layerPaintOrder(8, false, true)).toBeGreaterThan(layerPaintOrder(17, true, true));
    expect(layerPaintOrder(30, false, true)).toBeLessThan(layerPaintOrder(17, true, true));
    expect(layerPaintOrder(17, true, false)).toBeGreaterThan(layerPaintOrder(8, false, false));
  });
});
