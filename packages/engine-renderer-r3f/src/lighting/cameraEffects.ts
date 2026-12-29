import type { SceneCameraEffects } from "@pointclick-engine/engine-core";

import { WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import type { LightingQuality } from "./backgroundLights";

/** Reference resolution of the blur radii (px at 1080p). */
export const REFERENCE_WIDTH = 1920;
export const REFERENCE_HEIGHT = 1080;
/** Pixels (at 1080p) per world unit with the fixed camera. */
export const PX_PER_UNIT = REFERENCE_HEIGHT / WORLD_VIEW_HEIGHT;

/** Blur samples and mipmap bias by level: at `low`, half resolution. */
export const BLUR_QUALITY: Record<LightingQuality, { taps: number; bias: number }> = {
  low: { taps: 6, bias: 1 },
  medium: { taps: 12, bias: 0 },
  high: { taps: 12, bias: 0 },
};

/** Most blur samples in the shaders. */
export const MAX_BLUR_TAPS = 12;

/** Blur radius in UV of a full-screen image (background or layer). */
export function fullscreenBlurUv(radiusPx: number): [number, number] {
  const r = Math.max(0, radiusPx);
  return [r / REFERENCE_WIDTH, r / REFERENCE_HEIGHT];
}

/**
 * Blur radius in UV of a sprite: the radius in px at 1080p divided by what the sprite measures on the screen (geometry of `width` x `height` units
 * scaled by `scale`).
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

/** Screen effects resolved for the quality level (0 = off). */
export interface ScreenEffects {
  vignette: number;
  grain: number;
  chromaticAberration: number;
}

const unit = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Vignette, grain and aberration of `camera.effects`; at `low`, without grain or aberration. Pure. */
export function resolveScreenEffects(effects: SceneCameraEffects | undefined, quality: LightingQuality): ScreenEffects {
  const low = quality === "low";
  return {
    vignette: unit(effects?.vignette),
    grain: low ? 0 : unit(effects?.grain),
    chromaticAberration: low ? 0 : unit(effects?.chromaticAberration),
  };
}

/** Whether the `EffectComposer` is needed: some screen effect is on. */
export function hasScreenEffects(effects: ScreenEffects): boolean {
  return effects.vignette > 0 || effects.grain > 0 || effects.chromaticAberration > 0;
}

/** Greatest offset of the chromatic aberration (UV) with `chromaticAberration = 1`. */
export const MAX_CHROMATIC_OFFSET = 0.004;
