import type { GameSceneWall } from "../types";
import { evaluateCondition, type ConditionContext } from "../narrative/conditions";

/** Walls that exist now: those whose `when` holds (without `when`, always). If no wall has a `when`, it returns the same array. Pure. */
export function activeWalls(walls: readonly GameSceneWall[], ctx: ConditionContext): readonly GameSceneWall[] {
  if (!walls.some((wall) => wall.when !== undefined)) return walls;
  return walls.filter((wall) => evaluateCondition(wall.when, ctx));
}
