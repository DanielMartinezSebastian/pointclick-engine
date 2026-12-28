import { type ScenePlane } from "@pointclick-engine/engine-core";
import { sceneProjection } from "@pointclick-engine/engine-core/advanced";
import { floorZ, UNIT } from "../../adventure-content/layout";
import type { Point, Shape } from "./geometry";

export type PlaneMetadata = {
  depth: number; baseRow?: number; image?: string; maskless?: boolean;
  fields?: Pick<ScenePlane, "when" | "focus" | "living">;
};
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
export const rowToWorldZ = floorZ;
const PROJECTION = sceneProjection();
export const worldZToRow = (z: number) => PROJECTION.floorRow(z, -2.3);
/** Desplazamiento relativo en píxeles de la imagen; cámara en unidades de mundo. */
export const planeShift = (depth: number, camera: number, width = 1920) => -depth * camera / UNIT * width / 1920;
/** En planos traseros la máscara es un hueco fijo, aunque su imagen se desplace. */
export const outlineShift = (shape: Shape, camera: number, width = 1920) => shape.plane && shape.plane.depth >= 0 ? planeShift(shape.plane.depth, camera, width) : 0;

export function parsePlaneMetadata(raw: unknown): PlaneMetadata {
  if (!raw || typeof raw !== "object") throw new Error("Los datos del plano deben ser un objeto");
  const p = raw as PlaneMetadata;
  if (!finite(p.depth) || p.depth <= -1) throw new Error("La profundidad debe ser mayor que −1");
  if (p.baseRow !== undefined && !finite(p.baseRow)) throw new Error("La fila base debe ser finita");
  if (p.image !== undefined && (typeof p.image !== "string" || !p.image.trim())) throw new Error("La imagen del plano no puede estar vacía");
  if (p.maskless !== undefined && typeof p.maskless !== "boolean") throw new Error("El indicador de máscara debe ser booleano");
  if (p.fields !== undefined && (!p.fields || typeof p.fields !== "object" || Array.isArray(p.fields))) throw new Error("Los campos conservados deben ser un objeto");
  if (p.fields?.focus !== undefined && !finite(p.fields.focus)) throw new Error("El foco debe ser finito");
  return structuredClone(p);
}
const rounded = (n: number) => Math.round(n * 10000) / 10000;
export function toPlanes(shapes: Shape[]): ScenePlane[] {
  return shapes.filter((s) => s.kind === "polygon" && s.plane && s.points.length >= 3).map((s) => {
    const p = parsePlaneMetadata(s.plane);
    return { id: s.id, ...(p.image ? { image: p.image } : {}),
      ...(!p.maskless ? { mask: s.points.map(([x, y]) => [rounded(x), rounded(y)] as Point) } : {}),
      depth: p.depth, ...(p.baseRow !== undefined ? { baseZ: rowToWorldZ(p.baseRow) } : {}), ...structuredClone(p.fields ?? {}) };
  });
}
export const exportPlanes = (shapes: Shape[]) => `planes: ${JSON.stringify(toPlanes(shapes), null, 2)},`;

/** Acepta el bloque TypeScript generado o un array JSON; nunca evalúa expresiones. */
export function importPlanes(text: string): Shape[] {
  const json = text.trim().replace(/^planes\s*:\s*/, "").replace(/\s+satisfies\s+ScenePlane\[\]\s*[,;]?\s*$/, "").replace(/[,;]\s*$/, "");
  let parsed: unknown; try { parsed = JSON.parse(json); } catch { throw new Error("Pega el bloque planes generado por el editor o un array JSON"); }
  const entries = Array.isArray(parsed) ? parsed : (parsed as { planes?: unknown } | null)?.planes;
  if (!Array.isArray(entries)) throw new Error("Se esperaba una lista de planos");
  const ids = new Set<string>();
  return entries.map((entry: unknown): Shape => {
    if (!entry || typeof entry !== "object") throw new Error("Cada plano debe ser un objeto");
    const p = entry as ScenePlane;
    if (typeof p.id !== "string" || !p.id.trim() || ids.has(p.id)) throw new Error("Los nombres de plano deben ser únicos y no estar vacíos");
    ids.add(p.id);
    if (p.baseZ !== undefined && !finite(p.baseZ)) throw new Error("baseZ debe ser finito");
    if (p.mask !== undefined && (!Array.isArray(p.mask) || p.mask.length < 3 || !p.mask.every((v) => Array.isArray(v) && v.length === 2 && v.every((n) => finite(n) && n >= 0 && n <= 1)))) throw new Error(`Máscara inválida: ${p.id}`);
    const fields: PlaneMetadata["fields"] = { ...(p.when !== undefined ? { when: p.when } : {}), ...(p.focus !== undefined ? { focus: p.focus } : {}), ...(p.living !== undefined ? { living: p.living } : {}) };
    const plane = parsePlaneMetadata({ depth: p.depth, ...(p.baseZ !== undefined ? { baseRow: worldZToRow(p.baseZ) } : {}), ...(p.image !== undefined ? { image: p.image } : {}), ...(p.mask === undefined ? { maskless: true } : {}), ...(Object.keys(fields).length ? { fields } : {}) });
    return { id: p.id, kind: "polygon", points: structuredClone(p.mask ?? [[0, 0], [1, 0], [1, 1], [0, 1]]), plane };
  });
}
/** Sustituye el bloque de planos conservando las otras formas y su orden. */
export function mergePlanes(shapes: Shape[], imported: Shape[]): Shape[] {
  if (imported.some((p) => shapes.some((s) => !s.plane && s.id === p.id))) throw new Error("Un plano importado coincide con el nombre de una forma ordinaria");
  const pending = new Map(imported.map((s) => [s.id, structuredClone(s)]));
  const next = shapes.flatMap((s) => {
    const replacement = pending.get(s.id);
    if (!replacement) return s.plane ? [] : [s];
    pending.delete(s.id);
    if (s.plane?.baseRow !== undefined && replacement.plane?.baseRow !== undefined && rowToWorldZ(s.plane.baseRow) === rowToWorldZ(replacement.plane.baseRow)) {
      replacement.plane.baseRow = s.plane.baseRow;
    }
    return [replacement];
  });
  return [...next, ...pending.values()];
}
