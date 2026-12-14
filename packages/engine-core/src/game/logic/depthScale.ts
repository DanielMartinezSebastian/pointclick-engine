import type { SceneDepthScale } from "../types";

/** Altura minima de un personaje, en unidades de mundo. */
export const MIN_CHARACTER_HEIGHT = 0.5;

/**
 * Tope de altura por defecto: 0.62 del alto visible de la camara fija del renderer R3F (19.28).
 * Un personaje en primer plano cabe entero en pantalla.
 */
export const DEFAULT_MAX_CHARACTER_HEIGHT = 0.62 * 19.28;

/**
 * Altura en mundo del sprite de un personaje de tamano por defecto con los pies en `z`: lineal
 * entre `far` y `near`, extrapolada fuera y limitada a [`MIN_CHARACTER_HEIGHT`, `maxHeight`].
 */
export function characterHeightAt(depthScale: SceneDepthScale, z: number): number {
  const { far, near } = depthScale;
  const max = depthScale.maxHeight ?? DEFAULT_MAX_CHARACTER_HEIGHT;
  const t = (z - far.z) / (near.z - far.z);
  const height = far.height + (near.height - far.height) * t;
  return Math.min(Math.max(height, MIN_CHARACTER_HEIGHT), max);
}
