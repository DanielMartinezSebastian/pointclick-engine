import type { GameSceneConfig, SceneLight } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { DAVID_WITH_NORMALS } from "../demo-content/characters/david-volume";
import mine from "./lighting/mine.json";

export type CharacterSurface = { normals: boolean; normalStrength: number; rimLight: { strength: number; width: number } };
export const ADVENTURE_SURFACE: CharacterSurface = mine.characterSurface;
export function adventureCharacter(surface: CharacterSurface = ADVENTURE_SURFACE): CharacterDefinition {
  const clip = (value: CharacterClip): CharacterClip => ({ ...value, normalFrames: surface.normals ? value.normalFrames : undefined,
    normalStrength: surface.normalStrength, rimLight: { ...surface.rimLight, strength: surface.normals ? surface.rimLight.strength : 0 } });
  return { ...DAVID_WITH_NORMALS, clips: Object.fromEntries(Object.entries(DAVID_WITH_NORMALS.clips).map(([id, value]) => [id, clip(value)])) as CharacterDefinition["clips"],
    speaking: DAVID_WITH_NORMALS.speaking ? clip(DAVID_WITH_NORMALS.speaking) : undefined };
}
/** Visual-only defaults: narrative conditions, geometry and shadow filters stay authored. */
export function applyAdventureLighting(scene: GameSceneConfig): GameSceneConfig {
  if (!scene.lighting) return scene;
  const lighting = scene.id === "adv-mine" ? { ...scene.lighting, ambient: mine.lighting.ambient,
    lights: (mine.lighting.lights as SceneLight[]).map((light) => ({ ...light,
      when: scene.lighting?.lights?.find((original) => original.id === light.id)?.when })) } : scene.lighting;
  return { ...scene, lighting: { ...lighting, lights: lighting.lights?.map((light) => ({ ...light,
    halo: light.halo ?? { strength: 0.08, radius: 0.6 } })) } };
}
