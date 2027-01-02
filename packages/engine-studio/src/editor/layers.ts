// What the game already has in a room: its planes, its sprites, its overlays and its lights, as a list of layers. Each change goes to its path in the content (`content.ts`). Pure.
import type { GameScene } from "@pointclick-engine/engine-core";
import { applied, HIDDEN, pathOf, readAt, type ContentTree, type Edits } from "./content";

export type LayerKind = "planes" | "sprites" | "overlays" | "lights";
type Rect = [number, number, number, number];
export interface LayerView { kind: LayerKind; id: string; /** Where it is in the content. */ path: string; hidden: boolean; /** Whether it differs from what was written. */ changed: boolean; /** What it is drawn with, if it can be opened as a piece. */ images: string[]; fps?: number; rect?: Rect; /** Only seen when something happens in the game. */ conditional: boolean; values: Record<string, unknown> }
export interface LayerField { key: string; label: string; kind: "number" | "check" | "colour"; min?: number; max?: number; step?: number }

const n = (key: string, label: string, min: number, max: number, step: number): LayerField => ({ key, label, kind: "number", min, max, step }), check = (key: string, label: string): LayerField => ({ key, label, kind: "check" });
/** Those of a rectangle and of a place are a step further in: `rect/0`, `position/2`. */
const RECT = [n("rect/0", "Desde la izquierda", -1, 2, 0.002), n("rect/1", "Desde arriba", -1, 2, 0.002), n("rect/2", "Ancho", 0.002, 3, 0.002), n("rect/3", "Alto", 0.002, 3, 0.002)];
export const LAYER_FIELDS: Readonly<Record<LayerKind, readonly LayerField[]>> = {
  planes: [n("depth", "Profundidad (paralaje)", -0.95, 3, 0.01), n("baseZ", "Línea de suelo", -30, 40, 0.1), ...RECT, n("focus", "Desenfoque", -10, 20, 0.5), check("receivesLight", "La iluminan las luces"), check("castShadow", "Da sombra")],
  sprites: [n("baseZ", "Línea de suelo", -30, 40, 0.1), n("depth", "Profundidad (paralaje)", -0.95, 3, 0.01), check("receivesLight", "La iluminan las luces"), check("castShadow", "Da sombra")],
  overlays: RECT,
  lights: [{ key: "color", label: "Color", kind: "colour" }, n("intensity", "Intensidad", 0, 4, 0.01), n("radius", "Alcance", 0.1, 60, 0.1), n("hardness", "Dureza", 0.1, 4, 0.05), n("position/0", "A los lados", -30, 30, 0.1), n("position/1", "Altura", -12, 30, 0.1), n("position/2", "Hacia ti", -30, 40, 0.1)],
};
/** What it is worth without being written. A plane is lit unless it says so; a sprite, only if it says so. */
const UNSAID: Record<string, unknown> = { receivesLight: true, castShadow: false, focus: 0, hardness: 1, depth: 0 };


type Entry = Record<string, unknown> & { id: string };
const imagesOf = (kind: LayerKind, entry: Entry): { images: string[]; fps?: number; rect?: Rect } => {
  if (kind === "lights") return { images: [] };
  if (kind === "sprites") { const { animation, animations } = entry as unknown as NonNullable<GameScene["sprites"]>[number], shown = animations[animation]?.frames.length ? animations[animation]! : Object.values(animations).find(({ frames }) => frames.length); return shown ? { images: shown.frames.map(({ image }) => image), fps: shown.fps ?? 12, rect: shown.frames[0]!.rect } : { images: [] }; }
  const { image, rect, animation } = entry as unknown as NonNullable<GameScene["overlays"]>[number]; return { images: animation?.frames ?? (image ? [image] : []), ...(animation ? { fps: animation.fps } : {}), rect: rect ?? [0, 0, 1, 1] };
};
export const KINDS: readonly LayerKind[] = ["planes", "sprites", "overlays", "lights"];
const listOf = (scene: unknown, kind: LayerKind) => (readAt(scene, kind === "lights" ? "lighting/lights" : kind) ?? []) as readonly Entry[];
export const layerPath = (room: string, kind: LayerKind, id: string) => pathOf("scenes", room, ...(kind === "lights" ? ["lighting"] : []), kind, id);

/** Everything there is in a room, as it is now; also what was taken away. */
export function layersOf(written: ContentTree, edits: Edits, room: string): LayerView[] {
  const now = applied(written, Object.fromEntries(Object.entries(edits).filter(([path]) => !path.endsWith(`/${HIDDEN}`)))), scene = now.scenes[room]; if (!scene) return [];
  return KINDS.flatMap((kind) => listOf(scene, kind).map((entry): LayerView => {
    const path = layerPath(room, kind, entry.id);
    return { kind, id: entry.id, path, hidden: edits[`${path}/${HIDDEN}`] === true, changed: Object.keys(edits).some((one) => one.startsWith(`${path}/`)), conditional: entry.when !== undefined, ...imagesOf(kind, entry), values: Object.fromEntries(LAYER_FIELDS[kind].map(({ key }) => [key, readAt(entry, key) ?? (key.startsWith("rect/") ? [0, 0, 1, 1][Number(key.slice(5))] : kind === "sprites" && key === "receivesLight" ? false : UNSAID[key]) ?? null])) };
  }));
}
/** What has to be written to change a field. That of a rectangle that was not written takes it whole. */
export function layerChange(layer: LayerView, key: string, value: unknown): { path: string; value: unknown } {
  if (!key.startsWith("rect/")) return { path: `${layer.path}/${key}`, value };
  const rect = [0, 1, 2, 3].map((i) => (key === `rect/${i}` ? value : layer.values[`rect/${i}`])); return { path: `${layer.path}/rect`, value: rect };
}
