import type { GameSceneConfig } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { DAVID_WITH_NORMALS } from "../demo-content/characters/david-volume";
import game from "./layout/game.json";

export type CharacterSurface = { normals: boolean; normalStrength: number; rimLight: { strength: number; width: number } };
/** David's surface (normals and rim light), in layout/game.json: the scene editor edits it. */
export const ADVENTURE_SURFACE: CharacterSurface = game.characterSurface;
export function adventureCharacter(surface: CharacterSurface = ADVENTURE_SURFACE): CharacterDefinition {
  const clip = (value: CharacterClip): CharacterClip => ({ ...value, normalFrames: surface.normals ? value.normalFrames : undefined,
    normalStrength: surface.normalStrength, rimLight: { ...surface.rimLight, strength: surface.normals ? surface.rimLight.strength : 0 } });
  return { ...DAVID_WITH_NORMALS, clips: Object.fromEntries(Object.entries(DAVID_WITH_NORMALS.clips).map(([id, value]) => [id, clip(value)])) as CharacterDefinition["clips"],
    speaking: DAVID_WITH_NORMALS.speaking ? clip(DAVID_WITH_NORMALS.speaking) : undefined };
}
/**
 * The default halo of the lights of the adventure (also of those added in the editor without one). The light of the mine, the one the owner reviewed
 * in lighting/mine.json, is already in layout/adv-mine.json.
 */
export function applyAdventureLighting(scene: GameSceneConfig): GameSceneConfig {
  if (!scene.lighting) return scene;
  return { ...scene, lighting: { ...scene.lighting, lights: scene.lighting.lights?.map((light) => ({ ...light,
    halo: light.halo ?? { strength: 0.08, radius: 0.6 } })) } };
}
