import type { GameVec3, HexColor, NpcFacing, SceneAmbientLight, SceneLight, LightTarget } from "../types";
import { evaluateCondition, type ConditionContext } from "../narrative/conditions";

/** Linear colour, in [0, 1] per channel. */
export type LightColor = [number, number, number];

/** Result of `evaluateLight`: hue of the light and how much of it reaches the point. */
export interface LightSample {
  /** Hue of the light that arrives: average of the colours, weighted by what each gives. */
  color: LightColor;
  /** Total light in [0, 1]: 0 is the dark background, 1 the lit one. */
  intensity: number;
}

/** Default angle of a `spot` (the whole cone, radians). */
export const DEFAULT_SPOT_ANGLE = Math.PI / 3;
/** Default softness of the edge of a `spot` (a fraction of half its angle). */
export const DEFAULT_SPOT_SOFTNESS = 0.25;

/** `#rgb` or `#rrggbb` to a colour in [0, 1]; `null` if it is not valid hexadecimal. */
export function parseHexColor(hex: HexColor): LightColor | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as LightColor;
}

/** Default softness of an area light: it falls off along the whole `radius`. */
export const DEFAULT_AREA_SOFTNESS = 1;

/** Falloff of an area light at the offset (dx, dy, dz) from its centre (see `lightContribution`). */
function areaFalloff(light: SceneLight, dx: number, dy: number, dz: number): number {
  const [w, h] = light.size ?? [0, 0];
  const ox = Math.max(Math.abs(dx) - w / 2, 0);
  const oy = Math.max(Math.abs(dy) - h / 2, 0);
  const d = Math.sqrt(ox * ox + oy * oy + dz * dz);
  if (d === 0) return 1;
  const reach = light.radius * Math.min(1, Math.max(0, light.softness ?? DEFAULT_AREA_SOFTNESS));
  return reach > 0 ? smoothstep(reach, 0, d) : 0;
}

/** Whether `light` lights `target` (`SceneLight.affects`, ADR-0020): by default, everything. */
export function lightAffects(light: Pick<SceneLight, "affects">, target: LightTarget): boolean {
  return light.affects?.[target] !== false;
}

/** Hermite interpolation like GLSL's: 0 at `edge0`, 1 at `edge1` (`edge0 > edge1` is allowed). */
function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * What a light gives at `point`, in [0, intensity]. Without colour or `when` (the caller filters).
 *
 * d       = |point - position|
 * falloff = smoothstep(radius, 0, d)                       (1 at the centre, 0 from `radius`)
 * cone    = 1 for `point`, for `spot` without `direction`, or if d = 0; if not:
 * theta = angle between `direction` and (point - position)
 * half  = angle / 2
 * cone  = smoothstep(half, half * (1 - softness), theta)
 * (with softness = 0, a hard edge: 1 if theta <= half, if not 0)
 * result  = intensity * falloff^hardness * cone            (hardness 1 by default)
 *
 * Area light (`area`): an upright rectangle of `size = [w, h]` centred on `position`, without a cone.
 * ox      = max(|dx| - w/2, 0),  oy = max(|dy| - h/2, 0)   (dx, dy, dz = point - position)
 * d       = sqrt(ox² + oy² + dz²)                          (0 inside the rectangle)
 * reach   = radius * softness                              (softness 1 by default)
 * falloff = 1 if d = 0; if not, smoothstep(reach, 0, d)    (0 if reach = 0: a hard edge)
 */
export function lightContribution(light: SceneLight, point: GameVec3): number {
  const dx = point[0] - light.position[0];
  const dy = point[1] - light.position[1];
  const dz = point[2] - light.position[2];
  if (!(light.radius > 0) || light.intensity <= 0) return 0;
  const hardness = light.hardness ?? 1;
  if (light.kind === "area") return light.intensity * Math.pow(areaFalloff(light, dx, dy, dz), hardness);
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const falloff = Math.pow(smoothstep(light.radius, 0, d), hardness);
  if (falloff === 0) return 0;

  let cone = 1;
  const dir = light.direction;
  if (light.kind === "spot" && dir && d > 0) {
    const len = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2]);
    if (len > 0) {
      const cos = (dx * dir[0] + dy * dir[1] + dz * dir[2]) / (d * len);
      const theta = Math.acos(Math.min(1, Math.max(-1, cos)));
      const half = (light.angle ?? DEFAULT_SPOT_ANGLE) / 2;
      const softness = Math.min(1, Math.max(0, light.softness ?? DEFAULT_SPOT_SOFTNESS));
      const inner = half * (1 - softness);
      // softness 0: a hard edge (smoothstep is not defined with both edges the same).
      cone = inner === half ? (theta <= half ? 1 : 0) : smoothstep(half, inner, theta);
    }
  }
  return light.intensity * falloff * cone;
}

