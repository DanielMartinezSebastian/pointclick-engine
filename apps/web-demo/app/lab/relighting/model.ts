import type { GameSceneConfig, GameVec3, PlayerLight, SceneLight, SceneParticleEmitter } from "@pointclick-engine/engine-core";
import { cond } from "@pointclick-engine/engine-core";
import type { CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { adventureScenes } from "../../../adventure-content";
import { flashlightHeld, flashlightPlayerLight } from "../../../adventure-content/flashlight";
import { DAVID_WITH_NORMALS } from "../../../demo-content/characters/david-volume";
import minePreset from "../../../adventure-content/lighting/mine.json";

export const SCENES = [
  ["mine", "Mina"], ["room", "Habitación"], ["engine", "Sala de máquinas"],
  ["backlog", "Backlog"], ["heap", "Heap"], ["town", "Plaza"],
] as const;
export type SceneId = (typeof SCENES)[number][0];
export type RigLight = SceneLight & { enabled: boolean };
export const TORCH_FLAG = "relighting.torch";
function sceneLight(entry: RigLight): SceneLight {
  const { enabled, ...light } = entry;
  void enabled;
  return light;
}
export const DEFAULTS = {
  ambient: minePreset.lighting.ambient.intensity, torch: true, torchIntensity: minePreset.playerLight.intensity,
  torchRadius: minePreset.playerLight.radius, torchAngle: Math.round(minePreset.playerLight.angle * 180 / Math.PI),
  torchSoftness: minePreset.playerLight.softness, torchColor: minePreset.playerLight.color,
  fill: minePreset.playerLight.fill.intensity, fillRadius: minePreset.playerLight.fill.radius,
  fillHeight: minePreset.playerLight.fill.offset[1], fillForward: minePreset.playerLight.fill.offset[2],
  halos: minePreset.halos, shadows: minePreset.shadows, normals: minePreset.characterSurface.normals,
  normalStrength: minePreset.characterSurface.normalStrength, rim: minePreset.characterSurface.rimLight.strength,
  particles: "none" as "none" | SceneParticleEmitter["kind"], particleCount: 32, particleColor: "#d8ff8a",
  particleSize: 0.22, particleSpeed: 0.5, particleOpacity: 0.8,
  particleLight: 0.35, particleLightRadius: 5, particleLightCount: 2,
  particleX: 0, particleY: 4, particleZ: 0, particleSpread: 12,
};
export type Settings = typeof DEFAULTS;

export function sourceScene(id: SceneId): GameSceneConfig {
  const scene = adventureScenes.find((scene) => scene.id === `adv-${id}`);
  if (!scene) throw new Error(`Unknown lighting rig scene: ${id}`);
  return scene;
}
export function initialLights(id: SceneId): RigLight[] {
  if (id === "mine") return structuredClone(minePreset.lighting.lights as SceneLight[]).map((light) => ({ ...light, enabled: true }));
  return (sourceScene(id).lighting?.lights ?? []).map((light) => ({ ...structuredClone(light), enabled: true,
    intensity: light.intensity * 0.7, profile: "steady", halo: { strength: 0.12, radius: 0.8 } }));
}

export function rigParticles(id: SceneId, s: Settings): SceneParticleEmitter[] {
  if (s.particles === "none") return [];
  const scene = sourceScene(id), spawn = scene.playerSpawn;
  return [{ id: "rig-particles", kind: s.particles, position: [spawn[0] + s.particleX, scene.ground.y + s.particleY, spawn[2] + s.particleZ],
    spread: [s.particleSpread, 6, s.particleSpread], count: s.particleCount, color: s.particleColor,
    size: s.particleSize, speed: s.particleSpeed, opacity: s.particleOpacity, seed: 7,
    light: { count: s.particleLightCount, intensity: s.particleLight, radius: s.particleLightRadius, halo: s.halos } }];
}
export function rigPlayerLight(s: Settings): PlayerLight {
  return { ...flashlightPlayerLight, when: cond.flag(TORCH_FLAG), profile: "steady", flare: true,
    intensity: s.torch ? s.torchIntensity : 0, radius: s.torchRadius, angle: s.torchAngle * Math.PI / 180,
    softness: s.torchSoftness, color: s.torchColor,
    fill: { color: s.torchColor, intensity: s.torch ? s.fill : 0, radius: s.fillRadius, offset: [0, s.fillHeight, s.fillForward] },
    halo: s.halos ? { strength: 0.16, radius: 0.6, omnidirectional: true } : undefined,
  };
}
export const rigHeldItem = { ...flashlightHeld, when: undefined, litWhen: cond.flag(TORCH_FLAG) };

export function rigCharacter(s: Pick<Settings, "normals" | "normalStrength" | "rim">): CharacterDefinition {
  const convert = (clip: CharacterDefinition["clips"]["idle"]) => ({ ...clip,
    normalFrames: s.normals ? clip.normalFrames : undefined, normalStrength: s.normalStrength,
    rimLight: { strength: s.normals ? s.rim : 0, width: 1.75 },
  });
  return { ...DAVID_WITH_NORMALS, clips: {
    idle: convert(DAVID_WITH_NORMALS.clips.idle), north: convert(DAVID_WITH_NORMALS.clips.north),
    south: convert(DAVID_WITH_NORMALS.clips.south), west: convert(DAVID_WITH_NORMALS.clips.west), east: convert(DAVID_WITH_NORMALS.clips.east),
  }, speaking: DAVID_WITH_NORMALS.speaking ? convert(DAVID_WITH_NORMALS.speaking) : undefined };
}

export function buildScene(id: SceneId, s: Settings, lights: RigLight[]): GameSceneConfig {
  const source = structuredClone(sourceScene(id));
  return { id: `relighting-${id}`, label: source.label, background: source.background,
    ground: source.ground, walls: source.walls, depthScale: source.depthScale, playerSpawn: source.playerSpawn,
    camera: source.camera, atmosphere: source.atmosphere, interactions: [],
    planes: source.planes?.map((plane) => ({ ...plane, castShadow: s.shadows && plane.castShadow
      ? { ...(typeof plane.castShadow === "object" ? plane.castShadow : {}), lights: undefined } : false })),
    overlays: source.overlays,
    lighting: { ...source.lighting!, particles: rigParticles(id, s), ambient: { color: "#ffffff", intensity: s.ambient },
      lights: lights.filter((light) => light.enabled).map((entry) => ({ ...sceneLight(entry),
        when: undefined, halo: s.halos ? entry.halo : undefined })) },
  };
}

export function newLight(id: number, position: GameVec3): RigLight {
  return { id: `rig-light-${id}`, kind: "point", position: [position[0] + 2, position[1] + 2, position[2] + 2],
    enabled: true, color: "#ffc68c", intensity: 0.8, radius: 8, profile: "steady", halo: { strength: 0.15, radius: 1 } };
}

/** Reviewable recipe, not an automatic overwrite of adventure content or puzzle conditions. */
export function exportRig(id: SceneId, s: Settings, lights: RigLight[]) {
  const player = rigPlayerLight(s);
  return { schema: "pointclick-lighting-rig/v1", sceneId: `adv-${id}`,
    lighting: { ...buildScene(id, s, lights).lighting,
      lights: lights.filter((light) => light.enabled).map((entry) => ({ ...sceneLight(entry), halo: s.halos ? entry.halo : undefined })) },
    playerLight: { ...player, when: flashlightPlayerLight.when },
    characterSurface: { normals: s.normals, normalStrength: s.normalStrength, rimLight: { strength: s.rim, width: 1.75 } },
    planes: buildScene(id, s, lights).planes, shadows: s.shadows, halos: s.halos };
}
