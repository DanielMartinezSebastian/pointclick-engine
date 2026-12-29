import { describe, expect, it } from "vitest";
import {
  applyLightProfile,
  lightProfileAt,
  lightSeed,
  shiftLightColor,
} from "../game/logic/lightProfiles";
import { lightContribution, parseHexColor } from "../game/logic/lighting";
import type { LightProfile, SceneLight } from "../game/types";

const light = (extra: Partial<SceneLight> = {}): SceneLight => ({
  id: "candle",
  kind: "point",
  position: [1, 2, 3],
  color: "#ffcc88",
  intensity: 1,
  radius: 4,
  ...extra,
});

/** Samples every 16 ms for `ms`. */
const sample = (l: SceneLight, ms = 60000, from = 1_700_000_000_000) =>
  Array.from({ length: Math.floor(ms / 16) }, (_, i) => lightProfileAt(l, from + i * 16));

describe("lightProfileAt", () => {
  it("without a profile or with steady: identity, and applyLightProfile returns the same light", () => {
    for (const l of [light(), light({ profile: "steady" })]) {
      expect(lightProfileAt(l, 1234)).toEqual({ intensity: 1, radius: 1, offset: [0, 0, 0], colorShift: 0 });
      expect(applyLightProfile(l, 1234)).toBe(l);
    }
  });

  it("is deterministic: same instant, same result", () => {
    for (const profile of ["bulb", "flame", "led"] as LightProfile[]) {
      const l = light({ profile, profileParams: { strength: 1 } });
      expect(lightProfileAt(l, 98765)).toEqual(lightProfileAt(l, 98765));
    }
  });

  it("flame: intensity ±25%, radius ±8%, jitter within its limit and a warmer colour as it drops", () => {
    const samples = sample(light({ profile: "flame" }));
    const intensities = samples.map((s) => s.intensity);
    expect(Math.min(...intensities)).toBeGreaterThanOrEqual(0.75);
    expect(Math.max(...intensities)).toBeLessThanOrEqual(1.25);
    // It really moves: it covers a good part of the range.
    expect(Math.max(...intensities) - Math.min(...intensities)).toBeGreaterThan(0.2);
    for (const s of samples) {
      expect(s.radius).toBeGreaterThanOrEqual(0.92 - 1e-9);
      expect(s.radius).toBeLessThanOrEqual(1.08 + 1e-9);
      expect(Math.abs(s.offset[0])).toBeLessThanOrEqual(0.05);
      expect(Math.abs(s.offset[1])).toBeLessThanOrEqual(0.05);
      expect(s.offset[2]).toBe(0);
      // colorShift < 0 exactly when the intensity drops below 1.
      expect(s.colorShift <= 0).toBe(true);
      if (s.intensity < 1) expect(s.colorShift).toBeLessThan(0);
      else expect(s.colorShift).toBe(0);
    }
  });

  it("flame: strength and jitter scale the sway", () => {
    const s = sample(light({ profile: "flame", profileParams: { strength: 0.5, jitter: 0.2 } }));
    expect(Math.min(...s.map((x) => x.intensity))).toBeGreaterThanOrEqual(0.5);
    expect(Math.max(...s.map((x) => Math.abs(x.offset[0])))).toBeGreaterThan(0.05);
  });

  it("bulb: almost 1 (hum ±2%) with brief, rare drops", () => {
    const samples = sample(light({ profile: "bulb" }), 120000);
    const intensities = samples.map((s) => s.intensity);
    expect(Math.max(...intensities)).toBeLessThanOrEqual(1.02);
    // Outside the drops, within the hum.
    const steady = intensities.filter((v) => v >= 0.98);
    expect(steady.length / intensities.length).toBeGreaterThan(0.95);
    // There are drops, and each lasts between 80 and 200 ms.
    const dips: number[] = [];
    let run = 0;
    for (const v of intensities) {
      if (v < 0.9) run++;
      else if (run > 0) { dips.push(run * 16); run = 0; }
    }
    expect(dips.length).toBeGreaterThan(0);
    for (const ms of dips) expect(ms).toBeLessThanOrEqual(200);
    expect(Math.min(...intensities)).toBeGreaterThanOrEqual(0.4 * 0.98 - 1e-9);
  });

  it("led: 1 without strength; with strength 1, PWM of ±1%", () => {
    expect(new Set(sample(light({ profile: "led" }), 2000).map((s) => s.intensity))).toEqual(new Set([1]));
    const pwm = sample(light({ profile: "led", profileParams: { strength: 1 } }), 2000).map((s) => s.intensity);
    for (const v of pwm) expect(Math.abs(v - 1)).toBeLessThanOrEqual(0.01 + 1e-12);
  });

  it("different seeds do not move in step (different ids, or an explicit seed)", () => {
    const a = sample(light({ id: "candle-a", profile: "flame" }), 5000).map((s) => s.intensity);
    const b = sample(light({ id: "candle-b", profile: "flame" }), 5000).map((s) => s.intensity);
    const differing = a.filter((v, i) => Math.abs(v - b[i]!) > 0.02).length;
    expect(differing / a.length).toBeGreaterThan(0.5);
    expect(lightSeed("candle-a")).not.toBe(lightSeed("candle-b"));
    const s1 = lightProfileAt(light({ profile: "flame", profileParams: { seed: 1 } }), 5000);
    const s2 = lightProfileAt(light({ profile: "flame", profileParams: { seed: 2 } }), 5000);
    expect(s1).not.toEqual(s2);
  });

  it("speed makes the profile faster", () => {
    const slow = light({ profile: "flame" });
    const fast = light({ profile: "flame", profileParams: { speed: 2 } });
    expect(lightProfileAt(fast, 1000)).toEqual(lightProfileAt(slow, 2000));
  });
});

