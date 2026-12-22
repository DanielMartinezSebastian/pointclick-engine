import type { ConditionContext } from "../narrative/conditions";
import { evaluateCondition } from "../narrative/conditions";
import type { SceneAtmosphere, SceneFog, SceneLight, ScenePlane } from "../types";
import { parseHexColor, type LightColor } from "./lighting";

// Atmosfera por grupo de planos y luces por grupo (ADR-0016). Formulas puras: el shader de los
// planos (`HAS_ATMOSPHERE`) hace lo mismo por pixel.

/** El grupo del fondo, de los planos sin grupo y de los sprites (el interior). */
export const BACKGROUND_GROUP = "background";

/** Atmosfera de un grupo lista para el shader: todo numerico, para poder fundir dos. */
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

/** Sin atmosfera: el grupo se ve tal cual. */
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

/** Sin `nightImage`, la noche multiplica por esto (oscurece y enfria). */
export const NIGHT_FALLBACK: LightColor = [0.22, 0.26, 0.38];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Niebla a la distancia de un plano: lineal entre `near` (0) y `far` (`density`). La distancia es
 * `-depth`, asi que el fondo (depth 0) y lo de delante no tienen niebla; un plano a depth -0.5 con
 * la niebla por defecto (near 0, far 1) recibe la mitad de `density`. Con mapa de profundidad, el
 * shader usa la profundidad de cada pixel (`depth` por su gris).
 */
export function fogAmount(depth: number, fog?: Pick<SceneFog, "density" | "near" | "far">): number {
  if (!fog || !(fog.density > 0)) return 0;
  const near = fog.near ?? 0;
  const far = Math.max(near + 1e-6, fog.far ?? 1);
  const t = clamp01((Math.max(0, -depth) - near) / (far - near));
  return clamp01(fog.density) * t;
}

/** La entrada de atmosfera de cada grupo: la primera cuyo `when` se cumple. */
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

/** Una entrada como estado numerico (sin entrada, `NEUTRAL_ATMOSPHERE`). */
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

/** Fundido entre dos estados (t en [0, 1]): el renderer lo usa al cambiar de entrada. */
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
 * El color de un pixel de un plano tras la atmosfera, en el orden del shader: tinte, exposicion y
 * saturacion; luego la noche (mezcla con `night`, o `NIGHT_FALLBACK` sin ella), que no toca lo
 * emisivo; y por ultimo la niebla a la profundidad `depth`. `rgb` llega ya iluminado.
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

/** Los grupos de una escena, en el orden en que aparecen sus planos (el bit 0 es el interior). */
export function planeGroups(planes: readonly Pick<ScenePlane, "group">[] | undefined): string[] {
  const out: string[] = [];
  for (const plane of planes ?? []) {
    if (plane.group && plane.group !== BACKGROUND_GROUP && !out.includes(plane.group)) out.push(plane.group);
  }
  return out;
}

/** Bit del grupo `group` (sin grupo o `"background"`, el 1 del interior) para el shader. */
export function groupBit(group: string | undefined, groups: readonly string[]): number {
  const index = group && group !== BACKGROUND_GROUP ? groups.indexOf(group) : -1;
  return index < 0 ? 1 : 2 ** (index + 1);
}

/**
 * Bit de una capa que no recibe luz (`receivesLight: false`, ADR-0020): uno que no tiene ninguna máscara de luz
 * (`lightGroupMask` usa del 1 al de su último grupo), así en el shader solo queda el ambiente.
 */
export function unlitGroupBit(groups: readonly string[]): number {
  return 2 ** (groups.length + 1);
}

/**
 * Si una luz llega a un grupo. Sin `groups`, solo al interior (fondo, planos sin grupo y
 * sprites): lo de siempre. Con `groups`, a esos grupos, y al interior si incluye `"background"`.
 */
export function lightReachesGroup(light: Pick<SceneLight, "groups">, group: string | undefined): boolean {
  const target = group && group !== BACKGROUND_GROUP ? group : BACKGROUND_GROUP;
  if (!light.groups) return target === BACKGROUND_GROUP;
  return light.groups.includes(target);
}

/** Mascara de bits de los grupos a los que llega una luz (ver `groupBit`). */
export function lightGroupMask(light: Pick<SceneLight, "groups">, groups: readonly string[]): number {
  let mask = lightReachesGroup(light, undefined) ? 1 : 0;
  groups.forEach((group, i) => {
    if (lightReachesGroup(light, group)) mask += 2 ** (i + 1);
  });
  return mask;
}
