// Maquetacion de la aventura: posiciones escritas en pixeles del fondo (1920x1080) y pasadas a
// coordenadas de mundo con el kit de autor del motor (`sceneAuthoring` del core, 21.00b), que usa la
// camara fija (`sceneProjection`). Aqui solo queda lo propio de la demo.
import { sceneAuthoring } from "@pointclick-engine/engine-core";

export type { BgPoint } from "@pointclick-engine/engine-core";

export const {
  UNIT, GROUND_Y, BODY_Y, floorZ, groundBehind, walkArea, groundWalk, bgPolygon, standAt, standOn, itemAt,
  boxOver, floorZone, floorBlock, depthScaleRows, npcClickBox, lightAt, areaSize,
} = sceneAuthoring();

/** Pixel del fondo -> punto de la pantalla de 1280x720 del smoke. */
export const screenOf = (bx: number, by: number): [number, number] => [Math.round((bx * 2) / 3), Math.round((by * 2) / 3)];
