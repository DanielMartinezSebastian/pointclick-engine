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

/** Light quality: how many lights of the scene are painted. */
export type LightingQuality = "low" | "medium" | "high";

/**
 * Lights each level paints, flashlight included (its beam and its bounce take 2). Even at `low`, 6 lights of the scene fit with the flashlight on.
 * The shader only goes through the lights of the frame, so the cost grows with those that are really there, not with the limit.
 */
export const QUALITY_LIGHT_COUNT: Record<LightingQuality, number> = { low: 8, medium: 10, high: 12 };

/** Limit of the shader (size of the uniform arrays). */
export const MAX_SHADER_LIGHTS = 12;

/** The lights painted at `quality`: the first ones that are on, in the declared order. */
export function selectLightsForQuality(lights: readonly SceneLight[], quality: LightingQuality): SceneLight[] {
  return lights.slice(0, Math.min(QUALITY_LIGHT_COUNT[quality], MAX_SHADER_LIGHTS));
}

/**
 * Factor that scales the radius of a light at depth `z`: the same as the size of a sprite relative to its size in the foreground. Without
 * `depthScale`, relative to `spriteScaleAtDepth` at `DEPTH_NEAR_Z`; with it, relative to the height at `near` (and extrapolated like the height of
 * the character).
 */
export function radiusDepthFactor(z: number, depthScale?: SceneDepthScale): number {
  if (depthScale) return characterHeightAt(depthScale, z) / depthScale.near.height;
  return spriteScaleAtDepth(z, DEFAULT_CHARACTER_SIZE) / DEFAULT_CHARACTER_SIZE[1];
}

/** View of the plane of the background: camera and horizontal centre of the plane (world coordinates). */
export interface BackgroundView {
  cameraPosition: GameVec3;
  /** "Up" vector of the camera (a unit vector). */
  cameraUp: GameVec3;
  /** x of the centre of the plane of the background (the middle of the floor). */
  planeCenterX: number;
  /** Scale by depth of the scene, if it has one (`radiusDepthFactor`). */
  depthScale?: SceneDepthScale;
}

/** Light projected on the plane of the background, in world units from its centre. */
export interface ProjectedLight {
  x: number;
  y: number;
  /** Radius on the plane, already scaled by depth. */
  radius: number;
  /** Direction of a `spot` on the plane (a unit vector), or `null` if it lights every way. */
  direction: [number, number] | null;
  /** Only `area`: half width and half height of the rectangle on the plane; `null` for the others. */
  halfSize: [number, number] | null;
  light: SceneLight;
}

const dot = (a: GameVec3, b: GameVec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Projects a light of the world on the plane of the background with the orthographic camera: x across from the centre of the plane, and y as the
 * height on the screen relative to the camera. A `spot` projects its direction too; if it points straight at the camera (no component on the plane)
 * it is painted as a point light. An `area` (an upright rectangle) projects its size: the width as it is, and the height shortened by the tilt of the
 * camera.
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

/** Values of the light uniforms of the shader (flat arrays of `MAX_SHADER_LIGHTS`). */
export interface LightUniformData {
  count: number;
  /** vec2 per light: position on the plane. */
  positions: Float32Array;
  /** vec3 per light: linear colour [0, 1]. */
  colors: Float32Array;
  /** vec4 per light: intensity, radius, half angle (rad) and softness. */
  params: Float32Array;
  /**
   * vec3 per light: kind in z (`LIGHT_KIND_*`). For a cone, its direction on the plane; for an area, its half width and half height on the plane; for
   * a point light, 0.
   */
  directions: Float32Array;
  /**
   * float per light: bit mask of the groups of planes it reaches (ADR-0016, `lightGroupMask`). 1 is indoors: the background, the planes without a
   * group and the sprites.
   */
  groups: Float32Array;
  /** float per light: hardness of the falloff (`SceneLight.hardness`, 1 by default). */
  hardness: Float32Array;
  /** vec3 per light: its position in the world (the shadows of the planes, ADR-0017). */
  world: Float32Array;
  /** vec3 per light: the direction of a cone in the world, a unit vector (light in the world, ADR-0022); 0 if it is not a cone. */
  aim: Float32Array;
  /** The ids of the packed lights, in order (those of `count`). */
  ids: string[];
}

/** Kind of light in the shader (component z of `directions`). */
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
 * Writes the projected lights into `data` (without allocating memory). It ignores lights without radius or intensity; an invalid colour counts as
 * white, as in `evaluateLight`.
 */
export function packLightUniforms(
  projected: readonly ProjectedLight[],
  data: LightUniformData,
  /** Groups of planes of the scene (`planeGroups`), for the mask of each light. */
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
    // A light that does not light the scenery (`affects.scenery: false`) reaches no layer of the background and no plane.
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
