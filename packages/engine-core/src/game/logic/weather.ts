import type { ConditionContext } from "../narrative/conditions";
import { evaluateCondition } from "../narrative/conditions";
import type { SceneWeather, WeatherPrecipitation } from "../types";
import { parseHexColor, type LightColor } from "./lighting";

// Screen weather (ADR-0023). Pure formulas: the shader of the renderer (`WeatherOverlay`) paints haze, precipitation and beams per pixel with these
// same numbers.

/** The weather as numbers, ready for the shader: any of it can be blended with another. */
export interface WeatherState {
  mistColor: LightColor;
  mist: number;
  mistScale: number;
  mistHeight: number;
  rain: number;
  snow: number;
  ash: number;
  precipSpeed: number;
  precipColor: LightColor;
  shaftColor: LightColor;
  shafts: number;
  shaftAngle: number;
  lightning: number;
  lightningColor: LightColor;
  lightningInterval: number;
  lightningSeed: number;
  wind: number;
  gloomColor: LightColor;
  gloom: number;
}

/** Default colour of each kind of precipitation. */
export const PRECIPITATION_COLORS: Record<WeatherPrecipitation["kind"], LightColor> = {
  rain: [0.72, 0.8, 0.92],
  snow: [0.96, 0.98, 1],
  ash: [0.6, 0.56, 0.52],
};

