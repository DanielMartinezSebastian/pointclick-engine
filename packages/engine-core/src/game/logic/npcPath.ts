import { activeWalls } from './walls';
import { findPath } from './pathfinding/findPath';
import type { ConditionContext } from '../narrative/conditions';
import type { GameScene, GameSceneGround, GameVec3 } from '../types';

/** Mismos obstáculos y margen de paso que el jugador, sin atajos en línea recta. */
export function planNpcPath(scene: GameScene, context: ConditionContext, from: GameVec3, target: GameVec3, stopAt: number, ground: GameSceneGround = scene.ground, padding = 0.7): GameVec3[] {
  const path = findPath({
    start: { x: from[0], z: from[2] }, goal: { x: target[0], z: target[2] },
    bounds: ground, walls: [...activeWalls(scene.walls, context)],
    interactions: scene.interactions, walkable: ground.walkable, walkablePadding: padding,
  });
  if (!path) return [];
  const points: GameVec3[] = path.map((p) => [p.x, from[1], p.z]);
  // Recorta el radio de seguimiento desde el final de la ruta, nunca a través de un obstáculo.
  let remaining = stopAt;
  while (points.length && remaining > 0) {
    const end = points.at(-1)!;
    const before = points.length > 1 ? points.at(-2)! : from;
    const length = Math.hypot(end[0] - before[0], end[2] - before[2]);
    if (length <= remaining) { points.pop(); remaining -= length; }
    else {
      points[points.length - 1] = [end[0] + (before[0] - end[0]) * remaining / length, from[1], end[2] + (before[2] - end[2]) * remaining / length];
      break;
    }
  }
  return points;
}
