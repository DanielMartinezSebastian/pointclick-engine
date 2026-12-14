import { describe, expect, it } from "vitest";
import { Texture } from "three";
import type { SceneOverlay } from "@pointclick-engine/engine-core";
import { overlayFrame, overlayOpacity, overlayPlacement } from "../scene/overlayAnimation";
import { createLightingMaterial, createSharedLightingUniforms } from "../lighting/lightingMaterial";
import { createLightUniformData } from "../lighting/backgroundLights";

const clip: SceneOverlay = { id: "drip", image: "/still.png", animation: { frames: ["/a.png", "/b.png", "/c.png", "/d.png"], fps: 8 } };
describe("decorado animado", () => {
  it("recorre cuatro frames en medio segundo y usa fallback con movimiento reducido", () => {
    expect([0, 125, 250, 375, 500].map((t) => overlayFrame(clip, t))).toEqual(["/a.png", "/b.png", "/c.png", "/d.png", "/a.png"]);
    expect(overlayFrame(clip, 250, true)).toBe("/still.png");
    expect(overlayFrame(clip, -500)).toBe("/a.png");
  });
  it("el pulso es continuo, acotado y queda quieto con movimiento reducido", () => {
    const o = { ...clip, pulse: { min: 0.02, max: 0.1, periodMs: 2600 } };
    expect(overlayOpacity(o, 0)).toBeCloseTo(0.02);
    expect(overlayOpacity(o, 1300)).toBeCloseTo(0.1);
    expect(overlayOpacity(o, 2600)).toBeCloseTo(0.02);
    expect(overlayOpacity(o, 700, true)).toBeCloseTo(0.06);
    expect(overlayOpacity(clip, 700)).toBe(1);
  });
  it("convierte region con origen superior a coordenadas del plano sin desplazar el fondo", () => {
    expect(overlayPlacement(undefined, 16, 9)).toEqual({ x: 0, y: 0, width: 16, height: 9 });
    expect(overlayPlacement([0.75, 0, 0.25, 0.5], 16, 8)).toEqual({ x: 6, y: 2, width: 4, height: 4 });
  });
  it("la region del shader usa coordenadas de escena y opacidad neutral por defecto", () => {
    const shared = createSharedLightingUniforms(createLightUniformData());
    const texture = new Texture();
    const full = createLightingMaterial(shared, { lit: texture });
    const crop = createLightingMaterial(shared, { lit: texture, rect: [0.75, 0.1, 0.2, 0.3], transparent: true });
    expect(full.uniforms.uRegion.value.toArray()).toEqual([0, 0, 1, 1]);
    expect(crop.uniforms.uRegion.value.toArray()).toEqual([0.75, 0.1, 0.2, 0.3]);
    expect(full.uniforms.uLayerOpacity.value).toBe(1);
    full.dispose(); crop.dispose(); texture.dispose();
  });
});
