import type { GameSceneGround, GameSceneWalkable, GameVec2, GameVec3, GroundArea } from "../types";
import { evaluateCondition, getConditionContext, type ConditionContext } from "../narrative/conditions";
import { pointInPolygon } from "./planes";
import { isInsideWalkable, stepInsideWalkable, walkableEdges, WALKABLE_CLEARANCE } from "./walkable";

const NONE: readonly GroundArea[] = [];
/** Cada cuánto se parte un tramo de ruta para seguir el relieve. */
const RISE_STEP = 0.5;
/** Lo más que se sube o se baja de un paso: un desnivel mayor frena. */
export const MAX_FLOOR_STEP = 0.6;
/** Del suelo (`ground.y`) al centro del cuerpo de quien está de pie. */
export const BODY_REST_HEIGHT = 1.15;

/** Zonas del suelo que existen ahora: las que cumplen su `when`. Sin contexto, el del juego en marcha. */
export function activeGroundAreas(ground: Pick<GameSceneGround, "areas">, ctx?: ConditionContext): readonly GroundArea[] {
  const { areas } = ground;
  if (!areas?.length) return NONE;
  if (!areas.some((area) => area.when !== undefined)) return areas;
  const context = ctx ?? getConditionContext();
  return areas.filter((area) => evaluateCondition(area.when, context));
}

export const isInGroundArea = (area: GroundArea, x: number, z: number): boolean => pointInPolygon([x, z], area.outline);
/** Si hay algo que no esté a la altura de `ground.y`. */
export const hasRelief = (areas: readonly GroundArea[]): boolean => areas.some((area) => area.height !== undefined);

/** Lo que sube el suelo en un punto de una zona (se pregunte dentro o fuera de su contorno). */
export function areaHeightAt({ height }: GroundArea, x: number, z: number): number {
  if (height === undefined || typeof height === "number") return height ?? 0;
  const { from, to, heights } = height, dx = to[0] - from[0], dz = to[1] - from[1], lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / lengthSq)) : 0;
  return heights[0] + (heights[1] - heights[0]) * t;
}

/** Un piso: el suelo de la escena (`null`) o un puente sobre él. */
export type Floor = GroundArea | null;

/** Lo que sube un piso sobre `ground.y` en ese punto. En el suelo manda la última zona con altura que lo contiene; sin ninguna, 0. */
export function floorRiseAt(areas: readonly GroundArea[], floor: Floor, x: number, z: number): number {
  if (floor) return areaHeightAt(floor, x, z);
  for (let i = areas.length - 1; i >= 0; i--) {
    const area = areas[i]!;
    if (area.height !== undefined && !area.bridge && isInGroundArea(area, x, z)) return areaHeightAt(area, x, z);
  }
  return 0;
}

/** En qué piso está quien tiene los pies a `rise` sobre `ground.y`: el más cercano de los que hay en ese punto. */
export function floorAt(areas: readonly GroundArea[], x: number, z: number, rise: number): Floor {
  let floor: Floor = null, least = Infinity;
  for (const area of areas) {
    if (!area.bridge || !isInGroundArea(area, x, z)) continue;
    if (least === Infinity) least = Math.abs(floorRiseAt(areas, null, x, z) - rise);
    const off = Math.abs(areaHeightAt(area, x, z) - rise);
    if (off < least) { least = off; floor = area; }
  }
  return floor;
}

/** Lo que sube el suelo sobre `ground.y` en ese punto. Donde hay un puente, el piso más cercano a `near`; sin `near`, lo de debajo. */
export function groundRiseAt(areas: readonly GroundArea[], x: number, z: number, near?: number): number {
  return floorRiseAt(areas, near === undefined ? null : floorAt(areas, x, z, near), x, z);
}

type Closed = { base: GameSceneWalkable | undefined; byKey: Map<string, GameSceneWalkable> };
/** Por lista de zonas: el mismo resultado es el mismo objeto, y `findPath` no rehace su rejilla. */
const closed = new WeakMap<readonly GroundArea[], Closed>();

