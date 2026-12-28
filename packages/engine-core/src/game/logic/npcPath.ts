import { activeWalls } from './walls';
import { planWalk } from './planWalk';
import type { ConditionContext } from '../narrative/conditions';
import type { GameScene, GameSceneGround, GameVec3 } from '../types';

/** Mismos obstáculos y margen de paso que el jugador, sin atajos en línea recta. */
export function planNpcPath(scene: GameScene, context: ConditionContext, from: GameVec3, target: GameVec3, stopAt: number, ground: GameSceneGround = scene.ground, padding = 0.7): GameVec3[] {
  const points = planWalk({ ground, from, to: target, walls: activeWalls(scene.walls, context), interactions: scene.interactions, padding, context });
  if (!points) return [];
  // Recorta el radio de seguimiento desde el final de la ruta, nunca a través de un obstáculo.
  let remaining = stopAt;
  while (points.length && remaining > 0) {
    const end = points.at(-1)!;
    const before = points.length > 1 ? points.at(-2)! : from;
    const length = Math.hypot(end[0] - before[0], end[2] - before[2]);
    if (length <= remaining) { points.pop(); remaining -= length; }
    else {
      points[points.length - 1] = [end[0] + (before[0] - end[0]) * remaining / length, end[1] + (before[1] - end[1]) * remaining / length, end[2] + (before[2] - end[2]) * remaining / length];
      break;
    }
  }
  return points;
}

/**
 * Ruta de un paseo de guion: acaba justo en su destino aunque caiga fuera de la zona transitable (cruzar una puerta,
 * salir de cuadro). El último tramo va en línea recta desde el punto alcanzable más cercano.
 */
export function throughTo(path: GameVec3[], from: GameVec3, target: GameVec3): GameVec3[] {
  const end = path.at(-1) ?? from;
  return Math.hypot(end[0] - target[0], end[2] - target[2]) > 1e-3 ? [...path, [target[0], end[1], target[2]]] : path;
}
