import type { GameSceneGround, GameSceneWalkable, GameVec2, GameVec3, GroundArea } from "../types";
import { evaluateCondition, getConditionContext, type ConditionContext } from "../narrative/conditions";
import { pointInPolygon } from "./planes";
import { isInsideWalkable, stepInsideWalkable, walkableEdges, WALKABLE_CLEARANCE } from "./walkable";

const NONE: readonly GroundArea[] = [];
/** How finely a stretch of route is cut to follow the relief. */
const RISE_STEP = 0.5;
/** The most that is climbed or descended in one step: a bigger drop stops them. */
export const MAX_FLOOR_STEP = 0.6;
/** From the floor (`ground.y`) to the middle of the body of someone standing. */
export const BODY_REST_HEIGHT = 1.15;

/** Areas of the floor that exist now: those whose `when` holds. Without a context, that of the current game. */
export function activeGroundAreas(ground: Pick<GameSceneGround, "areas">, ctx?: ConditionContext): readonly GroundArea[] {
  const { areas } = ground;
  if (!areas?.length) return NONE;
  if (!areas.some((area) => area.when !== undefined)) return areas;
  const context = ctx ?? getConditionContext();
  return areas.filter((area) => evaluateCondition(area.when, context));
}

export const isInGroundArea = (area: GroundArea, x: number, z: number): boolean => pointInPolygon([x, z], area.outline);
/** Whether there is anything not level with `ground.y`. */
export const hasRelief = (areas: readonly GroundArea[]): boolean => areas.some((area) => area.height !== undefined);

/** How much the floor rises at a point of an area (asked inside or outside its outline). */
export function areaHeightAt({ height }: GroundArea, x: number, z: number): number {
  if (height === undefined || typeof height === "number") return height ?? 0;
  const { from, to, heights } = height, dx = to[0] - from[0], dz = to[1] - from[1], lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / lengthSq)) : 0;
  return heights[0] + (heights[1] - heights[0]) * t;
}

/** A storey: the floor of the scene (`null`) or a bridge over it. */
export type Floor = GroundArea | null;

/** How much a storey rises above `ground.y` at that point. On the floor, the last area with height that contains it decides; without any, 0. */
export function floorRiseAt(areas: readonly GroundArea[], floor: Floor, x: number, z: number): number {
  if (floor) return areaHeightAt(floor, x, z);
  for (let i = areas.length - 1; i >= 0; i--) {
    const area = areas[i]!;
    if (area.height !== undefined && !area.bridge && isInGroundArea(area, x, z)) return areaHeightAt(area, x, z);
  }
  return 0;
}

/** Which storey someone with their feet at `rise` above `ground.y` is on: the closest of those at that point. */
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

/**
 * How much the floor rises above `ground.y` at that point. Where there is a bridge, the storey closest to `near`; without `near`, what is underneath.
 */
export function groundRiseAt(areas: readonly GroundArea[], x: number, z: number, near?: number): number {
  return floorRiseAt(areas, near === undefined ? null : floorAt(areas, x, z, near), x, z);
}

type Closed = { base: GameSceneWalkable | undefined; byKey: Map<string, GameSceneWalkable> };
/** By list of areas: the same result is the same object, and `findPath` does not build its grid again. */
const closed = new WeakMap<readonly GroundArea[], Closed>();

/** Where a storey can be walked now: the floor (`ground.walkable`) or a bridge, with its `blocked` areas as holes. */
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
 * The step that whoever is at `position` (the middle of the body) can take without leaving the floor or falling off it: the one asked for, the same
 * one sliding along the edge, or none. With relief, drops and bridges count; without it, it is `stepInsideWalkable`.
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

/** The points of a route through a storey, at its height: `from[1]` is that of whoever walks, where they are. Without relief, the same ones. */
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