/** Por dónde se puede andar ahora en un piso: el suelo (`ground.walkable`) o un puente, con sus zonas `blocked` como agujeros. */
export function activeWalkable(ground: Omit<GameSceneGround, "y">, ctx?: ConditionContext, floor: Floor = null): GameSceneWalkable | undefined {
  const { areas, walkable: base } = ground, here = (area: GroundArea) => area.blocked && area.on === floor?.id;
  if (!areas || (!floor && !areas.some(here))) return base;
  const active = new Set(activeGroundAreas(ground, ctx));
  const shut = areas.filter((area) => here(area) && active.has(area));
  if (!shut.length && !floor) return base;
  let saved = closed.get(areas);
  if (!saved || saved.base !== base) closed.set(areas, saved = { base, byKey: new Map() });
  const key = `${floor?.id ?? ""}|${areas.map((area) => (shut.includes(area) ? 1 : 0)).join("")}`;
  let walkable = saved.byKey.get(key);
  if (!walkable) {
    const { minX, maxX, minZ, maxZ } = ground, clearance = base?.clearance ? { clearance: base.clearance } : {};
    const whole: GameVec2[] = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]], holes = shut.map((area) => area.outline);
    walkable = floor ? { outline: floor.outline, holes, ...clearance } : { ...(base ?? { outline: whole }), holes: [...(base?.holes ?? []), ...holes] };
    saved.byKey.set(key, walkable);
  }
  return walkable;
}

const AROUND: readonly GameVec2[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * El paso que puede dar quien está en `position` (el centro de su cuerpo) sin salirse del suelo ni caerse de él: el que
 * pide, el mismo resbalando por el borde, o ninguno. Con relieve cuentan los desniveles y los puentes; sin él es
 * `stepInsideWalkable`.
 */
export function stepOnGround(ground: GameSceneGround, position: GameVec3, step: GameVec2, ctx?: ConditionContext): GameVec2 {
  const areas = activeGroundAreas(ground, ctx), base = activeWalkable(ground, ctx), at: GameVec2 = [position[0], position[2]];
  if (!hasRelief(areas)) return base ? stepInsideWalkable(at, step, base) : step;
  const floor = floorAt(areas, at[0], at[1], position[1] - ground.y - BODY_REST_HEIGHT), rise = floorRiseAt(areas, floor, at[0], at[1]);
  const floors = ([null, ...areas.filter((area) => area.bridge)] as Floor[]).map((f) => ({ floor: f, walkable: f ? activeWalkable(ground, ctx, f) : base }));
  const stands = (p: GameVec2) => floors.some(({ floor: f, walkable }) =>
    (walkable === undefined || isInsideWalkable(p, walkable)) && Math.abs(floorRiseAt(areas, f, p[0], p[1]) - rise) <= MAX_FLOOR_STEP);
  const clearance = base?.clearance ?? WALKABLE_CLEARANCE;
  const fits = (p: GameVec2) => AROUND.every(([x, z]) => stands([p[0] + x * clearance[0], p[1] + z * clearance[1]]));
  const free = fits(at), allowed = ([x, z]: GameVec2) => (free ? fits : stands)([at[0] + x, at[1] + z]);
  if (allowed(step)) return step;
  const slides: GameVec2[] = [[step[0], 0], [0, step[1]]], edges = floor ? activeWalkable(ground, ctx, floor) : base;
  for (const { a, b } of edges ? walkableEdges(edges) : []) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    if (dx === 0 || dz === 0) continue;
    const along = (step[0] * dx + step[1] * dz) / (dx * dx + dz * dz);
    slides.push([dx * along, dz * along]);
  }
  const progress = ([x, z]: GameVec2) => x * step[0] + z * step[1];
  return slides.filter((s) => progress(s) > 0).sort((a, b) => progress(b) - progress(a)).find(allowed) ?? [0, 0];
}

/** Los puntos de una ruta por un piso, a su altura: `from[1]` es la de quien anda donde está. Sin relieve, los mismos. */
export function liftPath(from: GameVec3, points: GameVec3[], areas: readonly GroundArea[], floor: Floor = null): GameVec3[] {
  if (!hasRelief(areas)) return points;
  const base = from[1] - floorRiseAt(areas, floor, from[0], from[2]), out: GameVec3[] = [];
  let last = from;
  for (const point of points) {
    const parts = Math.max(1, Math.ceil(Math.hypot(point[0] - last[0], point[2] - last[2]) / RISE_STEP));
    for (let i = 1; i <= parts; i++) {
      const x = last[0] + ((point[0] - last[0]) * i) / parts, z = last[2] + ((point[2] - last[2]) * i) / parts;
      out.push([x, base + floorRiseAt(areas, floor, x, z), z]);
    }
    last = point;
  }
  return out;
}
