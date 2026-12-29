import type { EntityKind } from "./sceneDoc";

/**
 * Which controls each property has in the inspector. The inspector is made from the value (number, colour, vector, list, object) and these tables:
 * closed lists, ranges and optional properties by type.
 */
export const ENUMS: Record<string, readonly string[]> = {
  profile: ["steady", "bulb", "flame", "led"],
  facing: ["north", "south", "west", "east"],
  layer: ["background", "foreground"],
  from: ["body", "held-tip"],
};
/** `kind` is only changed where it is safe: the kind of light and of particles. */
export const KIND_ENUMS: Partial<Record<EntityKind, readonly string[]>> = {
  light: ["point", "spot", "area"],
  particles: ["dust", "embers", "fireflies"],
};

/** Properties with a known range: a slider besides the number. */
export const RANGES: Record<string, [number, number, number]> = {
  strength: [0, 1, 0.01], softness: [0, 1, 0.01], opacity: [0, 1, 0.01], density: [0, 1, 0.01], night: [0, 1, 0.01],
  saturation: [0, 2, 0.01], exposure: [0, 3, 0.01], intensity: [0, 3, 0.01], radius: [0, 30, 0.1], depth: [-0.99, 1, 0.01],
  angle: [0.05, 3.1, 0.01], speed: [0, 5, 0.01], count: [0, 128, 1], vignette: [0, 1, 0.01], grain: [0, 1, 0.01],
  chromaticAberration: [0, 1, 0.01], smoothing: [0, 2, 0.01], jitter: [0, 1, 0.01], min: [0, 1, 0.01], max: [0, 1, 0.01],
  hardness: [0.1, 8, 0.05], contact: [0, 1, 0.01], length: [0.1, 3, 0.05], maxLights: [1, 3, 1], normalStrength: [0, 2, 0.05],
  width: [0.1, 8, 0.05], pitch: [0, 1.57, 0.01], foreshorten: [0.1, 8, 0.1], flicker: [0, 1, 0.01],
};

/** Those the inspector does not touch: the id joins the JSON with its logic (renaming is another tool). */
export const READONLY_KEYS = new Set(["id", "sceneId"]);

/** Optional properties of each type, with the value they are added with. Only these can be removed: the engine requires the others. */
export const OPTIONAL: Partial<Record<EntityKind, Record<string, unknown>>> = {
  light: {
    profile: "bulb", profileParams: { strength: 0.5, speed: 1 }, halo: { strength: 0.08, radius: 0.6 }, groups: ["background"],
    softness: 0.25, direction: [0, -1, 0], angle: 1.05, size: [2, 2], hardness: 1.5,
    castShadows: false, affects: { scenery: true, characters: true, items: true },
  },
  lighting: { spriteShadows: { strength: 0.75, length: 1, softness: 0.5, contact: 0.6, maxLights: 2 }, dark: "", emissive: "" },
  "player-light": { castShadows: false, affects: { scenery: true, characters: true, items: true }, hardness: 1.5, flicker: 0.1, halo: { strength: 0.16, radius: 0.6, omnidirectional: true }, flare: true },
  particles: { seed: 1, light: { count: 1, intensity: 0.5, radius: 3, halo: false } },
  plane: {
    image: "", rect: [0, 0, 1, 1], dark: "", emissive: "", depthMap: "", group: "exterior", nightImage: "", baseZ: 0, focus: 0,
    castShadow: { softness: 0.01, strength: 0.85 }, receivesLight: false,
  },
  hotspot: { approach: [0, -1.35, 10], rotationY: 0, hasCollision: false, plane: "" },
  npc: { castShadow: false, receivesLight: false, facing: "south", approach: [0, -1.35, 10], hasCollision: false, clickBox: { halfSize: [1, 2, 0.5] } },
  transition: { spawnPosition: [0, -1.35, 10], targetPosition: [0, -1.35, 10], rotationY: 0, triggerSoundUrl: "", plane: "", preTransitionDialogKey: "" },
  item: { castShadow: true, receivesLight: false, plane: "", hasCollision: false, collisionHalfSize: [0.5, 0.5, 0.5], pickupBlockedDialogKey: "" },
  overlay: { rect: [0, 0, 1, 1], pulse: { min: 0.02, max: 0.1, periodMs: 2000 }, layer: "foreground", animation: { frames: [], fps: 8 } },
  wall: { textureUrl: "", texturePosition: [0, 0, 0], openings: [] },
  camera: { effects: { vignette: 0.2 }, follow: { x: 0.8, y: 0.3, smoothing: 0.4 } },
  "depth-scale": { maxHeight: 12 },
  atmosphere: { fog: { color: "#b9c2cc", density: 0.3 }, tint: { color: "#ffffff", strength: 0.2 }, exposure: 1, saturation: 1, night: 0 },
};

/** Labels of the axes of a vector, by property. */
export function vectorLabels(key: string, length: number): string[] {
  if (key === "rect" && length === 4) return ["x", "y", "ancho", "alto"];
  if (length === 2 && (key === "size")) return ["ancho", "alto"];
  return ["x", "y", "z", "w"].slice(0, length);
}

export const isColor = (value: unknown): value is string => typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
export const isNumberTuple = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length >= 2 && value.length <= 4 && value.every((v) => typeof v === "number");
export const isPointList = (value: unknown): value is number[][] =>
  Array.isArray(value) && value.length > 0 && value.every((v) => Array.isArray(v) && v.every((n) => typeof n === "number"));
/** Step of a numeric field: that of its range if it has one; if not, by its value. */
export const stepFor = (key: string, value: number) => RANGES[key]?.[2] ?? (Math.abs(value) >= 50 ? 1 : 0.01);
