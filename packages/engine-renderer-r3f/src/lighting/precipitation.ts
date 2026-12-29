// Pure part of the rain among the planes: where each curtain is painted, how far it looks, and where its drops land.
import type { PrecipitationLayer, ScenePlane, GameVec2 } from "@pointclick-engine/engine-core";
import { spriteRenderOrder } from "../scene/cameraFollow";

/** Planes in front of everybody without `baseZ` are painted from here on (`planeRenderOrder`). */
const FRONT_ORDER = 10000;
/** Curtains at the same place go one over another. */
const NEXT = 1e-4;

/**
 * Painting order of a curtain. With `baseZ`, among the characters, right after what stands on that line. Behind (`depth` <= 0), after the planes that are as far as it is, or
 * further. In front (`depth` > 0), over the characters and before the planes that are closer than it.
 */
export function precipitationRenderOrder({ depth, baseZ }: Pick<PrecipitationLayer, "depth" | "baseZ">, index: number, planes: readonly ScenePlane[] = []): number {
  if (baseZ !== undefined) return baseZ - 0.0005 + index * NEXT * 0.1;
  if (depth <= 0) return spriteRenderOrder({ id: "precipitation", depth }, 0, planes) + index * NEXT;
  const last = planes.reduce((found, plane, i) => (plane.baseZ === undefined && plane.depth > 0 && plane.depth <= depth ? i : found), -1);
  return FRONT_ORDER + last + 0.5 + index * NEXT;
}

/** How far a curtain looks, from 0 (few drops, long and fast) to 1 (many, thin and slow). */
export const precipitationLook = (depth: number): number => Math.min(1, Math.max(0, depth > 0 ? 0.35 - 0.35 * depth : 0.35 - 0.65 * depth));

/** The same numbers every time, from 0 to 1. */
function* random(seed: number): Generator<number> { let s = (seed * 2654435761) >>> 0 || 1; for (;;) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; yield s / 4294967296; } }

const inside = ([x, y]: GameVec2, area: readonly GameVec2[]) => area.reduce((odd, [x0, y0], i) => { const [x1, y1] = area[(i + 1) % area.length]!; return (y0 > y) !== (y1 > y) && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0 ? !odd : odd; }, false);
/** What an area covers, in its own units. */
export const areaOf = (area: readonly GameVec2[]) => Math.abs(area.reduce((sum, [x0, y0], i) => { const [x1, y1] = area[(i + 1) % area.length]!; return sum + x0 * y1 - x1 * y0; }, 0)) / 2;

/** `count` places inside an area, spread all over it: the same ones every time. From back to front, so that the closer drops are painted last. */
export function splashPlaces(area: readonly GameVec2[], count: number, seed = 1): GameVec2[] {
  if (area.length < 3 || areaOf(area) < 1e-9) return [];
  const xs = area.map(([x]) => x), ys = area.map(([, y]) => y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, next = random(seed), places: GameVec2[] = [];
  for (let tries = 0; places.length < count && tries < count * 40; tries++) { const at: GameVec2 = [x0 + next.next().value! * w, y0 + next.next().value! * h]; if (inside(at, area)) places.push(at); }
  return places.sort((a, b) => a[1] - b[1]);
}
