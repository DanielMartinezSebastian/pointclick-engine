import type { GameSceneGround, GameSceneWalkable, GameVec2, GameVec3, GroundArea } from "../types";
import { evaluateCondition, getConditionContext, type ConditionContext } from "../narrative/conditions";
import { pointInPolygon } from "./planes";

const NONE: readonly GroundArea[] = [];
/** Cada cuánto se parte un tramo de ruta para seguir el relieve. */
const RISE_STEP = 0.5;

/** Zonas del suelo que existen ahora: las que cumplen su `when`. Sin contexto, el del juego en marcha. */
export function activeGroundAreas(ground: Pick<GameSceneGround, "areas">, ctx?: ConditionContext): readonly GroundArea[] {
  const { areas } = ground;
  if (!areas?.length) return NONE;
  if (!areas.some((area) => area.when !== undefined)) return areas;
  const context = ctx ?? getConditionContext();
  return areas.filter((area) => evaluateCondition(area.when, context));
}

export const isInGroundArea = (area: GroundArea, x: number, z: number): boolean => pointInPolygon([x, z], area.outline);

/** Lo que sube el suelo en un punto de una zona (se pregunte dentro o fuera de su contorno). */
export function areaHeightAt({ height }: GroundArea, x: number, z: number): number {
  if (height === undefined || typeof height === "number") return height ?? 0;
  const { from, to, heights } = height, dx = to[0] - from[0], dz = to[1] - from[1], lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / lengthSq)) : 0;
  return heights[0] + (heights[1] - heights[0]) * t;
}

/** Lo que sube el suelo sobre `ground.y` en ese punto: manda la última zona con altura que lo contiene; sin ninguna, 0. */
export function groundRiseAt(areas: readonly GroundArea[], x: number, z: number): number {
  for (let i = areas.length - 1; i >= 0; i--) {
    const area = areas[i]!;
    if (area.height !== undefined && isInGroundArea(area, x, z)) return areaHeightAt(area, x, z);
  }
  return 0;
}

type Closed = { base: GameSceneWalkable | undefined; byKey: Map<string, GameSceneWalkable> };
/** Por lista de zonas: el mismo resultado es el mismo objeto, y `findPath` no rehace su rejilla. */
const closed = new WeakMap<readonly GroundArea[], Closed>();

/** Por dónde se puede andar ahora: `ground.walkable` con las zonas `blocked` como agujeros. */
export function activeWalkable(ground: Omit<GameSceneGround, "y">, ctx?: ConditionContext): GameSceneWalkable | undefined {
  const { areas, walkable: base } = ground;
  if (!areas?.some((area) => area.blocked)) return base;
  const active = new Set(activeGroundAreas(ground, ctx));
  const shut = areas.filter((area) => area.blocked && active.has(area));
  if (!shut.length) return base;
  let saved = closed.get(areas);
  if (!saved || saved.base !== base) closed.set(areas, saved = { base, byKey: new Map() });
  const key = areas.map((area) => (shut.includes(area) ? 1 : 0)).join("");
  let walkable = saved.byKey.get(key);
  if (!walkable) {
    const { minX, maxX, minZ, maxZ } = ground;
    const whole: GameVec2[] = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
    walkable = { ...(base ?? { outline: whole }), holes: [...(base?.holes ?? []), ...shut.map((area) => area.outline)] };
    saved.byKey.set(key, walkable);
  }
  return walkable;
}

/** Los puntos de una ruta a la altura del suelo: `from[1]` es la de quien anda donde está. Sin relieve, los mismos. */
export function liftPath(from: GameVec3, points: GameVec3[], areas: readonly GroundArea[]): GameVec3[] {
  if (!areas.some((area) => area.height !== undefined)) return points;
  const base = from[1] - groundRiseAt(areas, from[0], from[2]), out: GameVec3[] = [];
  let last = from;
  for (const point of points) {
    const parts = Math.max(1, Math.ceil(Math.hypot(point[0] - last[0], point[2] - last[2]) / RISE_STEP));
    for (let i = 1; i <= parts; i++) {
      const x = last[0] + ((point[0] - last[0]) * i) / parts, z = last[2] + ((point[2] - last[2]) * i) / parts;
      out.push([x, base + groundRiseAt(areas, x, z), z]);
    }
    last = point;
  }
  return out;
}
