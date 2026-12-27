import type { SceneDepthScale } from "../types";
import { DEFAULT_SCENE_CAMERA } from "./sceneProjection";

/** Altura minima de un personaje, en unidades de mundo. */
export const MIN_CHARACTER_HEIGHT = 0.5;

/**
 * Tope de altura por defecto: 0.62 del alto visible de la camara fija (`DEFAULT_SCENE_CAMERA`).
 * Un personaje en primer plano cabe entero en pantalla.
 */
export const DEFAULT_MAX_CHARACTER_HEIGHT = 0.62 * DEFAULT_SCENE_CAMERA.viewHeight;

/** Tamaño de un personaje con los pies en `z` (y `x`, si hay `zones`) respecto al que tiene en `near` (1). */
export const depthRatioAt = (depthScale: SceneDepthScale | undefined, z: number, x?: number): number =>
  depthScale ? characterHeightAt(depthScale, z, x) / depthScale.near.height : 1;

/**
 * Altura en mundo del sprite de un personaje de tamano por defecto con los pies en `z`: lineal
 * entre `far` y `near` (por tramos, si hay `steps`), extrapolada fuera, y limitada a [`MIN_CHARACTER_HEIGHT`, `maxHeight`].
 * Con `x`, manda la primera de `zones` que contiene los pies.
 */
export function characterHeightAt(depthScale: SceneDepthScale, z: number, x?: number): number {
  const max = depthScale.maxHeight ?? DEFAULT_MAX_CHARACTER_HEIGHT;
  const zone = x === undefined ? undefined : depthScale.zones?.find(({ area: [x0, z0, x1, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  if (zone) {
    const depth = zone.near.z - zone.far.z, t = depth > 0 ? (z - zone.far.z) / depth : 0;
    return Math.min(Math.max(zone.far.height + (zone.near.height - zone.far.height) * t, MIN_CHARACTER_HEIGHT), max);
  }
  let { far, near } = depthScale;
  for (const step of depthScale.steps ?? []) {
    if (z < step.z) { near = step; break; }
    far = step;
  }
  const t = (z - far.z) / (near.z - far.z);
  const height = far.height + (near.height - far.height) * t;
  return Math.min(Math.max(height, MIN_CHARACTER_HEIGHT), max);
}
