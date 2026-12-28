import { type GameVec3, type SceneDepthScale, type SceneLight } from "@pointclick-engine/engine-core";
import {
  characterHeightAt,
  DEFAULT_AREA_SOFTNESS,
  DEFAULT_SPOT_ANGLE,
  DEFAULT_SPOT_SOFTNESS,
  lightAffects,
  lightGroupMask,
  parseHexColor,
} from "@pointclick-engine/engine-core/advanced";

import { DEFAULT_CHARACTER_SIZE } from "../sprite/character";
import { spriteScaleAtDepth } from "../sprite/depthScale";

/** Nivel de calidad de la luz: cuantas luces de la escena se pintan. */
export type LightingQuality = "low" | "medium" | "high";

/**
 * Luces que pinta cada nivel, linterna incluida (su haz y su rebote ocupan 2). Incluso en `low`
 * caben 6 luces de escena con la linterna encendida. El shader solo recorre las luces del frame,
 * así que el coste crece con las que de verdad hay, no con el tope.
 */
export const QUALITY_LIGHT_COUNT: Record<LightingQuality, number> = { low: 8, medium: 10, high: 12 };

/** Tope del shader (tamano de los arrays de uniformes). */
export const MAX_SHADER_LIGHTS = 12;

/** Las luces que se pintan con `quality`: las primeras encendidas, en el orden declarado. */
export function selectLightsForQuality(lights: readonly SceneLight[], quality: LightingQuality): SceneLight[] {
  return lights.slice(0, Math.min(QUALITY_LIGHT_COUNT[quality], MAX_SHADER_LIGHTS));
}

/**
 * Factor por el que se escala el radio de una luz en la profundidad `z`: el mismo que el
 * tamano de un sprite respecto a su tamano en primer plano. Sin `depthScale`, respecto a
 * `spriteScaleAtDepth` en `DEPTH_NEAR_Z`; con ella, respecto a la altura en `near` (y se
 * extrapola igual que la altura del personaje).
 */
export function radiusDepthFactor(z: number, depthScale?: SceneDepthScale): number {
  if (depthScale) return characterHeightAt(depthScale, z) / depthScale.near.height;
  return spriteScaleAtDepth(z, DEFAULT_CHARACTER_SIZE) / DEFAULT_CHARACTER_SIZE[1];
}

/** Vista del plano del fondo: camara y centro horizontal del plano (coordenadas de mundo). */
export interface BackgroundView {
  cameraPosition: GameVec3;
  /** Vector "arriba" de la camara (unitario). */
  cameraUp: GameVec3;
  /** x del centro del plano del fondo (el centro del suelo). */
  planeCenterX: number;
  /** Escala por profundidad de la escena, si tiene (`radiusDepthFactor`). */
  depthScale?: SceneDepthScale;
}

/** Luz proyectada al plano del fondo, en unidades de mundo desde su centro. */
export interface ProjectedLight {
  x: number;
  y: number;
  /** Radio en el plano, ya escalado con la profundidad. */
  radius: number;
  /** Direccion de un `spot` en el plano (unitaria), o `null` si ilumina en todas direcciones. */
  direction: [number, number] | null;
  /** Solo `area`: semi-ancho y semi-alto del rectangulo en el plano; `null` en las demas. */
  halfSize: [number, number] | null;
  light: SceneLight;
}

