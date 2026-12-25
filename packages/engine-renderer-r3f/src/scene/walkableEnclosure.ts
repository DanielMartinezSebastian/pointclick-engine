import { distanceToWalkableEdge, isInsideWalkable, type GameSceneWalkable, type GameVec3 } from "@pointclick-engine/engine-core";

/** Algo menos que la distancia a la que el borde frena al jugador (media anchura de su colisionador más la del borde). */
const CONTACT = 0.6;

/**
 * Si los bordes de la zona transitable deben ser sólidos. Un guion puede dejar al jugador fuera (un umbral, un
 * ascensor) o pegado al borde: ahí lo encerrarían al otro lado o lo empujarían, así que se abren hasta que se separe.
 */
export function walkableEdgesSolid(position: GameVec3, walkable: GameSceneWalkable): boolean {
  const point: [number, number] = [position[0], position[2]];
  return isInsideWalkable(point, walkable) && distanceToWalkableEdge(point, walkable) >= CONTACT;
}
