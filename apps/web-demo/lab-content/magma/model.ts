import type { SceneLight } from "@pointclick-engine/engine-core";

export type Point = { x: number; y: number };
export type RiverPoint = Point & { width: number };
export const background = "/assets/adventure/background/bg-heap.jpg";
// Vista aproximada de la captura del owner; origen arriba a la izquierda.
export const mask: Point[] = [
  { x: .09, y: .40 }, { x: .13, y: .23 }, { x: .17, y: .10 },
  { x: .22, y: .03 }, { x: .27, y: .07 }, { x: .38, y: .015 },
  { x: .57, y: .015 }, { x: .62, y: .08 }, { x: .66, y: .03 },
  { x: .70, y: .12 }, { x: .74, y: .04 }, { x: .78, y: .09 },
  { x: .79, y: .16 }, { x: .76, y: .24 }, { x: .75, y: .32 },
  { x: .73, y: .42 }, { x: .70, y: .45 }, { x: .68, y: .51 },
  { x: .63, y: .52 }, { x: .60, y: .48 }, { x: .56, y: .52 },
  { x: .48, y: .49 }, { x: .42, y: .51 }, { x: .38, y: .47 },
  { x: .34, y: .51 }, { x: .28, y: .52 }, { x: .23, y: .56 },
  { x: .16, y: .60 }, { x: .12, y: .55 },
];
export const river: RiverPoint[] = [
  { x: .68, y: .34, width: .025 }, { x: .60, y: .36, width: .032 },
  { x: .46, y: .395, width: .044 }, { x: .36, y: .42, width: .055 },
  { x: .45, y: .47, width: .065 }, { x: .32, y: .49, width: .08 },
  { x: .14, y: .48, width: .08 }, { x: .17, y: .55, width: .105 },
  { x: .25, y: .56, width: .11 },
];
export const glyphs = [..."0123456789ABCDEF", "0x"];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
export function polylineLength(points: readonly Point[]): number {
  return points.slice(1).reduce((sum, p, i) => sum + length(points[i], p), 0);
}
/** Distancia limitada al cauce; omite segmentos repetidos sin producir NaN. */
export function sampleRiver(points: readonly RiverPoint[], distance: number) {
  if (!points.length) throw new Error("El cauce necesita al menos un punto");
  let remaining = Math.min(polylineLength(points), Math.max(0, distance));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], size = length(a, b);
    if (!size) continue;
    if (remaining <= size || i === points.length - 1) {
      const t = clamp(remaining / size);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
        width: a.width + (b.width - a.width) * t,
        tangent: { x: (b.x - a.x) / size, y: (b.y - a.y) / size } };
    }
    remaining -= size;
  }
  return { ...points[points.length - 1], tangent: { x: 1, y: 0 } };
}
export function nearestRiver(point: Point, points = river) {
  let best = { distance: Infinity, tangent: { x: 1, y: 0 }, width: 0 };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], size = length(a, b);
    if (!size) continue;
    const t = clamp(((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / size ** 2);
    const distance = Math.hypot(point.x - a.x - t * (b.x - a.x), point.y - a.y - t * (b.y - a.y));
    if (distance < best.distance) best = { distance, width: a.width + (b.width - a.width) * t,
      tangent: { x: (b.x - a.x) / size, y: (b.y - a.y) / size } };
  }
  return best;
}
const random = (seed: number) => { const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
export function glyphPosition(index: number, timeMs: number, speed = .045, spacing = .022, points = river) {
  const total = polylineLength(points);
  const distance = total > 0 ? ((index * spacing + timeMs / 1000 * speed) % total + total) % total : 0;
  const p = sampleRiver(points, distance);
  const lane = (random(index + 1) - .5) * .65;
  return { ...p, x: p.x - p.tangent.y * p.width * lane, y: p.y + p.tangent.x * p.width * lane,
    glyph: Math.floor(random(index + 17) * glyphs.length),
    scale: .006 + p.y * .024, brightness: .65 + random(index + 51) * .35, lane };
}
/** Mundo local: una unidad normalizada equivale a diez unidades de luz. */
export function emittedLights(timeMs: number, intensity = 1): SceneLight[] {
  return Array.from({ length: 7 }, (_, i) => {
    const p = glyphPosition(i, timeMs, .018, polylineLength(river) / 7);
    return { id: `magma-${i}`, kind: "point", position: [p.x * 10, (1 - p.y) * 10, 0],
      radius: 2.7, color: "#ffb04e", intensity: intensity * (.24 + .035 * Math.sin(timeMs / 800 + i)) };
  });
}
