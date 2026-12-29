import type { GameSceneWalkable, GameVec2 } from "../types";
import { pointInPolygon } from "./planes";

/** An edge of the walkable area: from `a` to `b`, in (x, z) of the world. */
export type WalkableEdge = { a: GameVec2; b: GameVec2 };

/** The edges of the area: those of the outline and those of each hole, closed. */
export function walkableEdges(walkable: GameSceneWalkable): WalkableEdge[] {
  const edges: WalkableEdge[] = [];
  for (const ring of [walkable.outline, ...(walkable.holes ?? [])]) {
    for (let i = 0; i < ring.length; i += 1) {
      edges.push({ a: ring[i]!, b: ring[(i + 1) % ring.length]! });
    }
  }
  return edges;
}

/** Whether the point falls inside the outline and outside the holes. */
export function isInsideWalkable(point: GameVec2, walkable: GameSceneWalkable): boolean {
  if (!pointInPolygon(point, walkable.outline)) return false;
  return !(walkable.holes ?? []).some((hole) => pointInPolygon(point, hole));
}

/** How often an edge is looked at when its closest point will not do, and how far inside. */
const EDGE_STEP = 0.2, EDGE_NUDGE = 1e-3;

function closestOnSegment(point: GameVec2, { a, b }: WalkableEdge): GameVec2 {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0
    ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / lengthSq))
    : 0;
  return [a[0] + dx * t, a[1] + dz * t];
}

/** Distance from the point to the closest edge of the area (inside or outside). */
export function distanceToWalkableEdge(point: GameVec2, walkable: GameSceneWalkable): number {
  let best = Number.POSITIVE_INFINITY;
  for (const edge of walkableEdges(walkable)) {
    const [x, z] = closestOnSegment(point, edge);
    best = Math.min(best, Math.hypot(point[0] - x, point[1] - z));
  }
  return best;
}

/** Whether one can go from `a` to `b` in a straight line without leaving the area by more than `margin` (edges drawn on a grid come in steps). */
export function isStraightWalk(a: GameVec2, b: GameVec2, walkable: GameSceneWalkable, margin = 0.35): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25));
  for (let i = 0; i <= steps; i += 1) {
    const point: GameVec2 = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
    if (!isInsideWalkable(point, walkable) && distanceToWalkableEdge(point, walkable) > margin) return false;
  }
  return true;
}

/**
 * The point of the area closest to `point`, at least `inset` from the edge. If it is already inside and far from the edge, the same one. It is what
 * makes a click on a painted wall take the player to the foot of that wall.
 */
export function clampToWalkable(point: GameVec2, walkable: GameSceneWalkable, inset = 0): GameVec2 {
  if (isInsideWalkable(point, walkable) && distanceToWalkableEdge(point, walkable) >= inset) return point;
  const edges = walkableEdges(walkable);
  // The best candidate at `inset` from the edge and, in case a narrow corner leaves none, the best that is merely inside.
  let best: GameVec2 | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let fallback: GameVec2 = point;
  let fallbackDistance = Number.POSITIVE_INFINITY;
  for (const edge of edges) {
    const onEdge = closestOnSegment(point, edge);
    // Both sides of the edge are tried, and the inner one is kept.
    const dx = edge.b[0] - edge.a[0];
    const dz = edge.b[1] - edge.a[1];
    const length = Math.hypot(dx, dz) || 1;
    const nx = -dz / length;
    const nz = dx / length;
    for (const sign of [1, -1]) {
      const candidate: GameVec2 = [onEdge[0] + nx * sign * inset, onEdge[1] + nz * sign * inset];
      if (!isInsideWalkable(candidate, walkable)) continue;
      const distance = Math.hypot(point[0] - candidate[0], point[1] - candidate[1]);
      if (distance < fallbackDistance) {
        fallbackDistance = distance;
        fallback = candidate;
      }
      if (inset > 0 && distanceToWalkableEdge(candidate, walkable) < inset * 0.99) continue;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    }
  }
  if (best) return best;
  if (fallbackDistance < Number.POSITIVE_INFINITY) return fallback;
  // The closest point of every edge is shut (a closed area that reaches further than the floor): any other stretch of them will do, but never out of it.
  for (const { a, b } of edges) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, steps = Math.ceil(length / EDGE_STEP), gap = inset || EDGE_NUDGE, nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length;
    for (let i = 0; i <= steps; i += 1) for (const sign of [1, -1]) {
      const candidate: GameVec2 = [a[0] + ((b[0] - a[0]) * i) / steps + nx * sign * gap, a[1] + ((b[1] - a[1]) * i) / steps + nz * sign * gap], distance = Math.hypot(point[0] - candidate[0], point[1] - candidate[1]);
      if (distance < fallbackDistance && isInsideWalkable(candidate, walkable)) { fallback = candidate; fallbackDistance = distance; }
    }
  }
  return fallback;
}

