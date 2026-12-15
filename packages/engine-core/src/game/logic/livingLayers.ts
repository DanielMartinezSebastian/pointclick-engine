import type { GameVec2, GameVec3, LivingGlyphs, Polyline, SceneLight, ScenePlane } from "../types";

// Lógica pura de las capas vivas (ADR-0015, punto 4). Viene del prototipo de /lab/magma
// (apps/web-demo/lab-content/magma/model.ts): mismas fórmulas, con rutas de `[x, y]` y semilla.

/** Caracteres por defecto de `glyphs`: hexadecimal. */
export const DEFAULT_GLYPH_CHARSET = "0123456789ABCDEF";
/** Color por defecto de los glifos. */
export const DEFAULT_GLYPH_COLOR = "#ffc940";
/** Tope de glifos por plano (instancias). */
export const MAX_GLYPHS = 256;
/** Tope de luces emitidas por plano. */
export const MAX_EMITTED_LIGHTS = 8;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const dist = (a: GameVec2, b: GameVec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Pseudoaleatorio determinista en [0, 1) del prototipo: fract(sin(n * 127.1 + 311.7) * 43758.5453). */
const random = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Longitud de una ruta (suma de sus segmentos); 0 sin puntos. */
export function polylineLength(points: readonly GameVec2[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += dist(points[i - 1]!, points[i]!);
  return sum;
}

/** Punto de una ruta a una distancia del inicio, con su ancho y su tangente (unitaria). */
export interface PolylineSample {
  point: GameVec2;
  width: number;
  tangent: GameVec2;
}

/**
 * Punto, ancho y tangente a `distance` del inicio, con la distancia limitada a [0, longitud].
 * Salta los segmentos de longitud 0 sin producir NaN. Lanza con una ruta vacía.
 */
export function samplePolyline(line: Polyline, distance: number): PolylineSample {
  const { points } = line;
  if (!points.length) throw new Error("La ruta necesita al menos un punto");
  const widthAt = (i: number) => line.widths?.[i] ?? 0;
  let remaining = Math.min(polylineLength(points), Math.max(0, distance));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const size = dist(a, b);
    if (!size) continue;
    if (remaining <= size || i === points.length - 1) {
      const t = clamp01(remaining / size);
      return {
        point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        width: widthAt(i - 1) + (widthAt(i) - widthAt(i - 1)) * t,
        tangent: [(b[0] - a[0]) / size, (b[1] - a[1]) / size],
      };
    }
    remaining -= size;
  }
  const last = points.length - 1;
  return { point: [points[last]![0], points[last]![1]], width: widthAt(last), tangent: [1, 0] };
}

/** Lo más cercano de la ruta a `point`: distancia, ancho del cauce allí y tangente. */
export function nearestOnPolyline(line: Polyline, point: GameVec2): { distance: number; width: number; tangent: GameVec2 } {
  const { points } = line;
  const widthAt = (i: number) => line.widths?.[i] ?? 0;
  let best = { distance: Infinity, width: 0, tangent: [1, 0] as GameVec2 };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const size = dist(a, b);
    if (!size) continue;
    const t = clamp01(((point[0] - a[0]) * (b[0] - a[0]) + (point[1] - a[1]) * (b[1] - a[1])) / size ** 2);
    const d = Math.hypot(point[0] - a[0] - t * (b[0] - a[0]), point[1] - a[1] - t * (b[1] - a[1]));
    if (d < best.distance) {
      best = { distance: d, width: widthAt(i - 1) + (widthAt(i) - widthAt(i - 1)) * t, tangent: [(b[0] - a[0]) / size, (b[1] - a[1]) / size] };
    }
  }
  return best;
}

/** Cuántos glifos caben en la ruta (longitud / spacing), entre 0 y `MAX_GLYPHS`. */
export function glyphCount(glyphs: LivingGlyphs): number {
  if (!(glyphs.spacing > 0)) return 0;
  return Math.min(MAX_GLYPHS, Math.floor(polylineLength(glyphs.path.points) / glyphs.spacing));
}

