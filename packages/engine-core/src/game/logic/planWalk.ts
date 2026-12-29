import type { ConditionContext } from "../narrative/conditions";
import type { GameSceneGround, GameSceneInteraction, GameSceneWall, GameVec2, GameVec3, GroundArea } from "../types";
import { activeGroundAreas, activeWalkable, BODY_REST_HEIGHT, floorAt, floorRiseAt, hasRelief, isInGroundArea, liftPath, MAX_FLOOR_STEP, type Floor } from "./groundAreas";
import { findPath } from "./pathfinding/findPath";
import { isInsideWalkable } from "./walkable";

export interface WalkPlanOptions {
  ground: GameSceneGround;
  /** Middle of the body. Its height says which storey it is on, and which it goes to. */
  from: GameVec3;
  to: GameVec3;
  /** Those that exist now (`activeWalls`). */
  walls: readonly GameSceneWall[];
  interactions: GameSceneInteraction[];
  /** How far they can get; by default, the whole floor. */
  bounds?: Pick<GameSceneGround, "minX" | "maxX" | "minZ" | "maxZ">;
  /** Clearance from the edges (see `findPath`). */
  padding?: number;
  context?: ConditionContext;
}

/** How often the edge of a bridge is looked at, and how far to each side. */
const PROBE = 0.25, ASIDE = 0.2;
/** On a bridge they walk closer to the edge: it tends to be narrow. */
const BRIDGE_PADDING = 0.3;
/** A wall above the head or below the feet does not block the way on a bridge. */
const BODY_HEIGHT = 1.9;

/** A place that leads from one storey to another. */
type Portal = { sides: [{ floor: Floor; at: GameVec2 }, { floor: Floor; at: GameVec2 }] };

/** Where bridges are climbed: the stretches of their edge that are level with another storey. */
function findPortals(ground: GameSceneGround, areas: readonly GroundArea[], context?: ConditionContext): Portal[] {
  const bridges = areas.filter((area) => area.bridge), portals: Portal[] = [], base = activeWalkable(ground, context);
  const stands = (floor: Floor, [x, z]: GameVec2) => {
    if (floor) return isInsideWalkable([x, z], activeWalkable(ground, context, floor)!);
    return base ? isInsideWalkable([x, z], base) : x >= ground.minX && x <= ground.maxX && z >= ground.minZ && z <= ground.maxZ;
  };
  for (const [i, bridge] of bridges.entries()) for (const other of [null, ...bridges.slice(i + 1)] as Floor[]) {
    bridge.outline.forEach((a, k) => {
      const b = bridge.outline[(k + 1) % bridge.outline.length]!, length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length === 0) return;
      const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length, middle: GameVec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const out = isInGroundArea(bridge, middle[0] - uz * 1e-3, middle[1] + ux * 1e-3) ? -1 : 1;
      let run: Portal[] = [];
      const close = () => { if (run.length) portals.push(run[run.length >> 1]!); run = []; };
      for (let t = PROBE / 2; t < length; t += PROBE) {
        const x = a[0] + ux * t, z = a[1] + uz * t, side = (s: number): GameVec2 => [x - uz * s * ASIDE, z + ux * s * ASIDE], inside = side(-out), outside = side(out);
        const level = Math.abs(floorRiseAt(areas, bridge, ...inside) - floorRiseAt(areas, other, ...outside)) <= MAX_FLOOR_STEP;
        if (level && stands(bridge, inside) && stands(other, outside)) run.push({ sides: [{ floor: bridge, at: inside }, { floor: other, at: outside }] });
        else close();
      }
      close();
    });
  }
  return portals;
}

type Stop = { floor: Floor; at: GameVec2; cost: number; before: Stop | null; crossed: [GameVec2, GameVec2] | null };

