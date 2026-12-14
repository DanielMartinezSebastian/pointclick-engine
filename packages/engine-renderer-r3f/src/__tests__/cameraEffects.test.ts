import { describe, it, expect } from "vitest";
import {
  BLUR_QUALITY,
  fullscreenBlurUv,
  hasScreenEffects,
  PX_PER_UNIT,
  resolveScreenEffects,
  spriteBlurUv,
} from "../lighting/cameraEffects";

describe("resolveScreenEffects", () => {
  const effects = { vignette: 0.4, grain: 0.2, chromaticAberration: 0.5 };
  it("sin camera.effects no hay efectos ni composer", () => {
    const none = resolveScreenEffects(undefined, "high");
    expect(none).toEqual({ vignette: 0, grain: 0, chromaticAberration: 0 });
    expect(hasScreenEffects(none)).toBe(false);
  });
  it("solo con foco (sin viñeta, grano ni aberracion) tampoco hace falta el composer", () => {
    expect(hasScreenEffects(resolveScreenEffects({ focus: { mode: "layers", background: 4 } }, "medium"))).toBe(false);
  });
  it("medium y high los pasan tal cual (limitados a [0, 1])", () => {
    expect(resolveScreenEffects(effects, "medium")).toEqual(effects);
    expect(resolveScreenEffects({ vignette: 3, grain: -1 }, "high")).toEqual({ vignette: 1, grain: 0, chromaticAberration: 0 });
  });
  it("low: sin grano ni aberracion; la viñeta se queda", () => {
    const low = resolveScreenEffects(effects, "low");
    expect(low).toEqual({ vignette: 0.4, grain: 0, chromaticAberration: 0 });
    expect(hasScreenEffects(low)).toBe(true);
    expect(hasScreenEffects(resolveScreenEffects({ grain: 0.5 }, "low"))).toBe(false);
  });
});

describe("radios de desenfoque", () => {
  it("pantalla completa: px a 1080p en UV", () => {
    expect(fullscreenBlurUv(108)).toEqual([108 / 1920, 0.1]);
    expect(fullscreenBlurUv(-3)).toEqual([0, 0]);
  });
  it("sprite: el radio relativo a lo que mide en pantalla", () => {
    const [u, v] = spriteBlurUv(10, { width: 1, height: 2 }, { x: -2, y: 2 });
    expect(v).toBeCloseTo(10 / (4 * PX_PER_UNIT));
    expect(u).toBeCloseTo(10 / (2 * PX_PER_UNIT));
  });
  it("low desenfoca a media resolucion y con menos muestras", () => {
    expect(BLUR_QUALITY.low.bias).toBe(1);
    expect(BLUR_QUALITY.low.taps).toBeLessThan(BLUR_QUALITY.medium.taps);
  });
});
