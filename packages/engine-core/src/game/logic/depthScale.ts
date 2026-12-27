import type { SceneDepthScale } from "../types";
import { DEFAULT_SCENE_CAMERA } from "./sceneProjection";

/** Altura minima de un personaje, en unidades de mundo. */
export const MIN_CHARACTER_HEIGHT = 0.5;

/**
 * Tope de altura por defecto: 0.62 del alto visible de la camara fija (`DEFAULT_SCENE_CAMERA`).
 * Un personaje en primer plano cabe entero en pantalla.
 */
export const DEFAULT_MAX_CHARACTER_HEIGHT = 0.62 * DEFAULT_SCENE_CAMERA.viewHeight;

/** Tamaño de un personaje con los pies en `z` respecto al que tiene en `near` (1). */
export const depthRatioAt = (depthScale: SceneDepthScale | undefined, z: number): number =>
  depthScale ? characterHeightAt(depthScale, z) / depthScale.near.height : 1;

/**
 * Altura en mundo del sprite de un personaje de tamano por defecto con los pies en `z`: lineal
 * entre `far` y `near` (por tramos, si hay `steps`), extrapolada fuera y limitada a [`MIN_CHARACTER_HEIGHT`, `maxHeight`].
 */
export function characterHeightAt(depthScale: SceneDepthScale, z: number): number {
  let { far, near } = depthScale;
  const max = depthScale.maxHeight ?? DEFAULT_MAX_CHARACTER_HEIGHT;
  for (const step of depthScale.steps ?? []) {
    if (z < step.z) { near = step; break; }
    far = step;
  }
  const t = (z - far.z) / (near.z - far.z);
  const height = far.height + (near.height - far.height) * t;
  return Math.min(Math.max(height, MIN_CHARACTER_HEIGHT), max);
}
