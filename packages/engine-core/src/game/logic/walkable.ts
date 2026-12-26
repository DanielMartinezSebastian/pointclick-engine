import type { GameSceneWalkable, GameVec2 } from "../types";
import { pointInPolygon } from "./planes";

/** Un borde de la zona transitable: de `a` a `b`, en (x, z) de mundo. */
export type WalkableEdge = { a: GameVec2; b: GameVec2 };

/** Los bordes de la zona: los del contorno y los de cada agujero, cerrados. */
export function walkableEdges(walkable: GameSceneWalkable): WalkableEdge[] {
  const edges: WalkableEdge[] = [];
  for (const ring of [walkable.outline, ...(walkable.holes ?? [])]) {
    for (let i = 0; i < ring.length; i += 1) {
      edges.push({ a: ring[i]!, b: ring[(i + 1) % ring.length]! });
    }
  }
  return edges;
}

/** Si el punto cae dentro del contorno y fuera de los agujeros. */
export function isInsideWalkable(point: GameVec2, walkable: GameSceneWalkable): boolean {
  if (!pointInPolygon(point, walkable.outline)) return false;
  return !(walkable.holes ?? []).some((hole) => pointInPolygon(point, hole));
}

function closestOnSegment(point: GameVec2, { a, b }: WalkableEdge): GameVec2 {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0
    ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / lengthSq))
    : 0;
  return [a[0] + dx * t, a[1] + dz * t];
}

/** Distancia del punto al borde más cercano de la zona (dentro o fuera). */
export function distanceToWalkableEdge(point: GameVec2, walkable: GameSceneWalkable): number {
  let best = Number.POSITIVE_INFINITY;
  for (const edge of walkableEdges(walkable)) {
    const [x, z] = closestOnSegment(point, edge);
    best = Math.min(best, Math.hypot(point[0] - x, point[1] - z));
  }
  return best;
}

/** Si se puede ir de `a` a `b` en línea recta sin salir de la zona más de `margin` (los bordes de las rejillas van a escalones). */
export function isStraightWalk(a: GameVec2, b: GameVec2, walkable: GameSceneWalkable, margin = 0.35): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25));
  for (let i = 0; i <= steps; i += 1) {
    const point: GameVec2 = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
    if (!isInsideWalkable(point, walkable) && distanceToWalkableEdge(point, walkable) > margin) return false;
  }
  return true;
}

/**
 * El punto de la zona más cercano a `point`, a `inset` del borde como mínimo. Si ya está dentro
 * y lejos del borde, el mismo. Sirve para que un clic sobre una pared pintada lleve al jugador
 * al pie de esa pared.
 */
export function clampToWalkable(point: GameVec2, walkable: GameSceneWalkable, inset = 0): GameVec2 {
  if (isInsideWalkable(point, walkable) && distanceToWalkableEdge(point, walkable) >= inset) return point;
  const edges = walkableEdges(walkable);
  // Mejor candidato a `inset` del borde y, por si una esquina estrecha no deja ninguno, el mejor
  // que solo está dentro.
  let best: GameVec2 | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let fallback: GameVec2 = point;
  let fallbackDistance = Number.POSITIVE_INFINITY;
  for (const edge of edges) {
    const onEdge = closestOnSegment(point, edge);
    // Se prueba hacia los dos lados del borde y se queda el lado de dentro.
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
  return best ?? fallback;
}

/** Separación del borde por defecto: el colisionador del jugador (0,55 x 0,18) y un poco más. */
export const WALKABLE_CLEARANCE: GameVec2 = [0.65, 0.28];

/** Lo que se aparta de lado, en x y en z, para doblar una esquina que le corta el paso por poco. */
const CORNER: GameVec2 = [0.7, 1.2];
const AROUND: readonly GameVec2[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * El paso que puede dar el jugador desde `position` sin salirse de la zona: el que pide, el mismo deslizándose por el
 * borde o doblando una esquina, o ninguno. Un guion puede haberlo dejado pegado al borde o fuera (un umbral, un ascensor): desde ahí se le
 * deja volver, no alejarse. Pura.
 */
export function stepInsideWalkable(position: GameVec2, step: GameVec2, walkable: GameSceneWalkable): GameVec2 {
  const clearance = walkable.clearance ?? WALKABLE_CLEARANCE;
  const fits = (p: GameVec2) =>
    AROUND.every(([x, z]) => isInsideWalkable([p[0] + x * clearance[0], p[1] + z * clearance[1]], walkable));
  const free = fits(position);
  const inside = free || isInsideWalkable(position, walkable);
  const distance = inside ? 0 : distanceToWalkableEdge(position, walkable);
  const allowed = ([x, z]: GameVec2) => {
    const next: GameVec2 = [position[0] + x, position[1] + z];
    if (free) return fits(next);
    return isInsideWalkable(next, walkable) || (!inside && distanceToWalkableEdge(next, walkable) <= distance);
  };
  if (allowed(step)) return step;

  const slides: GameVec2[] = [[step[0], 0], [0, step[1]]];
  for (const { a, b } of walkableEdges(walkable)) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    if (dx === 0 || dz === 0) continue; // los bordes rectos ya son los dos de arriba
    const along = (step[0] * dx + step[1] * dz) / (dx * dx + dz * dz);
    slides.push([dx * along, dz * along]);
  }
  const progress = ([x, z]: GameVec2) => x * step[0] + z * step[1];
  const slide = slides.filter((s) => progress(s) > 0).sort((a, b) => progress(b) - progress(a)).find(allowed);
  if (slide) return slide;
  if (!free) return [0, 0];

  // Empuja de frente contra una esquina: si apartándose un poco cabe, se aparta.
  const length = Math.hypot(step[0], step[1]);
  const side: GameVec2 = Math.abs(step[0]) > Math.abs(step[1]) ? [0, length] : [length, 0];
  const reach = Math.ceil((side[0] ? CORNER[0] : CORNER[1]) / length);
  let open = [1, -1];
  for (let i = 1; i <= reach && open.length > 0; i += 1) {
    const shifted = (sign: number): GameVec2 => [position[0] + side[0] * sign * i, position[1] + side[1] * sign * i];
    open = open.filter((sign) => fits(shifted(sign)));
    for (const sign of open) {
      const [x, z] = shifted(sign);
      if (fits([x + step[0], z + step[1]])) return [side[0] * sign, side[1] * sign];
    }
  }
  return [0, 0];
}
