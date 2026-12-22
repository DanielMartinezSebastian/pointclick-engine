import type { GameSceneWalkable, GameSceneWall, GameVec2, GameVec3, SceneDepthScale } from "../types";
import { characterHeightAt } from "./depthScale";
import { DEFAULT_SCENE_CAMERA, sceneProjection, type SceneCamera } from "./sceneProjection";

/** Un punto del fondo de referencia, en píxeles (origen arriba a la izquierda). */
export type BgPoint = [bx: number, by: number];

export interface SceneAuthoringOptions {
  camera?: SceneCamera;
  /** Altura del suelo (la del colisionador; los pies quedan 0.2 por encima). Por defecto -2.5. */
  groundY?: number;
  /** Margen entre el centro del jugador y el borde del suelo (`PLAYER_BOUND_MARGIN` del renderer). */
  playerMargin?: number;
  /** Medio ancho del suelo centrado en x = 0, y su borde de delante. */
  groundHalfWidth?: number;
  nearZ?: number;
}

/**
 * Kit de autor (21.00b): escribir una escena en píxeles del fondo y obtener mundo. Convenciones de la Y:
 * los pies están 0.2 por encima de `groundY`; `playerSpawn` y los NPCs usan el centro del cuerpo (+1.15
 * sobre `groundY`); los ítems del suelo, +0.85. Los valores se redondean a centésimas (contenido legible).
 * Puro.
 */
