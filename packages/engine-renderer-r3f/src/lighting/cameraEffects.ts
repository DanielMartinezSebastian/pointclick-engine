import type { SceneCameraEffects } from "@pointclick-engine/engine-core";

import { WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import type { LightingQuality } from "./backgroundLights";

/** Resolucion de referencia de los radios de desenfoque (px a 1080p). */
export const REFERENCE_WIDTH = 1920;
export const REFERENCE_HEIGHT = 1080;
/** Pixeles (a 1080p) por unidad de mundo con la camara fija. */
export const PX_PER_UNIT = REFERENCE_HEIGHT / WORLD_VIEW_HEIGHT;

/** Muestras del desenfoque y sesgo de mipmap por nivel: en `low`, a media resolucion. */
export const BLUR_QUALITY: Record<LightingQuality, { taps: number; bias: number }> = {
  low: { taps: 6, bias: 1 },
  medium: { taps: 12, bias: 0 },
  high: { taps: 12, bias: 0 },
};

/** Maximo de muestras del desenfoque en los shaders. */
export const MAX_BLUR_TAPS = 12;

/** Radio de desenfoque en UV de una imagen de pantalla completa (fondo o capa). */
export function fullscreenBlurUv(radiusPx: number): [number, number] {
  const r = Math.max(0, radiusPx);
  return [r / REFERENCE_WIDTH, r / REFERENCE_HEIGHT];
}

/**
 * Radio de desenfoque en UV de un sprite: el radio en px a 1080p dividido por lo que mide el
 * sprite en pantalla (geometria de `width` x `height` unidades escalada por `scale`).
 */
export function spriteBlurUv(
  radiusPx: number,
  geometry: { width: number; height: number },
  scale: { x: number; y: number },
): [number, number] {
  const r = Math.max(0, radiusPx);
  const w = Math.abs(geometry.width * scale.x) * PX_PER_UNIT;
  const h = Math.abs(geometry.height * scale.y) * PX_PER_UNIT;
  return [w > 0 ? r / w : 0, h > 0 ? r / h : 0];
}

/** Efectos de pantalla resueltos para el nivel de calidad (0 = apagado). */
export interface ScreenEffects {
  vignette: number;
  grain: number;
  chromaticAberration: number;
}

const unit = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Viñeta, grano y aberracion de `camera.effects`; en `low`, sin grano ni aberracion. Pura. */
export function resolveScreenEffects(effects: SceneCameraEffects | undefined, quality: LightingQuality): ScreenEffects {
  const low = quality === "low";
  return {
    vignette: unit(effects?.vignette),
    grain: low ? 0 : unit(effects?.grain),
    chromaticAberration: low ? 0 : unit(effects?.chromaticAberration),
  };
}

/** Si hace falta el `EffectComposer`: algun efecto de pantalla encendido. */
export function hasScreenEffects(effects: ScreenEffects): boolean {
  return effects.vignette > 0 || effects.grain > 0 || effects.chromaticAberration > 0;
}

/** Desplazamiento maximo de la aberracion cromatica (UV) con `chromaticAberration = 1`. */
export const MAX_CHROMATIC_OFFSET = 0.004;
