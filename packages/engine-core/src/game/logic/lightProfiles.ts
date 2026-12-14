import type { GameVec3, HexColor, SceneLight } from "../types";
import { parseHexColor, type LightColor } from "./lighting";

/** Lo que un perfil hace a su luz en un instante: factores de intensidad y radio, y extras. */
export interface LightProfileSample {
  /** Factor de la intensidad (>= 0). */
  intensity: number;
  /** Factor del radio (> 0). */
  radius: number;
  /** Desplazamiento de la posicion, en mundo. */
  offset: GameVec3;
  /** En [-1, 1]: < 0 calienta el color (hacia el naranja), > 0 lo enfria, 0 no lo toca. */
  colorShift: number;
}

/** Valores por defecto de `profileParams.strength` por perfil. */
export const DEFAULT_PROFILE_STRENGTH = { bulb: 0.6, flame: 0.25, led: 0 } as const;
/** Temblor de posicion por defecto de `flame`, en unidades de mundo. */
export const DEFAULT_FLAME_JITTER = 0.05;

const STEADY: LightProfileSample = { intensity: 1, radius: 1, offset: [0, 0, 0], colorShift: 0 };

const hash01 = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/** Ruido de valor en [-1, 1]: mix(hash(k), hash(k + 1), s), con s el suavizado de Hermite. */
function signedNoise(x: number): number {
  const k = Math.floor(x);
  const f = x - k;
  const s = f * f * (3 - 2 * f);
  return 2 * (hash01(k) * (1 - s) + hash01(k + 1) * s) - 1;
}

/** Semilla por defecto de una luz: hash FNV-1a de 32 bits de su `id`, en [0, 65536). */
export function lightSeed(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 65536;
}

/**
 * Lo que el perfil de `light` le hace en `timeMs` (el tiempo de un `ClockPort`). Determinista y
 * sin estado: mismo `timeMs`, mismo resultado. Formula, para reproducirla en otro renderer:
 *
 *   hash(n)  = fract(sin(n * 12.9898) * 43758.5453)
 *   ruido(x) = 2 * mix(hash(k), hash(k + 1), f * f * (3 - 2 * f)) - 1,  k = floor(x), f = x - k
 *   s = seed (por defecto `lightSeed(id)`),  t = timeMs * speed (speed por defecto 1),
 *   S = strength (por defecto `DEFAULT_PROFILE_STRENGTH`)
 *
 * - `steady` o sin perfil: intensidad 1, radio 1, sin desplazamiento ni color.
 * - `flame` (S = 0.25, jitter J = 0.05):
 *     n = 0.6 * ruido(t / 400 + s) + 0.3 * ruido(t / 170 + 2s) + 0.1 * ruido(t / 70 + 3s)
 *     intensidad = max(0, 1 + S * n);  radio = max(0.05, 1 + 0.32 * S * n)   (±25 % y ±8 % por defecto)
 *     offset = [J * ruido(t / 230 + 4s), J * ruido(t / 260 + 5s), 0];  colorShift = min(0, n)
 * - `bulb` (S = 0.6, la profundidad de las caidas):
 *     u = t + 977 * s,  hueco = floor(u / 1500),  p = u - 1500 * hueco
 *     hay caida en el hueco si hash(hueco + s) < 0.12; empieza en 200 + 1000 * hash(hueco + s + 0.25)
 *     y dura 80 + 120 * hash(hueco + s + 0.5) ms;  w = sin(π * (p - inicio) / duracion) dentro, 0 fuera
 *     intensidad = (1 - S * w) * (1 + 0.02 * ruido(t / 30 + s));  colorShift = -0.5 * S * w
 * - `led` (S = 0: sin PWM): intensidad = 1 + 0.01 * S * signo(sin(2π * t / 16))
 */
export function lightProfileAt(light: SceneLight, timeMs: number): LightProfileSample {
  const profile = light.profile ?? "steady";
  if (profile === "steady") return STEADY;
  const params = light.profileParams ?? {};
  const s = params.seed ?? lightSeed(light.id);
  const t = timeMs * (params.speed ?? 1);
  const S = Math.max(0, params.strength ?? DEFAULT_PROFILE_STRENGTH[profile]);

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

/** Tono hacia el que se calienta (colorShift < 0) o se enfria (> 0) una luz. */
const WARM: LightColor = [1, 0.6, 0.28];
const COOL: LightColor = [0.82, 0.92, 1];

/** Color desplazado: mix(c, c * WARM, -shift) si shift < 0; mix(c, c * COOL, shift) si > 0. */
export function shiftLightColor(color: LightColor, shift: number): LightColor {
  const k = Math.min(1, Math.abs(shift));
  if (k === 0) return color;
  const tone = shift < 0 ? WARM : COOL;
  return [0, 1, 2].map((i) => color[i]! * (1 - k + k * tone[i]!)) as LightColor;
}

const toHex = (c: LightColor): HexColor =>
  `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

/**
 * La luz con su perfil aplicado en `timeMs`: intensidad y radio por sus factores, posicion
 * desplazada y color desplazado (`shiftLightColor`). Sin perfil (o `steady`) devuelve la misma luz.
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