describe("applyLightProfile and shiftLightColor", () => {
  it("applies factors, offset and colour", () => {
    const l = light({ profile: "flame" });
    const t = 4321;
    const p = lightProfileAt(l, t);
    const out = applyLightProfile(l, t);
    expect(out.intensity).toBeCloseTo(p.intensity);
    expect(out.radius).toBeCloseTo(4 * p.radius);
    expect(out.position[0]).toBeCloseTo(1 + p.offset[0]);
    expect(out.position[1]).toBeCloseTo(2 + p.offset[1]);
    expect(out.id).toBe("candle");
  });

  it("colorShift < 0 warms (relatively less blue), > 0 cools, 0 changes nothing", () => {
    const white: [number, number, number] = [1, 1, 1];
    const warm = shiftLightColor(white, -1);
    expect(warm[0]).toBeCloseTo(1);
    expect(warm[2]).toBeLessThan(warm[1]);
    expect(warm[1]).toBeLessThan(1);
    const cool = shiftLightColor(white, 1);
    expect(cool[2]).toBeGreaterThan(cool[0]);
    expect(shiftLightColor(white, 0)).toBe(white);
    // The colour of a flame as it drops is warmer than the original.
    const l = light({ profile: "flame", color: "#ffffff" });
    const t = Array.from({ length: 400 }, (_, i) => i * 50).find((ms) => lightProfileAt(l, ms).colorShift < -0.3)!;
    const c = parseHexColor(applyLightProfile(l, t).color)!;
    expect(c[2]).toBeLessThan(c[0]);
  });
});

describe("area light", () => {
  const area = light({ kind: "area", position: [0, 0, 0], size: [4, 2], radius: 2, intensity: 0.8 });
  it("inside the rectangle it gives the whole intensity", () => {
    expect(lightContribution(area, [0, 0, 0])).toBeCloseTo(0.8);
    expect(lightContribution(area, [1.9, -0.9, 0])).toBeCloseTo(0.8);
  });
  it("at the edge, all of it; it falls softly outwards and goes out at `radius` from the edge", () => {
    expect(lightContribution(area, [2, 0, 0])).toBeCloseTo(0.8);
    const half = lightContribution(area, [3, 0, 0]);
    expect(half).toBeCloseTo(0.4);
    expect(lightContribution(area, [2.5, 0, 0])).toBeGreaterThan(half);
    expect(lightContribution(area, [4, 0, 0])).toBe(0);
    expect(lightContribution(area, [0, 0, 2.5])).toBe(0);
    // At the corner the distance to the rectangle counts: 1.5 in x and 1.5 in y are 2.12 > radius.
    expect(lightContribution(area, [3.5, 0, 0])).toBeGreaterThan(0);
    expect(lightContribution(area, [3.5, 2.5, 0])).toBe(0);
  });
  it("softness 0: a hard edge", () => {
    const hard = { ...area, softness: 0 };
    expect(lightContribution(hard, [2, 1, 0])).toBeCloseTo(0.8);
    expect(lightContribution(hard, [2.01, 0, 0])).toBe(0);
  });
});