/** Default distance from the edge: the player's collider (0.55 x 0.18) and a little more. */
export const WALKABLE_CLEARANCE: GameVec2 = [0.65, 0.28];

/** How far to step aside, in x and in z, to turn a corner that is in the way: one step of a floor drawn in squares. */
const CORNER: GameVec2 = [0.7, 4];
/** Pushing more slanted than this, it does not step aside against the push. */
const AGAINST = 0.75;
/** With the perspective of the floor, a step in z looks quite a bit shorter than one in x. */
const DEPTH_WEIGHT = 0.2;
const AROUND: readonly GameVec2[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * The step the player can take from `position` without leaving the area: the one asked for, the same one sliding along the edge or turning a corner,
 * or none. A script may have left them right at the edge or outside (a threshold, a lift): from there they are allowed back, not further away. Pure.
 */
export function stepInsideWalkable(position: GameVec2, step: GameVec2, walkable: GameSceneWalkable): GameVec2 {
  const clearance = walkable.clearance ?? WALKABLE_CLEARANCE;
  const fits = (p: GameVec2) =>
    AROUND.every(([x, z]) => isInsideWalkable([p[0] + x * clearance[0], p[1] + z * clearance[1]], walkable));
  const free = fits(position);
  const inside = free || isInsideWalkable(position, walkable);
  const distance = inside ? 0 : distanceToWalkableEdge(position, walkable);
  const stands = (next: GameVec2) => (free ? fits(next) : isInsideWalkable(next, walkable) || (!inside && distanceToWalkableEdge(next, walkable) <= distance));
  const allowed = ([x, z]: GameVec2) => stands([position[0] + x, position[1] + z]);
  if (allowed(step)) return step;

  const slides: GameVec2[] = [[step[0], 0], [0, step[1]]];
  for (const { a, b } of walkableEdges(walkable)) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    if (dx === 0 || dz === 0) continue; // straight edges are already the two above
    const along = (step[0] * dx + step[1] * dz) / (dx * dx + dz * dz);
    slides.push([dx * along, dz * along]);
  }
  const progress = ([x, z]: GameVec2) => x * step[0] + z * step[1];
  const ways = slides.filter((s) => progress(s) > 0).sort((a, b) => progress(b) - progress(a));
  // What pushes the most, as it looks (z shows quite a bit less). They slide wherever that takes them forward.
  const main = Math.abs(step[0]) >= Math.abs(step[1]) * DEPTH_WEIGHT ? 0 : 1;
  const slide = ways.find((s) => s[main] !== 0 && allowed(s));
  if (slide) return slide;
  const aside = () => ways.find(allowed) ?? ([0, 0] as GameVec2);

  // Pushing against a corner or a step of the edge: if they fit by moving over a little, they do. It goes before sliding sideways: a slanted joystick
  // also pushes towards the wall, and they would stay there.
  const length = Math.hypot(step[0], step[1]), other = main ? 0 : 1, forward: GameVec2 = main ? [0, step[1]] : [step[0], 0];
  const tilt = (Math.abs(step[other]) * (main ? 1 : DEPTH_WEIGHT)) / (Math.abs(step[main]) * (main ? DEPTH_WEIGHT : 1));
  const reach = Math.ceil(CORNER[other]! / length);
  const shifted = (distance: number): GameVec2 => (main ? [position[0] + distance, position[1]] : [position[0], position[1] + distance]);
  let open = [1, -1].filter((sign) => tilt <= AGAINST || sign * step[other]! >= 0);
  for (let i = 1; i <= reach && open.length > 0; i += 1) {
    open = open.filter((sign) => stands(shifted(length * sign * i)));
    for (const sign of open) {
      const [x, z] = shifted(length * sign * i);
      if (stands([x + forward[0], z + forward[1]])) return main ? [length * sign, 0] : [0, length * sign];
    }
  }
  return aside();
}
