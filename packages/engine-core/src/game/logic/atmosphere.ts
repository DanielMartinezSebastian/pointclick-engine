import type { ConditionContext } from "../narrative/conditions";
import { evaluateCondition } from "../narrative/conditions";
import type { SceneAtmosphere, SceneFog, SceneLight, ScenePlane } from "../types";
import { parseHexColor, type LightColor } from "./lighting";

// Atmosphere by group of planes and lights by group (ADR-0016). Pure formulas: the shader of the planes (`HAS_ATMOSPHERE`) does the same per pixel.

/** The group of the background, of planes without a group and of the sprites (indoors). */
export const BACKGROUND_GROUP = "background";

/** Atmosphere of a group ready for the shader: all numbers, so that two can be blended. */
export interface AtmosphereState {
  fogColor: LightColor;
  fogDensity: number;
  fogNear: number;
  fogFar: number;
  tintColor: LightColor;
  tintStrength: number;
  exposure: number;
  saturation: number;
  night: number;
}

/** No atmosphere: the group looks as it is. */
export const NEUTRAL_ATMOSPHERE: AtmosphereState = {
  fogColor: [1, 1, 1],
  fogDensity: 0,
  fogNear: 0,
  fogFar: 1,
  tintColor: [1, 1, 1],
  tintStrength: 0,
  exposure: 1,
  saturation: 1,
  night: 0,
};

/** Without `nightImage`, night multiplies by this (darker and colder). */
export const NIGHT_FALLBACK: LightColor = [0.22, 0.26, 0.38];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Fog at the distance of a plane: linear between `near` (0) and `far` (`density`). The distance is `-depth`, so the background (depth 0) and whatever
 * is in front have none; a plane at depth -0.5 with the default fog (near 0, far 1) gets half of `density`. With a depth map, the shader uses the
 * depth of each pixel.
 */
export function fogAmount(depth: number, fog?: Pick<SceneFog, "density" | "near" | "far">): number {
  if (!fog || !(fog.density > 0)) return 0;
  const near = fog.near ?? 0;
  const far = Math.max(near + 1e-6, fog.far ?? 1);
  const t = clamp01((Math.max(0, -depth) - near) / (far - near));
  return clamp01(fog.density) * t;
}

/** The atmosphere entry of each group: the first whose `when` holds. */
export function activeAtmospheres(
  entries: readonly SceneAtmosphere[] | undefined,
  ctx: ConditionContext,
): Record<string, SceneAtmosphere> {
  const out: Record<string, SceneAtmosphere> = {};
  for (const entry of entries ?? []) {
    if (out[entry.group] || !evaluateCondition(entry.when, ctx)) continue;
    out[entry.group] = entry;
  }
  return out;
}

