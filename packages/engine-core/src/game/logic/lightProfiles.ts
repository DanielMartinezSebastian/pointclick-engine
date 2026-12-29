import type { GameVec3, HexColor, SceneLight } from "../types";
import { parseHexColor, type LightColor } from "./lighting";
import { lightningGlow } from "./weather";

/** What a profile does to its light at an instant: factors of intensity and radius, and extras. */
export interface LightProfileSample {
  /** Factor of the intensity (>= 0). */
  intensity: number;
  /** Factor of the radius (> 0). */
  radius: number;
  /** Offset of the position, in the world. */
  offset: GameVec3;
  /** In [-1, 1]: < 0 warms the colour (towards orange), > 0 cools it, 0 leaves it alone. */
  colorShift: number;
}

/** Default `profileParams.strength` of each profile. */
export const DEFAULT_PROFILE_STRENGTH = { bulb: 0.6, flame: 0.25, led: 0, storm: 0.3 } as const;
/** Default jitter of the position in `flame`, in world units. */
export const DEFAULT_FLAME_JITTER = 0.05;

const STEADY: LightProfileSample = { intensity: 1, radius: 1, offset: [0, 0, 0], colorShift: 0 };

const hash01 = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/** Value noise in [-1, 1]: mix(hash(k), hash(k + 1), s), with s the Hermite smoothing. */
function signedNoise(x: number): number {
  const k = Math.floor(x);
  const f = x - k;
  const s = f * f * (3 - 2 * f);
  return 2 * (hash01(k) * (1 - s) + hash01(k + 1) * s) - 1;
}

/** Default seed of a light: 32-bit FNV-1a hash of its `id`, in [0, 65536). */
export function lightSeed(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 65536;
}

/**
 * What the profile of `light` does to it at `timeMs` (the time of a `ClockPort`). Deterministic and stateless. The formula, to reproduce it in
 * another renderer:
 *
 * hash(n)  = fract(sin(n * 12.9898) * 43758.5453)
 * noise(x) = 2 * mix(hash(k), hash(k + 1), f * f * (3 - 2 * f)) - 1,  k = floor(x), f = x - k
 * s = seed (`lightSeed(id)` by default),  t = timeMs * speed (speed 1 by default),
 * S = strength (`DEFAULT_PROFILE_STRENGTH` by default)
 *
 * - `steady` or no profile: intensity 1, radius 1, no offset, no colour.
 * - `flame` (S = 0.25, jitter J = 0.05):
 * n = 0.6 * noise(t / 400 + s) + 0.3 * noise(t / 170 + 2s) + 0.1 * noise(t / 70 + 3s)
 * intensity = max(0, 1 + S * n);  radius = max(0.05, 1 + 0.32 * S * n)   (±25% and ±8% by default)
 * offset = [J * noise(t / 230 + 4s), J * noise(t / 260 + 5s), 0];  colorShift = min(0, n)
 * - `bulb` (S = 0.6, how deep it drops):
 * u = t + 977 * s,  slot = floor(u / 1500),  p = u - 1500 * slot
 * it drops in the slot if hash(slot + s) < 0.12; it starts at 200 + 1000 * hash(slot + s + 0.25)
 * and lasts 80 + 120 * hash(slot + s + 0.5) ms;  w = sin(π * (p - start) / length) inside, 0 outside
 * intensity = (1 - S * w) * (1 + 0.02 * noise(t / 30 + s));  colorShift = -0.5 * S * w
 * - `led` (S = 0: no PWM): intensity = 1 + 0.01 * S * sign(sin(2π * t / 16))
 * - `storm` (S = 0.3, how much of the flash is left as a glow): intensity = lightningGlow(t, intervalSec, seed (1 by default), S, afterglowSec)
 */
export function lightProfileAt(light: SceneLight, timeMs: number): LightProfileSample {
  const profile = light.profile ?? "steady";
  if (profile === "steady") return STEADY;
  const params = light.profileParams ?? {};
  const s = params.seed ?? lightSeed(light.id);
  const t = timeMs * (params.speed ?? 1);
  const S = Math.max(0, params.strength ?? DEFAULT_PROFILE_STRENGTH[profile]);

  if (profile === "storm") return { ...STEADY, intensity: lightningGlow(t, params.intervalSec ?? 9, params.seed ?? 1, S, params.afterglowSec) };

  if (profile === "flame") {
    const n = 0.6 * signedNoise(t / 400 + s) + 0.3 * signedNoise(t / 170 + 2 * s) + 0.1 * signedNoise(t / 70 + 3 * s);
    const J = Math.max(0, params.jitter ?? DEFAULT_FLAME_JITTER);
    return {
      intensity: Math.max(0, 1 + S * n),
      radius: Math.max(0.05, 1 + 0.32 * S * n),
      offset: [J * signedNoise(t / 230 + 4 * s), J * signedNoise(t / 260 + 5 * s), 0],
      colorShift: Math.min(0, n),
    };
  }

  if (profile === "bulb") {
    const u = t + 977 * s;
    const slot = Math.floor(u / 1500);
    const p = u - 1500 * slot;
    let w = 0;
    if (hash01(slot + s) < 0.12) {
      const start = 200 + 1000 * hash01(slot + s + 0.25);
      const duration = 80 + 120 * hash01(slot + s + 0.5);
      if (p >= start && p <= start + duration) w = Math.sin((Math.PI * (p - start)) / duration);
    }
    return {
      intensity: Math.max(0, (1 - S * w) * (1 + 0.02 * signedNoise(t / 30 + s))),
      radius: 1,
      offset: [0, 0, 0],
      colorShift: -0.5 * S * w,
    };
  }

  // led
  return {
    intensity: 1 + 0.01 * S * Math.sign(Math.sin((2 * Math.PI * t) / 16)),
    radius: 1,
    offset: [0, 0, 0],
    colorShift: 0,
  };
}

/** The hue a light warms (colorShift < 0) or cools (> 0) towards. */
const WARM: LightColor = [1, 0.6, 0.28];
const COOL: LightColor = [0.82, 0.92, 1];

/** Shifted colour: mix(c, c * WARM, -shift) if shift < 0; mix(c, c * COOL, shift) if > 0. */
export function shiftLightColor(color: LightColor, shift: number): LightColor {
  const k = Math.min(1, Math.abs(shift));
  if (k === 0) return color;
  const tone = shift < 0 ? WARM : COOL;
  return [0, 1, 2].map((i) => color[i]! * (1 - k + k * tone[i]!)) as LightColor;
}

const toHex = (c: LightColor): HexColor =>
  `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

/**
 * The light with its profile applied at `timeMs`: intensity and radius by their factors, position and colour shifted (`shiftLightColor`). Without a
 * profile (or with `steady`) it returns the same light.
 */
export function applyLightProfile(light: SceneLight, timeMs: number): SceneLight {
  if (!light.profile || light.profile === "steady") return light;
  const p = lightProfileAt(light, timeMs);
  const base = parseHexColor(light.color);
  return {
    ...light,
    intensity: light.intensity * p.intensity,
    radius: light.radius * p.radius,
    position: [light.position[0] + p.offset[0], light.position[1] + p.offset[1], light.position[2] + p.offset[2]],
    color: base && p.colorShift !== 0 ? toHex(shiftLightColor(base, p.colorShift)) : light.color,
  };
}
