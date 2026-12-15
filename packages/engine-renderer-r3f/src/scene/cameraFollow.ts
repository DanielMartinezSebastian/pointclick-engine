import { Euler, Vector3 } from "three";
import {
  planeParallaxShift,
  type GameScene,
  type GameVec2,
  type GameVec3,
  type ScenePlane,
} from "@pointclick-engine/engine-core";

import { CAMERA_POSITION, CAMERA_ROTATION } from "./cameraConstants";

/** Vector "arriba" de la camara fija, en mundo (la camara esta inclinada `CAMERA_ROTATION`). */
export const CAMERA_UP: GameVec3 = (() => {
  const v = new Vector3(0, 1, 0).applyEuler(new Euler(...CAMERA_ROTATION));
  return [v.x, v.y, v.z];
})();

// Desplazamiento de la camara de este frame respecto a `CAMERA_POSITION`, en unidades de la vista
// (derecha, arriba). Lo escribe el controlador de camara y lo leen los planos y lo que va en ellos.
let followOffset: GameVec2 = [0, 0];

export function getCameraFollowOffset(): GameVec2 {
  return followOffset;
}

export function setCameraFollowOffset(offset: GameVec2): void {
  followOffset = offset;
}

/** Un desplazamiento en la vista (derecha, arriba) llevado a mundo. Puro. */
export function viewToWorld(shift: GameVec2): GameVec3 {
  return [shift[0], CAMERA_UP[1] * shift[1], CAMERA_UP[2] * shift[1]];
}

/** Donde esta `point` en la vista respecto a la camara en reposo (derecha desde `centerX`, arriba). Puro. */
export function worldToView(point: GameVec3, centerX: number): GameVec2 {
  const up =
    (point[0] - CAMERA_POSITION[0]) * CAMERA_UP[0] +
    (point[1] - CAMERA_POSITION[1]) * CAMERA_UP[1] +
    (point[2] - CAMERA_POSITION[2]) * CAMERA_UP[2];
  return [point[0] - centerX, up];
}

/**
 * Desplazamiento en mundo de lo que pertenece al plano `planeId` (hotspots, zonas, items), con la
 * camara desplazada `offset`: el `planeParallaxShift` de su `depth` llevado a mundo. Sin plano (o
 * si no existe), [0, 0, 0]. Puro.
 */
export function planeWorldOffset(
  planes: readonly ScenePlane[] | undefined,
  planeId: string | undefined,
  offset: GameVec2,
): GameVec3 {
  if (!planeId) return [0, 0, 0];
  const plane = planes?.find((p) => p.id === planeId);
  if (!plane) return [0, 0, 0];
  return viewToWorld(planeParallaxShift(plane.depth, offset));
}

/** Orden de pintado de un actor (jugador, NPC, item) con los pies en `z`: su z si la escena ordena por los pies. */
export function actorRenderOrder(scene: Pick<GameScene, "planes">, z: number): number {
  return scene.planes?.some((p) => p.baseZ !== undefined) ? z : 0;
}

/** Orden de pintado justo encima del fondo (-100) para los planos de detras sin `baseZ`. */
const BEHIND_ORDER = -99.6;
/** Orden de pintado de los planos de delante sin `baseZ`: sobre todo salvo los bocadillos (20000). */
const FRONT_ORDER = 10000;

/**
 * Orden de pintado de un plano (indice `index` en la escena), en el mismo eje que
 * `actorRenderOrder`: con `baseZ`, un poco antes que un actor en esa z (el actor en la linea
 * queda delante); sin el, justo encima del fondo o encima de todo. Puro.
 */
export function planeRenderOrder(plane: ScenePlane, index: number): number {
  if (plane.baseZ !== undefined) return plane.baseZ - 0.001;
  return plane.depth > 0 ? FRONT_ORDER + index : BEHIND_ORDER + index / 1000;
}
