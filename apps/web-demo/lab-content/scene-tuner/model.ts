import type { GameSceneConfig, GameVec3, SceneDepthScale, SceneLight, SceneLighting } from "@pointclick-engine/engine-core";
import { floorZ, UNIT } from "../../adventure-content/layout";

export type Pixel = [number, number];
export type Draft = { lighting: SceneLighting; depthScale?: SceneDepthScale };
export const COS = Math.cos(-.24), SIN = Math.sin(-.24);
export const round = (n: number) => Math.round(n * 100) / 100;
/** Proyección de la cámara fija de layout.ts; offset en los ejes derecha/arriba de la vista. */
export function worldToPixel([x, y, z]: GameVec3, offset: Pixel = [0, 0]): Pixel {
  return [960 + (x - offset[0]) / UNIT, 540 - ((y - 5.4) * COS + (z - 25) * SIN - offset[1]) / UNIT];
}
export function pixelToWorld([x, y]: Pixel, z: number, offset: Pixel = [0, 0]): GameVec3 {
  return [(x - 960) * UNIT + offset[0], 5.4 + ((540 - y) * UNIT + offset[1] - (z - 25) * SIN) / COS, z];
}
export const floorRow = (z: number) => 540 - ((-2.3 - 5.4) * COS + (z - 25) * SIN) / UNIT;
export const rowToZ = floorZ;
export const heightToPixels = (height: number) => height * COS / UNIT;
export const pixelsToHeight = (pixels: number) => pixels * UNIT / COS;
export function initialDraft(source: GameSceneConfig): Draft {
  return structuredClone({ lighting: source.lighting ?? { ambient: { color: "#ffffff", intensity: 1 }, lights: [] }, depthScale: source.depthScale });
}
/** Conserva geometría y contenido visual; quita guiones y acciones del laboratorio. */
export function buildScene(source: GameSceneConfig, draft: Draft): GameSceneConfig {
  const scene = structuredClone(source);
  return { ...scene, ...structuredClone(draft), onEnter: undefined, transitions: [], hotspots: [], interactions: [], music: undefined,
    npcs: scene.npcs?.map(({ id, name, characterId, position, facing, hasCollision, clickBox }) => ({ id, name, characterId, position, facing, hasCollision, clickBox })),
    initialItems: scene.initialItems?.map((entry) => ({ ...entry, item: { ...entry.item, canPickup: false } })),
  };
}
export function newLight(lights: SceneLight[]): SceneLight {
  let number = 1; while (lights.some((l) => l.id === `light-${number}`)) number++;
  return { id: `light-${number}`, kind: "point", position: pixelToWorld([960, 550], floorZ(830)),
    color: "#ffc376", intensity: 1.2, radius: 12, profile: "steady" };
}
export function roundedLighting(lighting: SceneLighting): SceneLighting {
  return { ambient: { ...lighting.ambient }, ...(lighting.dark ? { dark: lighting.dark } : {}), ...(lighting.emissive ? { emissive: lighting.emissive } : {}),
    lights: (lighting.lights ?? []).map((l) => ({ ...structuredClone(l), position: l.position.map(round) as GameVec3 })) };
}
export const exportJSON = (lighting: SceneLighting) => JSON.stringify({ lighting: roundedLighting(lighting) }, null, 2);
export function exportTypeScript(lighting: SceneLighting): string {
  const value = roundedLighting(lighting);
  const header = JSON.stringify({ ...value, lights: undefined }, null, 2).slice(2, -2);
  const entries = (value.lights ?? []).map((light) => {
    const pixel = worldToPixel(light.position);
    return `    // Fondo: (${Math.round(pixel[0])}, ${Math.round(pixel[1])}) px; z = ${light.position[2]}\n${JSON.stringify(light, null, 2).split("\n").map((line) => `    ${line}`).join("\n")}`;
  });
  return `lighting: {\n${header},\n  lights: [\n${entries.join(",\n")}\n  ],\n},`;
}
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const color = (s: unknown) => typeof s === "string" && /^#([\da-f]{3}|[\da-f]{6})$/i.test(s);
const vector = (v: unknown, length: number): v is number[] => Array.isArray(v) && v.length === length && v.every(finite);
/** Solo interpreta datos JSON; nunca evalúa TypeScript ni expresiones importadas. */
export function parseLighting(text: string): SceneLighting {
  let parsed: unknown; try { parsed = JSON.parse(text); } catch { throw new Error("El texto no es JSON válido"); }
  if (!parsed || typeof parsed !== "object") throw new Error("Falta el bloque lighting");
  const wrapped = parsed as { lighting?: unknown };
  const data = (wrapped.lighting ?? parsed) as SceneLighting;
  if (!data || !color(data.ambient?.color) || !finite(data.ambient?.intensity) || data.ambient.intensity < 0 || data.ambient.intensity > 1) throw new Error("Ambiente inválido");
  if (data.dark !== undefined && typeof data.dark !== "string" || data.emissive !== undefined && typeof data.emissive !== "string") throw new Error("Las capas deben ser rutas de imagen");
  if (data.lights !== undefined && !Array.isArray(data.lights)) throw new Error("lights debe ser una lista");
  const ids = new Set<string>();
  for (const l of data.lights ?? []) {
    if (!l || typeof l.id !== "string" || !l.id.trim() || ids.has(l.id)) throw new Error("Los nombres de luz deben ser únicos y no estar vacíos");
    ids.add(l.id);
    if (!["point", "spot", "area"].includes(l.kind) || !vector(l.position, 3) || !color(l.color) || !finite(l.intensity) || l.intensity < 0 || !finite(l.radius) || l.radius <= 0) throw new Error(`Luz inválida: ${l.id}`);
    if (l.kind === "area" && (!vector(l.size, 2) || l.size.some((n) => n <= 0))) throw new Error(`Tamaño de área inválido: ${l.id}`);
    if (l.direction !== undefined && (!vector(l.direction, 3) || !l.direction.some((n) => n !== 0))) throw new Error(`Dirección inválida: ${l.id}`);
    if (l.angle !== undefined && (!finite(l.angle) || l.angle <= 0 || l.angle > Math.PI)) throw new Error(`Ángulo inválido: ${l.id}`);
    if (l.softness !== undefined && (!finite(l.softness) || l.softness < 0 || l.softness > 1)) throw new Error(`Suavidad inválida: ${l.id}`);
    if (l.profile !== undefined && !["steady", "bulb", "flame", "led"].includes(l.profile)) throw new Error(`Perfil desconocido: ${l.id}`);
    if (l.profileParams !== undefined && (!l.profileParams || typeof l.profileParams !== "object" || Array.isArray(l.profileParams))) throw new Error(`Parámetros de perfil inválidos: ${l.id}`);
    for (const [key, value] of Object.entries(l.profileParams ?? {})) {
      if (!finite(value) || key === "speed" && value <= 0 || ["strength", "jitter"].includes(key) && value < 0) throw new Error(`Parámetro de perfil inválido: ${l.id}`);
    }
  }
  return structuredClone(data);
}
