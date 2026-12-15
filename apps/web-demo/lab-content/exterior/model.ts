import type { GameSceneConfig, SceneAtmosphere, SceneLight } from "@pointclick-engine/engine-core";
import { buildScene as safeScene, initialDraft as sceneDraft, parseLighting } from "../scene-tuner/model";

export type Draft = { atmosphere: SceneAtmosphere[]; lights: SceneLight[] };
export type Preview = { removeWhite: boolean; nightImage: string };
export const LABELS: Record<string, string> = { "adv-room": "Habitación", "adv-town": "Pueblo", "adv-engine": "Sala de máquinas", "exterior-sample": "Vista de prueba · pasillo" };
export const draftKey = (id: string) => `pointclick.exterior.v1.${id}`;
export const groupsOf = (scene: GameSceneConfig) => [...new Set((scene.planes ?? []).flatMap((p) => p.group?.startsWith("exterior") ? [p.group] : []))];
const editable = (light: SceneLight, groups: string[]) => !!light.groups?.length && light.groups.every((g) => groups.includes(g));
export function initialDraft(source: GameSceneConfig): Draft {
  const groups = groupsOf(source);
  return structuredClone({ atmosphere: groups.map((group) => source.atmosphere?.find((a) => a.group === group && !a.when) ?? { group }), lights: (source.lighting?.lights ?? []).filter((l) => editable(l, groups)) });
}
/** Solo sustituye grupos exteriores; conserva las luces interiores y las mixtas sin alterarlas. */
export function buildScene(source: GameSceneConfig, draft: Draft, preview: Preview): GameSceneConfig {
  const scene = safeScene(source, sceneDraft(source)), groups = groupsOf(source);
  scene.atmosphere = [...(scene.atmosphere ?? []).filter((a) => !groups.includes(a.group)), ...structuredClone(draft.atmosphere)];
  scene.lighting = { ...(scene.lighting ?? { ambient: { color: "#ffffff", intensity: 1 } }), lights: [...(scene.lighting?.lights ?? []).filter((l) => !editable(l, groups)), ...structuredClone(draft.lights)] };
  scene.planes = scene.planes?.map((p) => !groups.includes(p.group ?? "") ? p : { ...p,
    ...(preview.removeWhite && p.emissive?.endsWith("/bg-window-lit.png") ? { emissive: undefined } : {}),
    ...(preview.nightImage && p.id.endsWith("-sky") ? { nightImage: preview.nightImage } : {}),
  });
  // Sin grano temporal: permite comparar píxeles de los dos grupos sin ruido ajeno al ajuste.
  scene.camera = { ...scene.camera, effects: { ...scene.camera?.effects, grain: 0 } };
  return scene;
}
export const PRESETS = {
  sunset: { label: "Atardecer", values: { fog: { color: "#e9a27e", density: .12, near: 0, far: 1 }, tint: { color: "#ffbd87", strength: .15 }, exposure: 1, saturation: 1.1, night: 0 } },
  night: { label: "Noche", values: { fog: { color: "#151e35", density: .12, near: .1, far: 1 }, tint: { color: "#becfff", strength: .1 }, exposure: .85, saturation: .85, night: 1 } },
  morning: { label: "Niebla matinal", values: { fog: { color: "#c2d0db", density: .8, near: 0, far: .85 }, tint: { color: "#bcd6e5", strength: .18 }, exposure: 1.1, saturation: .65, night: 0 } },
  storm: { label: "Tormenta", values: { fog: { color: "#394353", density: .65, near: 0, far: 1 }, tint: { color: "#91a7bc", strength: .4 }, exposure: .55, saturation: .35, night: .55 } },
} satisfies Record<string, { label: string; values: Omit<SceneAtmosphere, "group"> }>;
export function withPreset(draft: Draft, group: string, preset: keyof typeof PRESETS): Draft {
  return { ...draft, atmosphere: draft.atmosphere.map((a) => a.group === group ? { group, ...structuredClone(PRESETS[preset].values) } : a) };
}
export function newLight(source: GameSceneConfig, draft: Draft, group: string): SceneLight {
  let n = 1; const ids = [...(source.lighting?.lights ?? []), ...draft.lights].map((l) => l.id);
  while (ids.includes(`outside-${n}`)) n++;
  return { id: `outside-${n}`, groups: [group], kind: "point", position: [0, 7, 0], color: "#ffd79b", intensity: 1.2, radius: 16, profile: "steady" };
}
export const exportJSON = (draft: Draft) => JSON.stringify({ atmosphere: draft.atmosphere, lighting: { lights: draft.lights } }, null, 2);
export function exportTypeScript(draft: Draft, source?: GameSceneConfig) {
  const groups = source ? groupsOf(source) : draft.atmosphere.map((a) => a.group);
  const atmosphere = [...(source?.atmosphere ?? []).filter((a) => !groups.includes(a.group)), ...draft.atmosphere];
  const lighting = { ...(source?.lighting ?? { ambient: { color: "#ffffff", intensity: 1 } }), lights: [...(source?.lighting?.lights ?? []).filter((l) => !editable(l, groups)), ...draft.lights] };
  return `// Bloques para scenes.ts; conserva las luces y atmósferas interiores.\natmosphere: ${JSON.stringify(atmosphere, null, 2)},\nlighting: ${JSON.stringify(lighting, null, 2)},`;
}
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const color = (n: unknown) => typeof n === "string" && /^#([\da-f]{3}|[\da-f]{6})$/i.test(n);
const range = (n: unknown, min: number, max: number) => finite(n) && n >= min && n <= max;
/** JSON de datos exclusivamente: no evalúa el TypeScript exportado ni acepta condiciones. */
export function parseDraft(text: string, groups: string[], source?: GameSceneConfig): Draft {
  let value: { atmosphere?: SceneAtmosphere[]; lighting?: { lights?: SceneLight[] } };
  try { value = JSON.parse(text); } catch { throw new Error("El texto no es JSON válido"); }
  if (!value || !Array.isArray(value.atmosphere) || value.atmosphere.length !== groups.length) throw new Error("Falta la atmósfera de cada grupo exterior");
  const seen = new Set<string>();
  for (const a of value.atmosphere) {
    if (!a || !groups.includes(a.group) || seen.has(a.group) || a.when !== undefined) throw new Error("Grupo inválido, repetido o con condición");
    seen.add(a.group);
    if (a.night !== undefined && !range(a.night, 0, 1) || a.exposure !== undefined && (!finite(a.exposure) || a.exposure <= 0) || a.saturation !== undefined && (!finite(a.saturation) || a.saturation < 0)) throw new Error("Noche, exposición o saturación inválida");
    if (a.fog && (!color(a.fog.color) || !range(a.fog.density, 0, 1) || !range(a.fog.near ?? 0, 0, 100) || !range(a.fog.far ?? 1, 0, 100) || (a.fog.far ?? 1) <= (a.fog.near ?? 0))) throw new Error("Niebla inválida: lejos debe superar cerca");
    if (a.tint && (!color(a.tint.color) || !range(a.tint.strength, 0, 1))) throw new Error("Tinte inválido");
  }
  if (!value.lighting || !Array.isArray(value.lighting.lights)) throw new Error("Falta lighting.lights");
  const lights = parseLighting(JSON.stringify({ ambient: { color: "#ffffff", intensity: 1 }, lights: value.lighting.lights })).lights ?? [];
  for (const l of lights) {
    if (!editable(l, groups) || l.when !== undefined) throw new Error("Solo se importan luces exteriores sin condición");
    if (source?.lighting?.lights?.some((original) => original.id === l.id && !editable(original, groups))) throw new Error(`El nombre de luz está reservado por el interior: ${l.id}`);
  }
  return structuredClone({ atmosphere: value.atmosphere, lights });
}
