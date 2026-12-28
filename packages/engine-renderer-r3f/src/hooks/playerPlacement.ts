import type { GameScene, GameVec3 } from "@pointclick-engine/engine-core";

import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";

/** Por que el runtime recoloca al jugador. */
export type PlayerResetReason = "initial-mount" | "scene-change" | "respawn";

/** Ultimo reset aplicado: escena y `respawnSignal` de entonces. */
export type PlayerResetMark = { sceneId: string; respawnSignal: number };

/**
 * Por que recolocar al jugador al correr el efecto de reset, o `null` si no hay que hacerlo: con
 * la misma escena y el mismo `respawnSignal` el efecto solo se ha vuelto a conectar (un Suspense
 * oculto el arbol y lo ha vuelto a mostrar) y el jugador debe quedarse donde esta. Pura, sin React.
 */
export function resolvePlayerResetReason(
  previous: PlayerResetMark | null,
  sceneId: string,
  respawnSignal: number,
): PlayerResetReason | null {
  if (!previous) return "initial-mount";
  if (previous.sceneId !== sceneId) return "scene-change";
  if (previous.respawnSignal !== respawnSignal) return "respawn";
  return null;
}

/**
 * Donde recolocar al jugador. Pura, sin React.
 * - Montaje inicial y cambio de escena: donde el store tiene al jugador al entrar (el `spawnPosition` de la
 *   transicion o del `scene:set`, la posicion de la partida cargada, o el `playerSpawn` si no habia ninguna).
 * - Respawn: el `playerSpawn` de la escena.
 */
export function resolvePlayerResetPosition(
  reason: PlayerResetReason,
  scenePlayerSpawn: GameVec3,
  sceneEntryPosition: GameVec3 | null,
): GameVec3 {
  const source = reason !== "respawn" && sceneEntryPosition ? sceneEntryPosition : scenePlayerSpawn;
  return [source[0], source[1], source[2]];
}

/** Margen entre el centro del jugador y el borde del suelo. */
export const PLAYER_BOUND_MARGIN = 1.55;
/** Margen (unidades de mundo) entre los pies del jugador y el borde inferior de la vista. */
const VIEW_BOTTOM_MARGIN = 0.6;

/**
 * Mayor z en la que los pies (a la altura `groundY`) siguen dentro de la vista de la camara
 * fija: ortografica, de alto `WORLD_VIEW_HEIGHT`, en `CAMERA_POSITION` girada `CAMERA_ROTATION`.
 */
export function maxVisibleGroundZ(groundY: number): number {
  const angle = CAMERA_ROTATION[0];
  const [, camY, camZ] = CAMERA_POSITION;
  // Altura en pantalla de (y, z): (y - camY)·cos(a) + (z - camZ)·sin(a); el borde inferior es -alto/2.
  const bottom = -WORLD_VIEW_HEIGHT / 2 + VIEW_BOTTOM_MARGIN;
  return camZ + (bottom - (groundY - camY) * Math.cos(angle)) / Math.sin(angle);
}

/**
 * Zona en la que puede estar el centro del jugador: el suelo menos un margen, y por delante
 * nunca mas alla del borde inferior de la vista fija (`inView`). Pura, sin React.
 */
export function computePlayableBounds(ground: GameScene["ground"], inView = true) {
  const minX = ground.minX + PLAYER_BOUND_MARGIN;
  const maxX = ground.maxX - PLAYER_BOUND_MARGIN;
  const minZ = ground.minZ + PLAYER_BOUND_MARGIN;
  const maxZ = Math.min(ground.maxZ - PLAYER_BOUND_MARGIN, inView ? maxVisibleGroundZ(ground.y) : Infinity);

  return {
    minX: Math.min(minX, maxX),
    maxX: Math.max(minX, maxX),
    minZ: Math.min(minZ, maxZ),
    maxZ: Math.max(minZ, maxZ),
  };
}