/** An entry as numbers (without one, `NEUTRAL_ATMOSPHERE`). */
export function atmosphereState(entry: SceneAtmosphere | undefined): AtmosphereState {
  if (!entry) return NEUTRAL_ATMOSPHERE;
  return {
    fogColor: (entry.fog && parseHexColor(entry.fog.color)) || NEUTRAL_ATMOSPHERE.fogColor,
    fogDensity: entry.fog ? clamp01(entry.fog.density) : 0,
    fogNear: entry.fog?.near ?? 0,
    fogFar: entry.fog?.far ?? 1,
    tintColor: (entry.tint && parseHexColor(entry.tint.color)) || NEUTRAL_ATMOSPHERE.tintColor,
    tintStrength: entry.tint ? clamp01(entry.tint.strength) : 0,
    exposure: entry.exposure ?? 1,
    saturation: entry.saturation ?? 1,
    night: clamp01(entry.night ?? 0),
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixColor = (a: LightColor, b: LightColor, t: number): LightColor => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Blends two states (t in [0, 1]): the renderer uses it when the entry changes. */
export function blendAtmosphere(a: AtmosphereState, b: AtmosphereState, t: number): AtmosphereState {
  const k = clamp01(t);
  return {
    fogColor: mixColor(a.fogColor, b.fogColor, k),
    fogDensity: mix(a.fogDensity, b.fogDensity, k),
    fogNear: mix(a.fogNear, b.fogNear, k),
    fogFar: mix(a.fogFar, b.fogFar, k),
    tintColor: mixColor(a.tintColor, b.tintColor, k),
    tintStrength: mix(a.tintStrength, b.tintStrength, k),
    exposure: mix(a.exposure, b.exposure, k),
    saturation: mix(a.saturation, b.saturation, k),
    night: mix(a.night, b.night, k),
  };
}

/**
 * The colour of a pixel of a plane after the atmosphere, in the order of the shader: tint, exposure and saturation; then night (a mix with `night`,
 * or `NIGHT_FALLBACK` without it), which leaves what is emissive alone; and last, the fog at `depth`. `rgb` arrives already lit.
 */
export function applyAtmosphere(
  rgb: LightColor,
  state: AtmosphereState,
  depth: number,
  options: { night?: LightColor; emissive?: number } = {},
): LightColor {
  const grade = (c: LightColor): LightColor => {
    let out = mixColor(c, [c[0] * state.tintColor[0], c[1] * state.tintColor[1], c[2] * state.tintColor[2]], state.tintStrength);
    out = [out[0] * state.exposure, out[1] * state.exposure, out[2] * state.exposure];
    const luma = 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
    return mixColor([luma, luma, luma], out, state.saturation);
  };
  const day = grade(rgb);
  const night = options.night
    ? grade(options.night)
    : [day[0] * NIGHT_FALLBACK[0], day[1] * NIGHT_FALLBACK[1], day[2] * NIGHT_FALLBACK[2]] as LightColor;
  const lit = mixColor(day, night, state.night * (1 - clamp01(options.emissive ?? 0)));
  const fog = fogAmount(depth, { density: state.fogDensity, near: state.fogNear, far: state.fogFar });
  return mixColor(lit, state.fogColor, fog);
}

/** The groups of a scene, in the order in which their planes appear (bit 0 is indoors). */
export function planeGroups(planes: readonly Pick<ScenePlane, "group">[] | undefined): string[] {
  const out: string[] = [];
  for (const plane of planes ?? []) {
    if (plane.group && plane.group !== BACKGROUND_GROUP && !out.includes(plane.group)) out.push(plane.group);
  }
  return out;
}

/** Bit of `group` for the shader (without a group, or `"background"`, the 1 of indoors). */
export function groupBit(group: string | undefined, groups: readonly string[]): number {
  const index = group && group !== BACKGROUND_GROUP ? groups.indexOf(group) : -1;
  return index < 0 ? 1 : 2 ** (index + 1);
}

/**
 * Bit of a layer that takes no light (`receivesLight: false`, ADR-0020): one that no light mask has (`lightGroupMask` uses from 1 to that of its last
 * group), so that only the ambient is left in the shader.
 */
export function unlitGroupBit(groups: readonly string[]): number {
  return 2 ** (groups.length + 1);
}

/**
 * Whether a light reaches a group. Without `groups`, only indoors (background, planes without a group and sprites). With `groups`, those groups, and
 * indoors if it includes `"background"`.
 */
export function lightReachesGroup(light: Pick<SceneLight, "groups">, group: string | undefined): boolean {
  const target = group && group !== BACKGROUND_GROUP ? group : BACKGROUND_GROUP;
  if (!light.groups) return target === BACKGROUND_GROUP;
  return light.groups.includes(target);
}

/** Bit mask of the groups a light reaches (see `groupBit`). */
export function lightGroupMask(light: Pick<SceneLight, "groups">, groups: readonly string[]): number {
  let mask = lightReachesGroup(light, undefined) ? 1 : 0;
  groups.forEach((group, i) => {
    if (lightReachesGroup(light, group)) mask += 2 ** (i + 1);
  });
  return mask;
}
