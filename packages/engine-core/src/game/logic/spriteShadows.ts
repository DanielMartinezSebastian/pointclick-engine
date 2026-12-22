import type { GameVec2, GameVec3, SceneAmbientLight, SceneLight, SpriteShadowSettings } from "../types";
import { lightAffects, lightContribution } from "./lighting";

/** Una sombra que proyecta un sprite: hacia dónde va por el suelo, cuánto mide y lo oscura que es. */
export interface SpriteShadowCast {
  lightId: string;
  /** Dirección en el suelo (x, z), normalizada, de la luz hacia fuera. */
  direction: GameVec2;
  /** Longitud en unidades de mundo. */
  length: number;
  /** En [0, 1]. */
  opacity: number;
}

export const SPRITE_SHADOW_DEFAULTS: Required<SpriteShadowSettings> = {
  strength: 0.75, length: 1, softness: 0.5, contact: 0.6, maxLights: 2,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Las sombras de un sprite con los pies en `feet` y `height` de alto (ADR-0020). Pura; la reimplementa un
 * renderer igual que `evaluateLight`.
 *
 *   a        = lightContribution(luz, punto medio del sprite)        (las luces con grupos sin "background" no cuentan)
 *   opacidad = strength * sqrt(a / (ambiente + a))                   (una luz que domina sobre el ambiente oscurece más)
 *   dirección= (pies - luz) en el suelo, normalizada                  (una luz justo encima no proyecta: sin dirección)
 *   longitud = height * distancia / max(alto de la luz - height, height * 0.35), en [0.3, 2.5] * height, * length
 *
 * Solo las luces con sombra que iluminan a `target` (`castShadows`, `affects`), las `maxLights` que más aportan y
 * con opacidad de al menos 0.02.
 */
export function spriteShadowCasts(
  lights: readonly SceneLight[],
  feet: GameVec3,
  height: number,
  ambient: SceneAmbientLight,
  settings: SpriteShadowSettings = {},
  /** A quién: solo cuentan las luces que lo iluminan (`affects`). */
  target: "characters" | "items" = "characters",
): SpriteShadowCast[] {
  const s = { ...SPRITE_SHADOW_DEFAULTS, ...settings };
  const middle: GameVec3 = [feet[0], feet[1] + height / 2, feet[2]];
  const ambientLevel = Math.max(0, ambient.intensity);
  const casts: SpriteShadowCast[] = [];
  for (const light of lights) {
    if (light.groups && !light.groups.includes("background")) continue;
    if (light.castShadows === false || !lightAffects(light, target)) continue;
    const a = lightContribution(light, middle);
    if (a <= 0) continue;
    const dx = feet[0] - light.position[0], dz = feet[2] - light.position[2];
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-3) continue;
    const above = light.position[1] - feet[1];
    const raw = (height * distance) / Math.max(above - height, height * 0.35);
    const length = clamp(raw, 0.3 * height, 2.5 * height) * s.length;
    const opacity = clamp(s.strength * Math.sqrt(a / (ambientLevel + a)), 0, 1);
    if (opacity < 0.02) continue;
    casts.push({ lightId: light.id, direction: [dx / distance, dz / distance], length, opacity });
  }
  return casts.sort((p, q) => q.opacity - p.opacity).slice(0, clamp(Math.round(s.maxLights), 1, 3));
}
