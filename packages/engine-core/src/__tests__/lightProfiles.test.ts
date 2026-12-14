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

/** Muestras cada 16 ms durante `ms`. */
const sample = (l: SceneLight, ms = 60000, from = 1_700_000_000_000) =>
  Array.from({ length: Math.floor(ms / 16) }, (_, i) => lightProfileAt(l, from + i * 16));

describe("lightProfileAt", () => {
  it("sin perfil o steady: identidad, y applyLightProfile devuelve la misma luz", () => {
    for (const l of [light(), light({ profile: "steady" })]) {
      expect(lightProfileAt(l, 1234)).toEqual({ intensity: 1, radius: 1, offset: [0, 0, 0], colorShift: 0 });
      expect(applyLightProfile(l, 1234)).toBe(l);
    }
  });

  it("es determinista: mismo instante, mismo resultado", () => {
    for (const profile of ["bulb", "flame", "led"] as LightProfile[]) {
      const l = light({ profile, profileParams: { strength: 1 } });
      expect(lightProfileAt(l, 98765)).toEqual(lightProfileAt(l, 98765));
    }
  });

  it("flame: intensidad ±25 %, radio ±8 %, temblor <= jitter y color mas calido al bajar", () => {
    const samples = sample(light({ profile: "flame" }));
    const intensities = samples.map((s) => s.intensity);
    expect(Math.min(...intensities)).toBeGreaterThanOrEqual(0.75);
    expect(Math.max(...intensities)).toBeLessThanOrEqual(1.25);
    // Se mueve de verdad: recorre buena parte del rango.
    expect(Math.max(...intensities) - Math.min(...intensities)).toBeGreaterThan(0.2);
    for (const s of samples) {
      expect(s.radius).toBeGreaterThanOrEqual(0.92 - 1e-9);
      expect(s.radius).toBeLessThanOrEqual(1.08 + 1e-9);
      expect(Math.abs(s.offset[0])).toBeLessThanOrEqual(0.05);
      expect(Math.abs(s.offset[1])).toBeLessThanOrEqual(0.05);
      expect(s.offset[2]).toBe(0);
      // colorShift < 0 justo cuando la intensidad baja de 1.
      expect(s.colorShift <= 0).toBe(true);
      if (s.intensity < 1) expect(s.colorShift).toBeLessThan(0);
      else expect(s.colorShift).toBe(0);
    }
  });

  it("flame: strength y jitter escalan el vaivén", () => {
    const s = sample(light({ profile: "flame", profileParams: { strength: 0.5, jitter: 0.2 } }));
    expect(Math.min(...s.map((x) => x.intensity))).toBeGreaterThanOrEqual(0.5);
    expect(Math.max(...s.map((x) => Math.abs(x.offset[0])))).toBeGreaterThan(0.05);
  });

  it("bulb: casi 1 (zumbido ±2 %) con caidas breves y raras", () => {
    const samples = sample(light({ profile: "bulb" }), 120000);
    const intensities = samples.map((s) => s.intensity);
    expect(Math.max(...intensities)).toBeLessThanOrEqual(1.02);
    // Fuera de las caidas, dentro del zumbido.
    const steady = intensities.filter((v) => v >= 0.98);
    expect(steady.length / intensities.length).toBeGreaterThan(0.95);
    // Hay caidas, y cada una dura entre 80 y 200 ms.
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

  it("led: 1 sin strength; con strength 1, PWM de ±1 %", () => {
    expect(new Set(sample(light({ profile: "led" }), 2000).map((s) => s.intensity))).toEqual(new Set([1]));
    const pwm = sample(light({ profile: "led", profileParams: { strength: 1 } }), 2000).map((s) => s.intensity);
    for (const v of pwm) expect(Math.abs(v - 1)).toBeLessThanOrEqual(0.01 + 1e-12);
  });

  it("semillas distintas no van sincronizadas (ids distintos, o seed explicita)", () => {
    const a = sample(light({ id: "candle-a", profile: "flame" }), 5000).map((s) => s.intensity);
    const b = sample(light({ id: "candle-b", profile: "flame" }), 5000).map((s) => s.intensity);
    const differing = a.filter((v, i) => Math.abs(v - b[i]!) > 0.02).length;
    expect(differing / a.length).toBeGreaterThan(0.5);
    expect(lightSeed("candle-a")).not.toBe(lightSeed("candle-b"));
    const s1 = lightProfileAt(light({ profile: "flame", profileParams: { seed: 1 } }), 5000);
    const s2 = lightProfileAt(light({ profile: "flame", profileParams: { seed: 2 } }), 5000);
    expect(s1).not.toEqual(s2);
  });

  it("speed acelera el perfil", () => {
    const slow = light({ profile: "flame" });
    const fast = light({ profile: "flame", profileParams: { speed: 2 } });
    expect(lightProfileAt(fast, 1000)).toEqual(lightProfileAt(slow, 2000));
  });
});

describe("applyLightProfile y shiftLightColor", () => {
  it("aplica factores, desplazamiento y color", () => {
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

  it("colorShift < 0 calienta (menos azul relativo), > 0 enfria, 0 no cambia", () => {
    const white: [number, number, number] = [1, 1, 1];
    const warm = shiftLightColor(white, -1);
    expect(warm[0]).toBeCloseTo(1);
    expect(warm[2]).toBeLessThan(warm[1]);
    expect(warm[1]).toBeLessThan(1);
    const cool = shiftLightColor(white, 1);
    expect(cool[2]).toBeGreaterThan(cool[0]);
    expect(shiftLightColor(white, 0)).toBe(white);
    // El color de una llama que baja es mas calido que el original.
    const l = light({ profile: "flame", color: "#ffffff" });
    const t = Array.from({ length: 400 }, (_, i) => i * 50).find((ms) => lightProfileAt(l, ms).colorShift < -0.3)!;
    const c = parseHexColor(applyLightProfile(l, t).color)!;
    expect(c[2]).toBeLessThan(c[0]);
  });
});

describe("luz de area", () => {
  const area = light({ kind: "area", position: [0, 0, 0], size: [4, 2], radius: 2, intensity: 0.8 });
  it("dentro del rectangulo da la intensidad entera", () => {
    expect(lightContribution(area, [0, 0, 0])).toBeCloseTo(0.8);
    expect(lightContribution(area, [1.9, -0.9, 0])).toBeCloseTo(0.8);
  });
  it("en el borde, entera; cae suave hacia fuera y se apaga a `radius` del borde", () => {
    expect(lightContribution(area, [2, 0, 0])).toBeCloseTo(0.8);
    const half = lightContribution(area, [3, 0, 0]);
    expect(half).toBeCloseTo(0.4);
    expect(lightContribution(area, [2.5, 0, 0])).toBeGreaterThan(half);
    expect(lightContribution(area, [4, 0, 0])).toBe(0);
    expect(lightContribution(area, [0, 0, 2.5])).toBe(0);
    // Por la esquina cuenta la distancia al rectangulo: 1.5 en x y 1.5 en y son 2.12 > radius.
    expect(lightContribution(area, [3.5, 0, 0])).toBeGreaterThan(0);
    expect(lightContribution(area, [3.5, 2.5, 0])).toBe(0);
  });
  it("softness 0: borde duro", () => {
    const hard = { ...area, softness: 0 };
    expect(lightContribution(hard, [2, 1, 0])).toBeCloseTo(0.8);
    expect(lightContribution(hard, [2.01, 0, 0])).toBe(0);
  });
});
