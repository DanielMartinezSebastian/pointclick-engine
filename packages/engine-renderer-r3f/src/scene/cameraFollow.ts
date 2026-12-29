import { Euler, Vector3 } from "three";
import {
  type ConditionContext,
  type GameScene,
  type GameVec2,
  type GameVec3,
  type SceneLight,
  type ScenePlane,
} from "@pointclick-engine/engine-core";
import { scoped, planeEmittedLights, planeParallaxShift, visiblePlanes } from "@pointclick-engine/engine-core/advanced";

import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "./cameraConstants";

/** Vector "arriba" de la camara fija, en mundo (la camara esta inclinada `CAMERA_ROTATION`). */
export const CAMERA_UP: GameVec3 = (() => {
  const v = new Vector3(0, 1, 0).applyEuler(new Euler(...CAMERA_ROTATION));
  return [v.x, v.y, v.z];
})();

// Desplazamiento de la camara de este frame respecto a `CAMERA_POSITION`, en unidades de la vista
// (derecha, arriba). Lo escribe el controlador de camara y lo leen los planos y lo que va en ellos.
const followOffset = scoped<GameVec2>(() => [0, 0]);

export function getCameraFollowOffset(): GameVec2 {
  return followOffset.get();
}

export function setCameraFollowOffset(offset: GameVec2): void {
  followOffset.set(offset);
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

/** Dirección de la mirada de la cámara fija, en mundo. */
const CAMERA_DIR: GameVec3 = (() => {
  const v = new Vector3(0, 0, -1).applyEuler(new Euler(...CAMERA_ROTATION));
  return [v.x, v.y, v.z];
})();
/** Distancia del plano del fondo a la cámara (`SceneBackgroundPlane`). */
const BACKGROUND_DISTANCE = 10;
/** Ancho y alto del fondo en mundo (1920×1080 a `WORLD_VIEW_HEIGHT`). */
const BACKGROUND_SIZE: GameVec2 = [WORLD_VIEW_HEIGHT * (16 / 9), WORLD_VIEW_HEIGHT];

/**
 * Punto del mundo que se ve en el punto normalizado `point` de un plano (origen arriba a la
 * izquierda), a la profundidad del plano (`baseZ`, o el fondo del suelo `ground.minZ`), con el
 * desplazamiento de parallax del plano. Lo que se pinte o ilumine en ese punto del plano cae
 * ahí: es el `mapToWorld` de `planeEmittedLights`. Puro.
 */
export function planePointToWorld(
  plane: ScenePlane,
  point: GameVec2,
  ground: Pick<GameScene["ground"], "minX" | "maxX" | "minZ">,
  offset: GameVec2,
): GameVec3 {
  const centerX = (ground.minX + ground.maxX) / 2;
  // `point` va en coordenadas de la imagen del plano: `rect` la sitúa en el encuadre.
  const [rx, ry, rw, rh] = plane.rect ?? [0, 0, 1, 1];
  const right = (rx + point[0] * rw - 0.5) * BACKGROUND_SIZE[0];
  const up = (0.5 - (ry + point[1] * rh)) * BACKGROUND_SIZE[1];
  const p0: GameVec3 = [
    centerX + right,
    CAMERA_POSITION[1] + CAMERA_DIR[1] * BACKGROUND_DISTANCE + CAMERA_UP[1] * up,
    CAMERA_POSITION[2] + CAMERA_DIR[2] * BACKGROUND_DISTANCE + CAMERA_UP[2] * up,
  ];
  // Mismo punto de la pantalla (cámara ortográfica) a la profundidad del plano.
  const t = ((plane.baseZ ?? ground.minZ) - p0[2]) / CAMERA_DIR[2];
  const shift = viewToWorld(planeParallaxShift(plane.depth, offset));
  return [p0[0] + CAMERA_DIR[0] * t + shift[0], p0[1] + CAMERA_DIR[1] * t + shift[1], p0[2] + CAMERA_DIR[2] * t + shift[2]];
}

/**
 * Luces que emiten los planos vivos visibles de la escena en `timeMs` (`planeEmittedLights`), en
 * mundo y con el desplazamiento de su plano. Sin planos vivos, `[]`. Puro.
 */
export function sceneEmittedLights(
  scene: Pick<GameScene, "planes" | "ground">,
  ctx: ConditionContext,
  timeMs: number,
  offset: GameVec2,
): SceneLight[] {
  if (!scene.planes?.some((p) => p.living?.emit)) return [];
  return visiblePlanes(scene.planes, ctx)
    .filter((plane) => plane.living?.emit)
    .flatMap((plane) => planeEmittedLights(plane, timeMs, (p) => planePointToWorld(plane, p, scene.ground, offset)));
}

/** Orden de pintado de un actor (jugador, NPC, item) con los pies en `z`: su z si la escena ordena por los pies. */
export function actorRenderOrder(scene: Pick<GameScene, "planes" | "sprites">, z: number): number {
  return scene.planes?.some((p) => p.baseZ !== undefined) || scene.sprites?.some((s) => s.baseZ !== undefined) ? z : 0;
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