/** Un glifo de la corriente en un instante. */
export interface GlyphSample extends PolylineSample {
  /** Desplazamiento lateral dentro del cauce, en fracciones del ancho (en ±0.325). */
  lane: number;
  /** Índice del carácter en `charset`. */
  cell: number;
  /** Alto (fracción del alto del plano). */
  size: number;
  /** Brillo en [0.65, 1]. */
  brightness: number;
}

/**
 * Glifo `index` en `timeMs` (determinista). Fórmula del prototipo, con s = seed * 1013:
 *
 *   d       = (index * spacing + t / 1000 * speed) mod longitud      (envuelve)
 *   punto   = samplePolyline(path, d), desplazado lane * ancho sobre la normal
 *   lane    = (random(index + 1 + s) - 0.5) * 0.65
 *   cell    = floor(random(index + 17 + s) * |charset|)
 *   size    = glyphs.size ?? 0.006 + y * 0.024                        (más grandes abajo)
 *   brillo  = 0.65 + random(index + 51 + s) * 0.35
 *   random(n) = fract(sin(n * 127.1 + 311.7) * 43758.5453)
 */
export function glyphAt(glyphs: LivingGlyphs, index: number, timeMs: number): GlyphSample {
  const total = polylineLength(glyphs.path.points);
  const d = total > 0 ? (((index * glyphs.spacing + (timeMs / 1000) * glyphs.speed) % total) + total) % total : 0;
  const p = samplePolyline(glyphs.path, d);
  const s = (glyphs.seed ?? 0) * 1013;
  const lane = (random(index + 1 + s) - 0.5) * 0.65;
  const charset = glyphs.charset || DEFAULT_GLYPH_CHARSET;
  const x = p.point[0] - p.tangent[1] * p.width * lane;
  const y = p.point[1] + p.tangent[0] * p.width * lane;
  return {
    ...p,
    point: [x, y],
    lane,
    cell: Math.floor(random(index + 17 + s) * charset.length),
    size: glyphs.size ?? 0.006 + y * 0.024,
    brightness: 0.65 + random(index + 51 + s) * 0.35,
  };
}

/**
 * Luces que emite un plano vivo en `timeMs`: `emit.count` luces repartidas por la ruta de
 * `glyphs` (o la de `flow`), que avanzan con ella y laten un poco:
 *
 *   d_i        = (i * longitud / count + t / 1000 * v) mod longitud
 *                (v = glyphs.speed; con la ruta de flow, flow.speed * 0.04)
 *   posición_i = mapToWorld(samplePolyline(ruta, d_i).point)
 *   intensidad = emit.intensity * (1 + 0.15 * sin(t / 800 + i))
 *
 * `mapToWorld` lleva un punto normalizado del plano a mundo (el renderer sabe dónde está el plano).
 * Sin `emit` o sin ruta, ninguna. Cada luz se llama `${plane.id}:emit-${i}` y lleva el `profile`
 * de `emit` (lo aplica `applyLightProfile`, como el de cualquier luz).
 */
export function planeEmittedLights(
  plane: ScenePlane,
  timeMs: number,
  mapToWorld: (point: GameVec2) => GameVec3,
): SceneLight[] {
  const emit = plane.living?.emit;
  const path = plane.living?.glyphs?.path ?? plane.living?.flow?.path;
  if (!emit || !path || path.points.length === 0) return [];
  const speed = plane.living?.glyphs ? plane.living.glyphs.speed : (plane.living?.flow?.speed ?? 0) * 0.04;
  const total = polylineLength(path.points);
  const count = Math.max(0, Math.min(MAX_EMITTED_LIGHTS, Math.floor(emit.count)));
  return Array.from({ length: count }, (_, i) => {
    const d = total > 0 ? (((i * total) / count + (timeMs / 1000) * speed) % total + total) % total : 0;
    return {
      id: `${plane.id}:emit-${i}`,
      kind: "point" as const,
      position: mapToWorld(samplePolyline(path, d).point),
      color: emit.color,
      intensity: Math.max(0, emit.intensity * (1 + 0.15 * Math.sin(timeMs / 800 + i))),
      radius: emit.radius,
      ...(emit.profile ? { profile: emit.profile } : {}),
      // Un plano con grupo (ADR-0016) se ilumina a si mismo y al interior, como sin grupo.
      ...(plane.group ? { groups: ["background", plane.group] } : {}),
    };
  });
}