/** The passages from storey to storey for the shortest way from one place to another, or `null` if there is none. */
function findCrossings(portals: Portal[], start: Stop, floor: Floor, goal: GameVec2): Stop | null {
  const far = (a: GameVec2, b: GameVec2) => Math.hypot(a[0] - b[0], a[1] - b[1]), open = [start], seen = new Set<string>();
  let best: Stop | null = null, least = Infinity;
  while (open.length) {
    const stop = open.splice(open.reduce((low, s, i) => (s.cost < open[low]!.cost ? i : low), 0), 1)[0]!;
    if (stop.cost >= least) break;
    if (stop.floor === floor) { const total = stop.cost + far(stop.at, goal); if (total < least) { least = total; best = stop; } }
    portals.forEach(({ sides }, i) => sides.forEach((near, k) => {
      if (near.floor !== stop.floor || seen.has(`${i}.${k}`)) return;
      seen.add(`${i}.${k}`);
      const other = sides[1 - k]!;
      open.push({ floor: other.floor, at: other.at, cost: stop.cost + far(stop.at, near.at), before: stop, crossed: [near.at, other.at] });
    }));
  }
  return best;
}

/**
 * The route of someone walking, at the height of the floor: around walls, closed areas and drops, and looking for a way up to a bridge. If they
 * cannot get there, as close as possible on their own storey; `null` if there is nowhere to move.
 */
export function planWalk({ ground, from, to, walls, interactions, bounds = ground, padding, context }: WalkPlanOptions): GameVec3[] | null {
  const areas = activeGroundAreas(ground, context), relief = hasRelief(areas), onBase = (x: number, z: number) => floorRiseAt(areas, null, x, z);
  const leg = (floor: Floor, start: GameVec3, goal: GameVec2): GameVec3[] | null => {
    const walkable = activeWalkable(ground, context, floor), feet = start[1] - 0.95;
    const path = floor
      ? findPath({
          start: { x: start[0], z: start[2] }, goal: { x: goal[0], z: goal[1] }, walkable, walkablePadding: Math.min(padding ?? BRIDGE_PADDING, BRIDGE_PADDING), interactions: [],
          bounds: { minX: Math.min(...floor.outline.map(([x]) => x)), maxX: Math.max(...floor.outline.map(([x]) => x)), minZ: Math.min(...floor.outline.map(([, z]) => z)), maxZ: Math.max(...floor.outline.map(([, z]) => z)) },
          walls: walls.filter(({ position: [, y], halfSize: [, half] }) => y + half > feet && y - half < feet + BODY_HEIGHT),
        })
      : findPath({ start: { x: start[0], z: start[2] }, goal: { x: goal[0], z: goal[1] }, bounds, walls: [...walls], interactions, walkable, ...(padding === undefined ? {} : { walkablePadding: padding }), ...(relief ? { riseAt: onBase } : {}) });
    return path && liftPath(start, path.map((p) => [p.x, start[1], p.z]), areas, floor);
  };
  const rest = ground.y + BODY_REST_HEIGHT, bridged = areas.some((area) => area.bridge);
  const floor = bridged ? floorAt(areas, from[0], from[2], from[1] - rest) : null, end = bridged ? floorAt(areas, to[0], to[2], to[1] - rest) : null, goal: GameVec2 = [to[0], to[2]];
  if (floor === end) return leg(floor, from, goal);

  let stop = findCrossings(findPortals(ground, areas, context), { floor, at: [from[0], from[2]], cost: 0, before: null, crossed: null }, end, goal);
  if (!stop) return leg(floor, from, goal);
  const stops: Stop[] = [];
  for (; stop?.crossed; stop = stop.before) stops.unshift(stop);
  const route: GameVec3[] = [];
  let at = from, on = floor;
  for (const { floor: next, crossed } of stops) {
    const [near, over] = crossed!, base = at[1] - floorRiseAt(areas, on, at[0], at[2]);
    route.push(...(leg(on, at, near) ?? []), [near[0], base + floorRiseAt(areas, on, ...near), near[1]], [over[0], base + floorRiseAt(areas, next, ...over), over[1]]);
    at = route.at(-1)!;
    on = next;
  }
  return [...route, ...(leg(on, at, goal) ?? [])];
}
