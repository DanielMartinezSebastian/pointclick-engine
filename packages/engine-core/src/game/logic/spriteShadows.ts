import type { GameVec2, GameVec3, SceneAmbientLight, SceneLight, SpriteShadowSettings } from "../types";
import { lightAffects, lightContribution } from "./lighting";

/** A shadow cast by a sprite: which way it goes along the floor, how long it is and how dark. */
export interface SpriteShadowCast {
  lightId: string;
  /** Direction on the floor (x, z), normalised, away from the light. */
  direction: GameVec2;
  /** Length in world units. */
  length: number;
  /** En [0, 1]. */
  opacity: number;
}

export const SPRITE_SHADOW_DEFAULTS: Required<SpriteShadowSettings> = {
  strength: 0.75, length: 1, softness: 0.5, contact: 0.6, contactSize: 1, contactSoftness: 0, maxLights: 2,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The shadows of a sprite with its feet at `feet` and `height` tall (ADR-0020). Pure; a renderer has to do exactly this, as with `evaluateLight`.
 *
 * a         = lightContribution(light, middle of the sprite)        (lights with groups without "background" do not count)
 * opacity   = strength * sqrt(a / (ambient + a))                    (a light that dominates the ambient darkens more)
 * direction = (feet - light) on the floor, normalised               (a light right above casts none: no direction)
 * length    = height * distance / max(light height - height, height * 0.35), in [0.3, 2.5] * height, * length
 *
 * Only the lights with shadows that light `target` (`castShadows`, `affects`), the `maxLights` that give the most, and with an opacity of at least
 * 0.02.
 */
export function spriteShadowCasts(
  lights: readonly SceneLight[],
  feet: GameVec3,
  height: number,
  ambient: SceneAmbientLight,
  settings: SpriteShadowSettings = {},
  /** For whom: only the lights that light them count (`affects`). */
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
