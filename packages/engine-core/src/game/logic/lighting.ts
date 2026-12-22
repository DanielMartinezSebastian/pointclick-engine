import type { GameVec3, HexColor, NpcFacing, SceneAmbientLight, SceneLight, LightTarget } from "../types";
import { evaluateCondition, type ConditionContext } from "../narrative/conditions";

/** Color lineal en [0, 1] por canal. */
export type LightColor = [number, number, number];

/** Resultado de `evaluateLight`: tono de la luz y cuanta luz llega al punto. */
export interface LightSample {
  /** Tono de la luz que llega: media de los colores ponderada por su aporte. */
  color: LightColor;
  /** Luz total en [0, 1]: 0 es el fondo oscuro, 1 el fondo iluminado. */
  intensity: number;
}

/** Apertura por defecto de un `spot` (cono completo, radianes). */
export const DEFAULT_SPOT_ANGLE = Math.PI / 3;
/** Difuminado por defecto del borde de un `spot` (fraccion del semiangulo). */
export const DEFAULT_SPOT_SOFTNESS = 0.25;

/** `#rgb` o `#rrggbb` a color en [0, 1]; `null` si no es un hexadecimal valido. */
export function parseHexColor(hex: HexColor): LightColor | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as LightColor;
}

/** Difuminado por defecto de una luz de area: cae a lo largo de todo `radius`. */
export const DEFAULT_AREA_SOFTNESS = 1;

/** Caida de una luz de area en el desplazamiento (dx, dy, dz) desde su centro (ver `lightContribution`). */
function areaFalloff(light: SceneLight, dx: number, dy: number, dz: number): number {
  const [w, h] = light.size ?? [0, 0];
  const ox = Math.max(Math.abs(dx) - w / 2, 0);
  const oy = Math.max(Math.abs(dy) - h / 2, 0);
  const d = Math.sqrt(ox * ox + oy * oy + dz * dz);
  if (d === 0) return 1;
  const reach = light.radius * Math.min(1, Math.max(0, light.softness ?? DEFAULT_AREA_SOFTNESS));
  return reach > 0 ? smoothstep(reach, 0, d) : 0;
}

/** Si `light` ilumina a `target` (`SceneLight.affects`, ADR-0020): por defecto, a todo. */
export function lightAffects(light: Pick<SceneLight, "affects">, target: LightTarget): boolean {
  return light.affects?.[target] !== false;
}

/** Interpolacion de Hermite como la de GLSL: 0 en `edge0`, 1 en `edge1` (admite `edge0 > edge1`). */
function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Aporte de una luz en `point`, en [0, intensity]. Sin color ni `when` (el llamador filtra).
 *
 *   d       = |point - position|
 *   caida   = smoothstep(radius, 0, d)                       (1 en el centro, 0 desde `radius`)
 *   cono    = 1 si `point` o `spot` sin `direction`, o d = 0; si no:
 *             theta = angulo entre `direction` y (point - position)
 *             half  = angle / 2
 *             cono  = smoothstep(half, half * (1 - softness), theta)
 *                     (con softness = 0, borde duro: 1 si theta <= half, si no 0)
 *   aporte  = intensity * caida^hardness * cono              (hardness por defecto 1)
 *
 * Luz de area (`area`): un rectangulo vertical de `size = [w, h]` centrado en `position`, sin cono.
 *   ox      = max(|dx| - w/2, 0),  oy = max(|dy| - h/2, 0)   (dx, dy, dz = point - position)
 *   d       = sqrt(ox² + oy² + dz²)                          (0 dentro del rectangulo)
 *   alcance = radius * softness                              (softness por defecto 1)
 *   caida   = 1 si d = 0; si no, smoothstep(alcance, 0, d)  (0 si alcance = 0: borde duro)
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
      // softness 0: borde duro (smoothstep no esta definido con los dos bordes iguales).
      cone = inner === half ? (theta <= half ? 1 : 0) : smoothstep(half, inner, theta);
    }
  }
  return light.intensity * falloff * cone;
}

/**
 * Luz que llega a `point` (coordenadas de mundo; para un sprite, sus pies). Funcion de
 * referencia de ADR-0012: un renderer debe reimplementarla igual.
 *
 *   a_i       = lightContribution(light_i, point)              (ver arriba)
 *   total     = ambient.intensity + sum(a_i)
 *   intensity = min(1, total)
 *   color     = (ambient.color * ambient.intensity + sum(color_i * a_i)) / total
 *               (si total = 0, ambient.color)
 *
 * Composicion de referencia: `pixel = mix(dark, lit * color, clamp(intensity + emisivo, 0, 1))`.
 * `lights` ya viene filtrada por su `when` (ver `selectActiveLights`). Un color no valido cuenta
 * como blanco. Un punto del mundo es interior (ADR-0016): no cuentan las luces con `groups` que no
 * incluyen `"background"`.
 */
export function evaluateLight(
  lights: readonly SceneLight[],
  point: GameVec3,
  ambient: SceneAmbientLight,
  /** Cuánta luz de cada fuente llega (0..1): las sombras de los planos (ADR-0017). Sin ella, toda. */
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

/** Duracion de cada paso del ruido del parpadeo, en ms. */
export const FLICKER_STEP_MS = 90;

const hash01 = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Factor de intensidad de una luz que parpadea, en `[1 - amount, 1]`, en el instante `timeMs`.
 * Ruido de valor determinista (mismo `timeMs`, mismo resultado), sin estado:
 *
 *   k = floor(timeMs / FLICKER_STEP_MS),  f = fraccion,  s = f * f * (3 - 2 * f)
 *   ruido  = mix(hash(k), hash(k + 1), s),  hash(n) = fract(sin(n * 12.9898) * 43758.5453)
 *   factor = 1 - amount * ruido
 *
 * El tiempo lo da quien llama (un `ClockPort`), asi que los tests no dependen del reloj real.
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

/** Luces encendidas: las que cumplen su `when` en `ctx` (sin `when`, siempre), en orden. */
export function selectActiveLights(
  lights: readonly SceneLight[] | undefined,
  ctx: ConditionContext,
): SceneLight[] {
  return (lights ?? []).filter((light) => evaluateCondition(light.when, ctx));
}

/**
 * Direccion de mundo hacia la que mira el sprite: norte se aleja de la camara (-z),
 * sur se acerca (+z), este es +x y oeste -x. Para orientar la luz del jugador.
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
