import { validateContent, type GameSceneConfig, type PlayerLight, type SceneDepthScale, type SceneLight, type SceneLighting, type ScenePlane } from "@pointclick-engine/engine-core";
import { flashlightPlayerLight } from "./flashlight";
import { ADVENTURE_SURFACE, type CharacterSurface } from "./lighting";

/**
 * `contentLights`: the lights the scene had in the code when the settings were stored. Those the code adds later come in by themselves; those missing
 * from that list were deleted by the author.
 */
export type LightingRig = { lighting: SceneLighting; depthScale?: SceneDepthScale; planes?: ScenePlane[];
  playerLight: PlayerLight; characterSurface: CharacterSurface; contentLights?: string[] };
export function initialRig(source: GameSceneConfig): LightingRig {
  return structuredClone({ lighting: source.lighting ?? { ambient: { color: "#ffffff", intensity: 1 }, lights: [] },
    depthScale: source.depthScale, planes: source.planes, playerLight: flashlightPlayerLight, characterSurface: ADVENTURE_SURFACE,
    contentLights: (source.lighting?.lights ?? []).map((light) => light.id) });
}
const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
/** Only whether a plane casts a shadow, and its opacity, are edited: shape, lights and softness belong to the content. */
function mergeShadow(authored: ScenePlane["castShadow"], edited: ScenePlane["castShadow"]): ScenePlane["castShadow"] {
  if (edited === undefined || edited === false || !authored) return edited ?? authored;
  const strength: { strength?: number } = typeof edited === "object" && edited.strength !== undefined ? { strength: edited.strength } : {};
  return authored === true ? (Object.keys(strength).length ? strength : true) : { ...authored, ...strength };
}
/**
 * Whatever the editor does not touch always comes from the content, so that stored settings do not freeze the scene: the conditions of the story, the
 * planes (except shadow yes/no and its opacity), the walls that receive shadows, and the lights the code has added since they were stored
 * (`contentLights`).
 */
function withContent(rig: LightingRig, source: GameSceneConfig, base: LightingRig): LightingRig {
  const authored = <T extends { id: string; when?: unknown }>(list: T[] | undefined, id: string) => list?.find((entry) => entry.id === id);
  const known = rig.contentLights, own = rig.lighting.lights ?? [];
  const added = known ? (source.lighting?.lights ?? []).filter((l) => !known.includes(l.id) && !own.some((o) => o.id === l.id)) : [];
  const lights = rig.lighting.lights === undefined && !added.length ? undefined : [...own.map((light: SceneLight) => {
    const original = authored(source.lighting?.lights, light.id);
    return original ? { ...light, when: original.when } : light;
  }), ...structuredClone(added)];
  return { ...rig, playerLight: { ...rig.playerLight, when: base.playerLight.when },
    lighting: { ...rig.lighting, lights, shadowWalls: source.lighting?.shadowWalls },
    planes: source.planes?.map((plane) => {
      const castShadow = mergeShadow(plane.castShadow, authored(rig.planes, plane.id)?.castShadow);
      return castShadow === plane.castShadow ? plane : { ...plane, castShadow };
    }),
    contentLights: base.contentLights };
}
/** Strict data import shared by editor, publication and adventure; never evaluates source code. */
export function parseRig(text: string, source: GameSceneConfig): LightingRig {
  let parsed: unknown; try { parsed = JSON.parse(text); } catch { throw new Error("El texto no es JSON válido"); }
  if (!isObject(parsed)) throw new Error("Falta el ajuste de iluminación");
  if (parsed.sceneId && parsed.sceneId !== source.id) throw new Error(`El ajuste pertenece a ${parsed.sceneId}, no a ${source.id}`);
  const base = initialRig(source), lighting = (parsed.lighting ?? parsed) as SceneLighting;
  if (!isObject(lighting) || !isObject(lighting.ambient) || (lighting.lights !== undefined && !Array.isArray(lighting.lights))
    || (lighting.lights ?? []).some((l) => !isObject(l))
    || (lighting.particles !== undefined && (!Array.isArray(lighting.particles) || lighting.particles.some((p) => !isObject(p))))
    || (lighting.shadowWalls !== undefined && !Array.isArray(lighting.shadowWalls))) throw new Error("Bloque lighting inválido");
  // The same order of keys as initialRig, so that exporting and importing is stable; an explicit null does not fall back to the base value.
  const pick = <K extends keyof LightingRig>(key: K) => (key in parsed ? parsed[key] : base[key]);
  const raw = { lighting, depthScale: pick("depthScale"), planes: pick("planes"), playerLight: pick("playerLight"),
    characterSurface: pick("characterSurface"), contentLights: parsed.contentLights } as unknown as LightingRig;
  if (raw.contentLights !== undefined && (!Array.isArray(raw.contentLights) || raw.contentLights.some((id) => typeof id !== "string"))) throw new Error("contentLights debe ser una lista de ids");
  if (raw.planes !== undefined && (!Array.isArray(raw.planes) || raw.planes.some((p) => !isObject(p) || typeof p.id !== "string"))) throw new Error("planes debe ser una lista de planos");
  if (!isObject(raw.playerLight)) throw new Error("Linterna inválida");
  const surface = raw.characterSurface;
  if (!isObject(surface) || typeof surface.normals !== "boolean" || !Number.isFinite(surface.normalStrength) || surface.normalStrength < 0 || surface.normalStrength > 2
    || !isObject(surface.rimLight) || !Number.isFinite(surface.rimLight.strength) || surface.rimLight.strength < 0 || surface.rimLight.strength > 2
    || !Number.isFinite(surface.rimLight.width) || surface.rimLight.width <= 0 || surface.rimLight.width > 8) throw new Error("Superficie de David inválida");
  if (raw.playerLight.flare !== undefined && typeof raw.playerLight.flare !== "boolean") throw new Error("flare debe ser booleano");
  const rig = withContent(raw, source, base);
  const probe: GameSceneConfig = { id: source.id, label: source.label, background: source.background, ground: source.ground,
    walls: [], interactions: [], playerSpawn: source.playerSpawn, lighting: rig.lighting, depthScale: rig.depthScale, planes: rig.planes };
  const errors = validateContent({ scenes: [probe], items: [], playerLight: rig.playerLight })
    .filter((issue) => issue.severity === "error" && (issue.code.startsWith("invalid-") || issue.code.includes("duplicate")));
  if (errors.length) throw new Error(errors.map((issue) => `${issue.where}: ${issue.message}`).join("\n"));
  return structuredClone(rig);
}
export function applyRig(source: GameSceneConfig, rig: LightingRig): GameSceneConfig {
  return { ...source, lighting: structuredClone(rig.lighting), depthScale: structuredClone(rig.depthScale), planes: structuredClone(rig.planes) };
}
export const rigJSON = (sceneId: string, rig: LightingRig) => JSON.stringify({ schema: "pointclick-lighting-rig/v2", sceneId, ...rig }, null, 2);
