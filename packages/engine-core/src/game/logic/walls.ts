import type { GameSceneWall } from "../types";
import { evaluateCondition, type ConditionContext } from "../narrative/conditions";

/**
 * Muros que existen ahora: los que cumplen su `when` (sin `when`, siempre). Sin ningún muro con
 * `when` devuelve el mismo array. Puro.
 */
export function activeWalls(walls: readonly GameSceneWall[], ctx: ConditionContext): readonly GameSceneWall[] {
  if (!walls.some((wall) => wall.when !== undefined)) return walls;
  return walls.filter((wall) => evaluateCondition(wall.when, ctx));
}
