import type { GameVec2, GameVec3, LivingGlyphs, Polyline, SceneLight, ScenePlane } from "../types";

// Pure logic of living layers (ADR-0015, point 4). It comes from the prototype in /lab/magma (apps/web-demo/lab-content/magma/model.ts): the same
// formulas, with routes of `[x, y]` and a seed.

/** Default characters of `glyphs`: hexadecimal. */
export const DEFAULT_GLYPH_CHARSET = "0123456789ABCDEF";
/** Default colour of the glyphs. */
export const DEFAULT_GLYPH_COLOR = "#ffc940";
/** Most glyphs per plane (instances). */
export const MAX_GLYPHS = 256;
/** Most lights a plane can emit. */
export const MAX_EMITTED_LIGHTS = 8;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const dist = (a: GameVec2, b: GameVec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** The deterministic pseudorandom of the prototype, in [0, 1): fract(sin(n * 127.1 + 311.7) * 43758.5453). */
const random = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Length of a route (the sum of its segments); 0 without points. */
export function polylineLength(points: readonly GameVec2[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += dist(points[i - 1]!, points[i]!);
  return sum;
}

/** Point of a route at a distance from the start, with its width and its tangent (a unit vector). */
export interface PolylineSample {
  point: GameVec2;
  width: number;
  tangent: GameVec2;
}

/**
 * Point, width and tangent at `distance` from the start, limited to [0, length]. Skips segments of length 0 without producing NaN. Throws with an
 * empty route.
 */
export function samplePolyline(line: Polyline, distance: number): PolylineSample {
  const { points } = line;
  if (!points.length) throw new Error("The route needs at least one point");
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

/** What is closest to `point` on the route: distance, width of the channel there and tangent. */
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

/** How many glyphs fit in the route (length / spacing), between 0 and `MAX_GLYPHS`. */
export function glyphCount(glyphs: LivingGlyphs): number {
  if (!(glyphs.spacing > 0)) return 0;
  return Math.min(MAX_GLYPHS, Math.floor(polylineLength(glyphs.path.points) / glyphs.spacing));
}

/** A glyph of the stream at an instant. */
export interface GlyphSample extends PolylineSample {
  /** Sideways offset in the channel, in fractions of the width (within ±0.325). */
  lane: number;
  /** Index of the character in `charset`. */
  cell: number;
  /** Height (a fraction of the height of the plane). */
  size: number;
  /** Brillo en [0.65, 1]. */
  brightness: number;
}

/**
 * Glyph `index` at `timeMs` (deterministic). Formula of the prototype, with s = seed * 1013:
 *
 * d       = (index * spacing + t / 1000 * speed) mod length          (it wraps)
 * point   = samplePolyline(path, d), shifted lane * width along the normal
 * lane    = (random(index + 1 + s) - 0.5) * 0.65
 * cell    = floor(random(index + 17 + s) * |charset|)
 * size    = glyphs.size ?? 0.006 + y * 0.024                          (bigger towards the bottom)
 * bright  = 0.65 + random(index + 51 + s) * 0.35
 * random(n) = fract(sin(n * 127.1 + 311.7) * 43758.5453)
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
 * Lights that a living plane emits at `timeMs`: `emit.count` lights spread along the route of `glyphs` (or that of `flow`), that move with it and
 * beat a little:
 *
 * d_i        = (i * length / count + t / 1000 * v) mod length
 * (v = glyphs.speed; with the route of flow, flow.speed * 0.04)
 * position_i = mapToWorld(samplePolyline(route, d_i).point)
 * intensity  = emit.intensity * (1 + 0.15 * sin(t / 800 + i))
 *
 * `mapToWorld` takes a normalised point of the plane to the world (the renderer knows where the plane is). Without `emit` or a route, none. Each
 * light is called `${plane.id}:emit-${i}` and carries the `profile` of `emit` (`applyLightProfile` applies it, as to any light).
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
      // A plane with a group (ADR-0016) lights itself and indoors, as it would without a group.
      ...(plane.group ? { groups: ["background", plane.group] } : {}),
    };
  });
}
