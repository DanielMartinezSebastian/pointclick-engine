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
  it("without camera.effects there are no effects or composer", () => {
    const none = resolveScreenEffects(undefined, "high");
    expect(none).toEqual({ vignette: 0, grain: 0, chromaticAberration: 0 });
    expect(hasScreenEffects(none)).toBe(false);
  });
  it("with focus alone (no vignette, grain or aberration) the composer is not needed either", () => {
    expect(hasScreenEffects(resolveScreenEffects({ focus: { mode: "layers", background: 4 } }, "medium"))).toBe(false);
  });
  it("medium and high pass them as they are (limited to [0, 1])", () => {
    expect(resolveScreenEffects(effects, "medium")).toEqual(effects);
    expect(resolveScreenEffects({ vignette: 3, grain: -1 }, "high")).toEqual({ vignette: 1, grain: 0, chromaticAberration: 0 });
  });
  it("low: no grain or aberration; the vignette stays", () => {
    const low = resolveScreenEffects(effects, "low");
    expect(low).toEqual({ vignette: 0.4, grain: 0, chromaticAberration: 0 });
    expect(hasScreenEffects(low)).toBe(true);
    expect(hasScreenEffects(resolveScreenEffects({ grain: 0.5 }, "low"))).toBe(false);
  });
});

describe("blur radii", () => {
  it("full screen: px at 1080p in UV", () => {
    expect(fullscreenBlurUv(108)).toEqual([108 / 1920, 0.1]);
    expect(fullscreenBlurUv(-3)).toEqual([0, 0]);
  });
  it("sprite: the radius relative to what it measures on the screen", () => {
    const [u, v] = spriteBlurUv(10, { width: 1, height: 2 }, { x: -2, y: 2 });
    expect(v).toBeCloseTo(10 / (4 * PX_PER_UNIT));
    expect(u).toBeCloseTo(10 / (2 * PX_PER_UNIT));
  });
  it("low blurs at half resolution and with fewer samples", () => {
    expect(BLUR_QUALITY.low.bias).toBe(1);
    expect(BLUR_QUALITY.low.taps).toBeLessThan(BLUR_QUALITY.medium.taps);
  });
});