/** Clear skies: it paints nothing. */
export const CLEAR_WEATHER: WeatherState = {
  mistColor: [0.8, 0.84, 0.88],
  mist: 0,
  mistScale: 1,
  mistHeight: 1,
  rain: 0,
  snow: 0,
  ash: 0,
  precipSpeed: 1,
  precipColor: PRECIPITATION_COLORS.rain,
  shaftColor: [1, 0.95, 0.8],
  shafts: 0,
  shaftAngle: 25,
  lightning: 0,
  lightningColor: [0.85, 0.9, 1],
  lightningInterval: 9,
  lightningSeed: 1,
  wind: 0,
  gloomColor: [0.2, 0.22, 0.28],
  gloom: 0,
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const clamp01 = (n: number) => clamp(n, 0, 1);
const finite = (n: number | undefined, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? n : fallback);

/** The weather of the first entry whose `when` holds (without any, `undefined`: clear). */
export function activeWeather(entries: readonly SceneWeather[] | undefined, ctx: ConditionContext): SceneWeather | undefined {
  return (entries ?? []).find((entry) => evaluateCondition(entry.when, ctx));
}

/** An entry as numbers (without one, `CLEAR_WEATHER`). Values are kept within their range. */
export function weatherState(entry: SceneWeather | undefined): WeatherState {
  if (!entry) return CLEAR_WEATHER;
  const rain = entry.precipitation?.kind === "rain";
  const snow = entry.precipitation?.kind === "snow";
  const ash = entry.precipitation?.kind === "ash";
  const intensity = clamp01(finite(entry.precipitation?.intensity, 0));
  const kind = entry.precipitation?.kind;
  return {
    mistColor: (entry.mist && parseHexColor(entry.mist.color)) || CLEAR_WEATHER.mistColor,
    mist: entry.mist ? clamp01(finite(entry.mist.density, 0)) : 0,
    mistScale: Math.max(0.1, finite(entry.mist?.scale, 1)),
    mistHeight: clamp01(finite(entry.mist?.height, 1)),
    rain: rain ? intensity : 0,
    snow: snow ? intensity : 0,
    ash: ash ? intensity : 0,
    precipSpeed: Math.max(0.05, finite(entry.precipitation?.speed, 1)),
    precipColor: (entry.precipitation?.color && parseHexColor(entry.precipitation.color)) || (kind ? PRECIPITATION_COLORS[kind] : CLEAR_WEATHER.precipColor),
    shaftColor: (entry.shafts && parseHexColor(entry.shafts.color)) || CLEAR_WEATHER.shaftColor,
    shafts: entry.shafts ? clamp01(finite(entry.shafts.strength, 0)) : 0,
    shaftAngle: clamp(finite(entry.shafts?.angle, 25), -60, 60),
    lightning: entry.lightning ? clamp01(finite(entry.lightning.strength, 0)) : 0,
    lightningColor: (entry.lightning?.color && parseHexColor(entry.lightning.color)) || CLEAR_WEATHER.lightningColor,
    lightningInterval: Math.max(0.5, finite(entry.lightning?.intervalSec, 9)),
    lightningSeed: finite(entry.lightning?.seed, 1),
    wind: clamp(finite(entry.wind, 0), -1, 1),
    gloomColor: (entry.gloom && parseHexColor(entry.gloom.color)) || CLEAR_WEATHER.gloomColor,
    gloom: entry.gloom ? clamp01(finite(entry.gloom.strength, 0)) : 0,
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixColor = (a: LightColor, b: LightColor, t: number): LightColor => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * Blends two states (t in [0, 1]). A colour is only mixed while both sides use it; if one does not (amount 0), the other's rules, so that rain on its
 * way in does not go through a halfway colour of rain that was not there. Lightning (rhythm and seed) changes at once.
 */
export function blendWeather(a: WeatherState, b: WeatherState, t: number): WeatherState {
  const k = clamp01(t);
  const colorOf = (ca: LightColor, amountA: number, cb: LightColor, amountB: number): LightColor =>
    amountA <= 0 && amountB > 0 ? cb : amountB <= 0 && amountA > 0 ? ca : mixColor(ca, cb, k);
  const precipA = a.rain + a.snow + a.ash;
  const precipB = b.rain + b.snow + b.ash;
  return {
    mistColor: colorOf(a.mistColor, a.mist, b.mistColor, b.mist),
    mist: mix(a.mist, b.mist, k),
    mistScale: mix(a.mistScale, b.mistScale, k),
    mistHeight: mix(a.mistHeight, b.mistHeight, k),
    rain: mix(a.rain, b.rain, k),
    snow: mix(a.snow, b.snow, k),
    ash: mix(a.ash, b.ash, k),
    precipSpeed: mix(a.precipSpeed, b.precipSpeed, k),
    precipColor: colorOf(a.precipColor, precipA, b.precipColor, precipB),
    shaftColor: colorOf(a.shaftColor, a.shafts, b.shaftColor, b.shafts),
    shafts: mix(a.shafts, b.shafts, k),
    shaftAngle: mix(a.shaftAngle, b.shaftAngle, k),
    lightning: mix(a.lightning, b.lightning, k),
    lightningColor: b.lightning > 0 ? b.lightningColor : a.lightningColor,
    lightningInterval: b.lightning > 0 ? b.lightningInterval : a.lightningInterval,
    lightningSeed: b.lightning > 0 ? b.lightningSeed : a.lightningSeed,
    wind: mix(a.wind, b.wind, k),
    gloomColor: colorOf(a.gloomColor, a.gloom, b.gloomColor, b.gloom),
    gloom: mix(a.gloom, b.gloom, k),
  };
}

/** Whether the state paints anything: if not, the renderer does not mount the overlay. */
export function hasWeather(state: WeatherState): boolean {
  return state.mist > 0.002 || state.rain > 0.002 || state.snow > 0.002 || state.ash > 0.002
    || state.shafts > 0.002 || state.lightning > 0.002 || state.gloom > 0.002;
}

const fract = (value: number) => value - Math.floor(value);
const hash = (slot: number, seed: number, salt: number) => fract(Math.sin(slot * 127.1 + seed * 311.7 + salt * 74.7) * 43758.5453);

/** A flash: it rises in 30 ms and falls exponentially. `dt` in seconds since it began. */
const flashPulse = (dt: number) => (dt < 0 ? 0 : dt < 0.03 ? dt / 0.03 : Math.exp(-(dt - 0.03) * 7));

/** Seconds that the tail of a burst of flashes lasts (the last one can no longer be seen). */
const FLASH_TAIL_S = 0.8;

/**
 * Brightness of the lightning at `timeMs` (live clock), in [0, 1]: every `intervalSec` there is a stretch with a main flash at a random point of it
 * and two weaker ones afterwards. Deterministic: the same time and seed give the same result, and the lights that go with it see what the shader
 * sees.
 */
export function lightningFlash(timeMs: number, intervalSec: number, seed = 1): number {
  const interval = Math.max(0.5, intervalSec);
  const t = Math.max(0, timeMs) / 1000;
  const slot = Math.floor(t / interval);
  // The start is limited so that the tail ends within the stretch: there is no need to look at the previous one.
  const start = slot * interval + hash(slot, seed, 1) * Math.max(0, interval - FLASH_TAIL_S);
  const dt = t - start;
  if (dt < 0 || dt > FLASH_TAIL_S) return 0;
  const echo1 = 0.1 + hash(slot, seed, 2) * 0.1;
  const echo2 = echo1 + 0.12 + hash(slot, seed, 3) * 0.15;
  return clamp01(Math.max(flashPulse(dt), 0.65 * flashPulse(dt - echo1), 0.4 * flashPulse(dt - echo2)));
}

/** Seconds that a shooting star is seen, how far it goes in them (in heights of the picture), and what a picture is wide for each of its heights. */
const FALL_S = 0.7, FALL_FAR = 0.42, WIDE = 16 / 9;
/** A shooting star: where its head is (fractions of the picture, from the top left), which way it goes (on the screen, of length 1) and how much of its life is gone. */
export interface ShootingStar { x: number; y: number; direction: [number, number]; life: number }
/** The one that is falling at `timeMs` (live clock), or `null`. There is one in each stretch of `intervalSec`, at a random point of it. */
export function shootingStarAt(timeMs: number, intervalSec: number, seed = 1): ShootingStar | null {
  const interval = Math.max(2, intervalSec), t = Math.max(0, timeMs) / 1000, slot = Math.floor(t / interval), life = (t - slot * interval - hash(slot, seed, 4) * (interval - FALL_S)) / FALL_S;
  if (life < 0 || life >= 1) return null;
  const left = hash(slot, seed, 5) < 0.5, angle = 0.35 + hash(slot, seed, 6) * 0.35, direction: [number, number] = [(left ? -1 : 1) * Math.cos(angle), Math.sin(angle)], gone = life * FALL_FAR;
  return { x: (left ? 0.45 : 0.1) + hash(slot, seed, 7) * 0.45 + (direction[0] * gone) / WIDE, y: 0.04 + hash(slot, seed, 8) * 0.16 + direction[1] * gone, direction, life };
}

/**
 * What lightning leaves in a room, in [0, 1]: its flash and, after it, a glow that starts at `glow` and falls to about a third every `afterglowSec`.
 * With the same interval and seed, it strikes when `lightningFlash` does.
 */
export function lightningGlow(timeMs: number, intervalSec: number, seed = 1, glow = 0.3, afterglowSec = 0.9): number {
  const interval = Math.max(0.5, intervalSec), t = Math.max(0, timeMs) / 1000, slot = Math.floor(t / interval);
  let left = 0;
  // The glow may last into the next stretch.
  for (const n of [slot - 1, slot]) {
    const dt = t - n * interval - hash(n, seed, 1) * Math.max(0, interval - FLASH_TAIL_S);
    if (n >= 0 && dt >= 0) left = glow * Math.exp(-dt / Math.max(0.01, afterglowSec));
  }
  return clamp01(Math.max(lightningFlash(timeMs, intervalSec, seed), left));
}