const dot = (a: GameVec3, b: GameVec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Proyecta una luz de mundo al plano del fondo con la camara ortografica: x en horizontal desde
 * el centro del plano, y como la altura en pantalla respecto a la camara. Un `spot` proyecta
 * tambien su direccion; si apunta de frente a la camara (sin componente en el plano) se pinta
 * como luz puntual. Una `area` (rectangulo vertical) proyecta su tamano: el ancho tal cual y el
 * alto acortado por la inclinacion de la camara.
 */
export function projectLight(light: SceneLight, view: BackgroundView): ProjectedLight {
  const rel: GameVec3 = [
    light.position[0] - view.cameraPosition[0],
    light.position[1] - view.cameraPosition[1],
    light.position[2] - view.cameraPosition[2],
  ];
  let direction: [number, number] | null = null;
  if (light.kind === "spot" && light.direction) {
    const dx = light.direction[0];
    const dy = dot(light.direction, view.cameraUp);
    const len = Math.hypot(dx, dy);
    if (len > 1e-6) direction = [dx / len, dy / len];
  }
  return {
    x: light.position[0] - view.planeCenterX,
    y: dot(rel, view.cameraUp),
    radius: light.radius * radiusDepthFactor(light.position[2], view.depthScale),
    direction,
    halfSize:
      light.kind === "area" && light.size
        ? [light.size[0] / 2, (light.size[1] / 2) * Math.abs(view.cameraUp[1])]
        : null,
    light,
  };
}

/** Valores de los uniformes de luz del shader (arrays planos de `MAX_SHADER_LIGHTS`). */
export interface LightUniformData {
  count: number;
  /** vec2 por luz: posicion en el plano. */
  positions: Float32Array;
  /** vec3 por luz: color lineal [0, 1]. */
  colors: Float32Array;
  /** vec4 por luz: intensidad, radio, semiangulo (rad) y suavidad. */
  params: Float32Array;
  /**
   * vec3 por luz: tipo en z (`LIGHT_KIND_*`). En un cono, su direccion en el plano; en un area, su
   * semi-ancho y semi-alto en el plano; en una puntual, 0.
   */
  directions: Float32Array;
  /**
   * float por luz: mascara de bits de los grupos de planos a los que llega (ADR-0016,
   * `lightGroupMask`). El 1 es el interior: el fondo, los planos sin grupo y los sprites.
   */
  groups: Float32Array;
  /** float por luz: dureza de la caída (`SceneLight.hardness`, por defecto 1). */
  hardness: Float32Array;
  /** vec3 por luz: su posición en el mundo (las sombras de los planos, ADR-0017). */
  world: Float32Array;
  /** vec3 por luz: la dirección de un cono en el mundo, unitaria (luz en el mundo, ADR-0022); 0 si no es cono. */
  aim: Float32Array;
  /** Los ids de las luces empaquetadas, en orden (las de `count`). */
  ids: string[];
}

/** Tipo de luz en el shader (componente z de `directions`). */
export const LIGHT_KIND_POINT = 0;
export const LIGHT_KIND_SPOT = 1;
export const LIGHT_KIND_AREA = 2;

export function createLightUniformData(): LightUniformData {
  return {
    count: 0,
    positions: new Float32Array(MAX_SHADER_LIGHTS * 2),
    colors: new Float32Array(MAX_SHADER_LIGHTS * 3),
    params: new Float32Array(MAX_SHADER_LIGHTS * 4),
    directions: new Float32Array(MAX_SHADER_LIGHTS * 3),
    groups: new Float32Array(MAX_SHADER_LIGHTS).fill(1),
    hardness: new Float32Array(MAX_SHADER_LIGHTS).fill(1),
    world: new Float32Array(MAX_SHADER_LIGHTS * 3),
    aim: new Float32Array(MAX_SHADER_LIGHTS * 3),
    ids: [],
  };
}


/**
 * Escribe las luces proyectadas en `data` (sin reservar memoria). Ignora las luces sin radio o
 * sin intensidad; un color no valido cuenta como blanco, como en `evaluateLight`.
 */
export function packLightUniforms(
  projected: readonly ProjectedLight[],
  data: LightUniformData,
  /** Grupos de planos de la escena (`planeGroups`), para la mascara de cada luz. */
  groups: readonly string[] = [],
): LightUniformData {
  let n = 0;
  for (const p of projected) {
    if (n >= MAX_SHADER_LIGHTS) break;
    const { light } = p;
    if (!(p.radius > 0) || !(light.intensity > 0)) continue;
    const color = parseHexColor(light.color) ?? [1, 1, 1];
    const softness = light.softness ?? (p.halfSize ? DEFAULT_AREA_SOFTNESS : DEFAULT_SPOT_SOFTNESS);
    data.positions.set([p.x, p.y], n * 2);
    data.colors.set(color, n * 3);
    data.params.set(
      [light.intensity, p.radius, (light.angle ?? DEFAULT_SPOT_ANGLE) / 2, Math.min(1, Math.max(0, softness))],
      n * 4,
    );
    data.directions.set(
      p.halfSize
        ? [p.halfSize[0], p.halfSize[1], LIGHT_KIND_AREA]
        : p.direction
          ? [p.direction[0], p.direction[1], LIGHT_KIND_SPOT]
          : [0, 0, LIGHT_KIND_POINT],
      n * 3,
    );
    // Una luz que no ilumina el decorado (`affects.scenery: false`) no llega a ninguna capa del fondo ni a los planos.
    data.groups[n] = lightAffects(light, "scenery") ? lightGroupMask(light, groups) : 0;
    data.hardness[n] = light.hardness ?? 1;
    data.world.set(light.position, n * 3);
    const aim = light.kind === "spot" && light.direction ? light.direction : null;
    const aimLength = aim ? Math.hypot(aim[0], aim[1], aim[2]) : 0;
    data.aim.set(aim && aimLength > 0 ? [aim[0] / aimLength, aim[1] / aimLength, aim[2] / aimLength] : [0, 0, 0], n * 3);
    data.ids[n] = light.id;
    n++;
  }
  data.count = n;
  data.ids.length = n;
  return data;
}