/**
 * Light that reaches `point` (world coordinates; for a sprite, its feet). Reference function of ADR-0012: a renderer has to do exactly this.
 *
 * a_i       = lightContribution(light_i, point)              (see above)
 * total     = ambient.intensity + sum(a_i)
 * intensity = min(1, total)
 * color     = (ambient.color * ambient.intensity + sum(color_i * a_i)) / total
 * (if total = 0, ambient.color)
 *
 * Reference composition: `pixel = mix(dark, lit * color, clamp(intensity + emissive, 0, 1))`. `lights` is already filtered by `when` (see
 * `selectActiveLights`). An invalid colour counts as white. A point of the world is indoors (ADR-0016): lights with `groups` that do not include
 * `"background"` do not count.
 */
export function evaluateLight(
  lights: readonly SceneLight[],
  point: GameVec3,
  ambient: SceneAmbientLight,
  /** How much of each light arrives (0..1): the shadows of the planes (ADR-0017). Without it, all of it. */
  transmission?: (light: SceneLight) => number,
): LightSample {
  const ambientColor = parseHexColor(ambient.color) ?? [1, 1, 1];
  const ambientIntensity = Math.max(0, ambient.intensity);
  let total = ambientIntensity;
  const sum: LightColor = [
    ambientColor[0] * ambientIntensity,
    ambientColor[1] * ambientIntensity,
    ambientColor[2] * ambientIntensity,
  ];
  for (const light of lights) {
    if (light.groups && !light.groups.includes("background")) continue;
    const a = lightContribution(light, point) * (transmission ? transmission(light) : 1);
    if (a <= 0) continue;
    const c = parseHexColor(light.color) ?? [1, 1, 1];
    sum[0] += c[0] * a;
    sum[1] += c[1] * a;
    sum[2] += c[2] * a;
    total += a;
  }
  if (total <= 0) return { color: ambientColor, intensity: 0 };
  return {
    color: [sum[0] / total, sum[1] / total, sum[2] / total],
    intensity: Math.min(1, total),
  };
}

/** Length of each step of the flicker noise, in ms. */
export const FLICKER_STEP_MS = 90;

const hash01 = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Intensity factor of a flickering light, in `[1 - amount, 1]`, at `timeMs`. Deterministic, stateless value noise:
 *
 * k = floor(timeMs / FLICKER_STEP_MS),  f = fraction,  s = f * f * (3 - 2 * f)
 * noise  = mix(hash(k), hash(k + 1), s),  hash(n) = fract(sin(n * 12.9898) * 43758.5453)
 * factor = 1 - amount * noise
 *
 * The caller gives the time (a `ClockPort`), so tests do not depend on the real clock.
 */
export function flickerFactor(amount: number | undefined, timeMs: number): number {
  const a = Math.min(1, Math.max(0, amount ?? 0));
  if (a === 0) return 1;
  const t = timeMs / FLICKER_STEP_MS;
  const k = Math.floor(t);
  const f = t - k;
  const s = f * f * (3 - 2 * f);
  const noise = hash01(k) * (1 - s) + hash01(k + 1) * s;
  return 1 - a * noise;
}

/** Lights that are on: those whose `when` holds in `ctx` (without `when`, always), in order. */
export function selectActiveLights(
  lights: readonly SceneLight[] | undefined,
  ctx: ConditionContext,
): SceneLight[] {
  return (lights ?? []).filter((light) => evaluateCondition(light.when, ctx));
}

/**
 * World direction the sprite faces: north goes away from the camera (-z), south comes closer (+z), east is +x and west -x. To aim the player's light.
 */
export function facingToDirection(facing: NpcFacing): GameVec3 {
  switch (facing) {
    case "north":
      return [0, 0, -1];
    case "south":
      return [0, 0, 1];
    case "east":
      return [1, 0, 0];
    case "west":
      return [-1, 0, 0];
  }
}
