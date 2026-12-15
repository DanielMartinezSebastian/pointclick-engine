import { parsePlaneMetadata, type PlaneMetadata } from "./planes";

export type Point = [number, number];
export type Shape = { id: string; kind: "polygon" | "polyline"; points: Point[]; widths?: number[]; plane?: PlaneMetadata };
export type MaskDocument = { background: string; shapes: Shape[] };
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const normalize = ([x, y]: Point, width: number, height: number): Point => {
  if (!(width > 0 && height > 0)) throw new Error("El fondo necesita dimensiones positivas");
  return [clamp(x / width), clamp(y / height)];
};
export const denormalize = ([x, y]: Point, width: number, height: number): Point => [x * width, y * height];
export function snapPoint(p: Point, width: number, height: number): Point {
  return normalize(denormalize(p, width, height).map(Math.round) as Point, width, height);
}
/** Proyección sobre la arista más cercana, midiendo en píxeles de la imagen. */
export function nearestEdge(points: Point[], point: Point, closed: boolean, width = 1, height = 1) {
  let best = { index: -1, point: point as Point, distance: Infinity, t: 0 };
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const a = denormalize(points[i], width, height), b = denormalize(points[(i + 1) % points.length], width, height);
    const p = denormalize(point, width, height), dx = b[0] - a[0], dy = b[1] - a[1];
    const t = dx || dy ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)) : 0;
    const projected: Point = [a[0] + dx * t, a[1] + dy * t], distance = Math.hypot(p[0] - projected[0], p[1] - projected[1]);
    if (distance < best.distance) best = { index: i, point: normalize(projected, width, height), distance, t };
  }
  return best;
}
export function insertVertex(shape: Shape, point: Point, width = 1, height = 1, closed = shape.kind === "polygon"): { shape: Shape; index: number } {
  const edge = nearestEdge(shape.points, point, closed, width, height);
  if (edge.index < 0) return { shape, index: -1 };
  const index = edge.index + 1, points = [...shape.points]; points.splice(index, 0, edge.point);
  const widths = shape.widths ? [...shape.widths] : undefined;
  if (widths) widths.splice(index, 0, widths[edge.index] + (widths[(edge.index + 1) % widths.length] - widths[edge.index]) * edge.t);
  return { shape: { ...shape, points, ...(widths ? { widths } : {}) }, index };
}
/** El borde cuenta como interior, para que la previsualización no deje costuras. */
export function pointInPolygon(p: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  if (nearestEdge(polygon, p, true).distance < 1e-10) return true;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
const round = (n: number) => Math.round(n * 10000) / 10000;
export function exportDocument(document: MaskDocument): string {
  return JSON.stringify({ background: document.background, shapes: document.shapes.map((s) => ({
    id: s.id, kind: s.kind, points: s.points.map((p) => p.map(round)),
    ...(s.kind === "polyline" ? { widths: s.points.map((_, i) => round(s.widths?.[i] ?? .04)) } : {}),
    ...(s.plane ? { plane: s.plane } : {}),
  })) }, null, 2);
}
export function parseDocument(text: string): MaskDocument {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error("El texto no es JSON válido"); }
  if (!data || typeof data !== "object") throw new Error("Se esperaba un documento con background y shapes");
  const doc = data as Record<string, unknown>;
  if (typeof doc.background !== "string" || !doc.background || !Array.isArray(doc.shapes)) throw new Error("Faltan background o shapes");
  const ids = new Set<string>();
  const unit = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
  const shapes = doc.shapes.map((entry: unknown): Shape => {
    if (!entry || typeof entry !== "object") throw new Error("Cada forma debe ser un objeto");
    const s = entry as Record<string, unknown>;
    if (typeof s.id !== "string" || !s.id.trim() || ids.has(s.id)) throw new Error("Los nombres deben ser únicos y no estar vacíos");
    ids.add(s.id);
    if (s.kind !== "polygon" && s.kind !== "polyline") throw new Error(`Tipo de forma desconocido: ${s.id}`);
    if (!Array.isArray(s.points) || !s.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(unit))) throw new Error(`Coordenadas fuera de 0–1 en ${s.id}`);
    if (s.kind === "polyline" && s.widths !== undefined && (!Array.isArray(s.widths) || s.widths.length !== s.points.length || !s.widths.every(unit))) throw new Error(`Anchos inválidos en ${s.id}`);
    if (s.plane !== undefined && s.kind !== "polygon") throw new Error("Solo los polígonos pueden ser planos");
    return { id: s.id, kind: s.kind, points: s.points.map((p) => [...p] as Point),
      ...(s.kind === "polyline" ? { widths: s.widths as number[] | undefined ?? s.points.map(() => .04) } : {}),
      ...(s.plane !== undefined ? { plane: parsePlaneMetadata(s.plane) } : {}) };
  });
  return { background: doc.background, shapes };
}