export function sceneAuthoring(options: SceneAuthoringOptions = {}) {
  const projection = sceneProjection(options.camera ?? DEFAULT_SCENE_CAMERA);
  const GROUND_Y = options.groundY ?? -2.5;
  const FEET_Y = GROUND_Y + 0.2, BODY_Y = GROUND_Y + 1.15, ITEM_Y = GROUND_Y + 0.85;
  /** Del pie al centro del cuerpo (BODY_Y - FEET_Y, escrito tal cual para no arrastrar errores de coma flotante). */
  const BODY_ABOVE_FEET = 0.95;
  const PLAYER_MARGIN = options.playerMargin ?? 1.55, HALF_WIDTH = options.groundHalfWidth ?? 17, NEAR_Z = options.nearZ ?? 40;
  const UNIT = projection.unit, COS = projection.cos;
  const [BG_WIDTH, BG_HEIGHT] = projection.camera.frame;
  const round = (n: number) => Math.round(n * 100) / 100;
  const { viewX, heightAt } = projection;

  /** z del punto del suelo (a la altura `y`, por defecto los pies) que se ve en la fila `by`. */
  const floorZ = (by: number, y = FEET_Y) => round(projection.floorZ(by, y));
  /** Suelo centrado en x = 0 cuyos pies llegan hasta la fila `backBy` (donde el suelo toca la pared). */
  const groundBehind = (backBy: number) => ({ minX: -HALF_WIDTH, maxX: HALF_WIDTH, minZ: round(floorZ(backBy) - PLAYER_MARGIN), maxZ: NEAR_Z, y: GROUND_Y });
  /** Zona transitable trazada en píxeles: contorno y agujeros (el suelo es un plano, se conservan los polígonos). */
  const walkArea = (outline: BgPoint[], holes: BgPoint[][] = []): GameSceneWalkable => {
    const toFloor = ([bx, by]: BgPoint): GameVec2 => [round(viewX(bx)), floorZ(by)];
    return { outline: outline.map(toFloor), ...(holes.length ? { holes: holes.map((hole) => hole.map(toFloor)) } : {}) };
  };
  /** El suelo de `groundBehind` (en la fila más alta del contorno) con su zona transitable. */
  const groundWalk = (outline: BgPoint[], holes: BgPoint[][] = []) => ({
    ...groundBehind(Math.min(...outline.map(([, by]) => by))), walkable: walkArea(outline, holes),
  });
  /** Polígono en píxeles -> encuadre normalizado (máscaras, siluetas, paredes de sombra). */
  const bgPolygon = (points: BgPoint[]): GameVec2[] => points.map(([bx, by]) => [bx / BG_WIDTH, by / BG_HEIGHT]);
  /** Pies en el píxel (bx, by): jugador, NPC o llegada (centro del cuerpo). */
  const standAt = (bx: number, by: number): GameVec3 => [round(viewX(bx)), BODY_Y, floorZ(by)];
  /** Subido a algo: pies en (bx, by) a la profundidad del suelo en la fila `baseBy`. */
  const standOn = (bx: number, by: number, baseBy: number): GameVec3 => {
    const z = floorZ(baseBy);
    return [round(viewX(bx)), round(heightAt(by, z) + BODY_ABOVE_FEET), z];
  };
  /** Ítem en el suelo en el píxel (bx, by). */
  const itemAt = (bx: number, by: number): GameVec3 => [round(viewX(bx)), ITEM_Y, floorZ(by, ITEM_Y)];
  /** Caja de clic que tapa el rectángulo de píxeles, a la profundidad del suelo en la fila `baseBy`. */
  const boxOver = (bx0: number, by0: number, bx1: number, by1: number, baseBy: number, depth = 0.5) => {
    const z = floorZ(baseBy);
    return {
      position: [round(viewX((bx0 + bx1) / 2)), round(heightAt((by0 + by1) / 2, z)), z] as GameVec3,
      halfSize: [round(((bx1 - bx0) / 2) * UNIT), round(((by1 - by0) / 2) * UNIT / COS), depth] as GameVec3,
    };
  };
  /** Zona del suelo bajo el rectángulo de píxeles (salidas). */
  const floorZone = (bx0: number, by0: number, bx1: number, by1: number, height = 2.5) => {
    const z0 = floorZ(by0), z1 = floorZ(by1);
    return {
      position: [round(viewX((bx0 + bx1) / 2)), BODY_Y, round((z0 + z1) / 2)] as GameVec3,
      halfSize: [round(((bx1 - bx0) / 2) * UNIT), height, round(Math.abs(z1 - z0) / 2)] as GameVec3,
    };
  };
  /** Muro invisible sobre el suelo bajo el rectángulo de píxeles (muebles, obstáculos). */
  const floorBlock = (bx0: number, by0: number, bx1: number, by1: number): GameSceneWall => {
    const zone = floorZone(bx0, by0, bx1, by1, 2);
    return { position: [zone.position[0], GROUND_Y + 2, zone.position[2]], rotationY: 0, halfSize: zone.halfSize };
  };
  /** Altura de mundo de un sprite de pie que mide `px` píxeles del fondo. */
  const spriteHeight = (px: number) => round((px * UNIT) / COS);
  /** `depthScale` a partir de lo que mide el personaje en dos filas del fondo (y un tope opcional). */
  const depthScaleRows = (far: { by: number; px: number }, near: { by: number; px: number }, maxPx?: number): SceneDepthScale => ({
    far: { z: floorZ(far.by), height: spriteHeight(far.px) },
    near: { z: floorZ(near.by), height: spriteHeight(near.px) },
    ...(maxPx === undefined ? {} : { maxHeight: spriteHeight(maxPx) }),
  });
  /** Caja de clic de un NPC de tamaño por defecto que cubre su sprite con la escala de la escena. */
  const npcClickBox = (depthScale: SceneDepthScale, position: GameVec3) => {
    const h = characterHeightAt(depthScale, position[2]);
    return { halfSize: [round((1.1 * h) / 5.8), round(h / 2), 0.5] as GameVec3, offset: [0, round(h / 2 - BODY_ABOVE_FEET), 0] as GameVec3 };
  };
  /** Punto que se ve en el píxel (bx, by) a la profundidad del suelo en la fila `baseBy` (una luz pintada). */
  const lightAt = (bx: number, by: number, baseBy: number): GameVec3 => {
    const z = floorZ(baseBy);
    return [round(viewX(bx)), round(heightAt(by, z)), z];
  };
  /** Tamaño en mundo de una luz de área que tapa `w` x `h` píxeles (rectángulo vertical). */
  const areaSize = (w: number, h: number): [number, number] => [round(w * UNIT), round((h * UNIT) / COS)];

  return { projection, UNIT, GROUND_Y, FEET_Y, BODY_Y, ITEM_Y, floorZ, groundBehind, walkArea, groundWalk, bgPolygon, standAt, standOn,
    itemAt, boxOver, floorZone, floorBlock, spriteHeight, depthScaleRows, npcClickBox, lightAt, areaSize };
}
export type SceneAuthoring = ReturnType<typeof sceneAuthoring>;
