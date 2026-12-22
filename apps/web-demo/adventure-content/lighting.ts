import type { GameSceneConfig } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { DAVID_WITH_NORMALS } from "../demo-content/characters/david-volume";
import game from "./layout/game.json";

export type CharacterSurface = { normals: boolean; normalStrength: number; rimLight: { strength: number; width: number } };
/** La superficie de David (normales y luz de contorno), en layout/game.json: la edita el editor de escenas. */
export const ADVENTURE_SURFACE: CharacterSurface = game.characterSurface;
export function adventureCharacter(surface: CharacterSurface = ADVENTURE_SURFACE): CharacterDefinition {
  const clip = (value: CharacterClip): CharacterClip => ({ ...value, normalFrames: surface.normals ? value.normalFrames : undefined,
    normalStrength: surface.normalStrength, rimLight: { ...surface.rimLight, strength: surface.normals ? surface.rimLight.strength : 0 } });
  return { ...DAVID_WITH_NORMALS, clips: Object.fromEntries(Object.entries(DAVID_WITH_NORMALS.clips).map(([id, value]) => [id, clip(value)])) as CharacterDefinition["clips"],
    speaking: DAVID_WITH_NORMALS.speaking ? clip(DAVID_WITH_NORMALS.speaking) : undefined };
}
/**
 * El halo por defecto de las luces de la aventura (también las que se añadan en el editor sin uno). La luz de
 * la mina, la revisada por el owner en lighting/mine.json, ya está en layout/adv-mine.json (21.03).
 */
export function applyAdventureLighting(scene: GameSceneConfig): GameSceneConfig {
  if (!scene.lighting) return scene;
  return { ...scene, lighting: { ...scene.lighting, lights: scene.lighting.lights?.map((light) => ({ ...light,
    halo: light.halo ?? { strength: 0.08, radius: 0.6 } })) } };
}
