// Maquetacion de la aventura: posiciones escritas en pixeles del fondo (1920x1080) y pasadas a
// coordenadas de mundo con la camara fija del motor (`sceneProjection` del core, 21.00a): el fondo
// ocupa la vista entera. Con un suelo de 34 unidades de ancho centrado en x = 0, la camara no se
// desplaza en horizontal y un pixel del fondo cae siempre en el mismo punto de la pantalla.
import { characterHeightAt, sceneProjection, type GameSceneWalkable, type GameSceneWall, type GameVec2, type SceneDepthScale } from "@pointclick-engine/engine-core";

type Vec3 = [number, number, number];

const PROJECTION = sceneProjection();
const COS = PROJECTION.cos;
const [BG_WIDTH, BG_HEIGHT] = PROJECTION.camera.frame;
/** Unidades de mundo por pixel del fondo (igual en x y en y). */
export const UNIT = PROJECTION.unit;

/** Altura del suelo de todas las escenas. */
export const GROUND_Y = -2.5;
/** Los pies del jugador: la cara superior del colisionador del suelo. */
const FEET_Y = GROUND_Y + 0.2;
/** Centro del cuerpo con los pies en el suelo (convencion de `playerSpawn` y de los NPCs). */
export const BODY_Y = GROUND_Y + 1.15;
/** Altura de un item colocado en el suelo. */
const ITEM_Y = GROUND_Y + 0.85;

/** Margen entre el centro del jugador y el borde del suelo (`PLAYER_BOUND_MARGIN` del renderer). */
const PLAYER_MARGIN = 1.55;

const round = (n: number) => Math.round(n * 100) / 100;
const viewX = PROJECTION.viewX;
/** Altura del punto que se ve en la fila `by` del fondo, a la profundidad `z`. */
const heightAt = PROJECTION.heightAt;

/** z del punto del suelo (a la altura `y`) que se ve en la fila `by` del fondo. */
export const floorZ = (by: number, y = FEET_Y) => round(PROJECTION.floorZ(by, y));

/**
 * Suelo de 34 unidades centrado en x = 0 (la camara no se desplaza). Los pies del jugador
 * llegan hasta la fila `backBy` del fondo (la linea donde el suelo toca la pared).
 */
export const groundBehind = (backBy: number) => ({
  minX: -17,
  maxX: 17,
  minZ: round(floorZ(backBy) - PLAYER_MARGIN),
  maxZ: 40,
  y: GROUND_Y,
});

/** Un punto del suelo, en pixeles del fondo. */
export type BgPoint = [bx: number, by: number];

/**
 * Zona transitable fiel al dibujo (20.12): el contorno del suelo por donde pueden ir los pies,
 * trazado en pixeles del fondo, y los agujeros (muebles, rocas sueltas). Como el suelo es un plano,
 * la proyeccion conserva los poligonos.
 */
export function walkArea(outline: BgPoint[], holes: BgPoint[][] = []): GameSceneWalkable {
  const toFloor = ([bx, by]: BgPoint): GameVec2 => [round(viewX(bx)), floorZ(by)];
  return { outline: outline.map(toFloor), ...(holes.length ? { holes: holes.map((hole) => hole.map(toFloor)) } : {}) };
}

/**
 * Suelo con zona transitable: el rectangulo de siempre (`groundBehind` en la fila mas alta del
 * contorno) y el poligono. Ver `walkArea`.
 */
export const groundWalk = (outline: BgPoint[], holes: BgPoint[][] = []) => ({
  ...groundBehind(Math.min(...outline.map(([, by]) => by))),
  walkable: walkArea(outline, holes),
});

/** Poligono en pixeles del fondo -> coordenadas normalizadas del encuadre (mascaras de planos). */
export const bgPolygon = (points: BgPoint[]): GameVec2[] => points.map(([bx, by]) => [bx / BG_WIDTH, by / BG_HEIGHT]);

/** Punto con los pies en el pixel (bx, by) del fondo: posicion de jugador, NPC o spawn. */
export const standAt = (bx: number, by: number): Vec3 => [round(viewX(bx)), BODY_Y, floorZ(by)];

/** NPC subido a algo: pies en el pixel (bx, by), a la profundidad del suelo en la fila `baseBy`. */
export function standOn(bx: number, by: number, baseBy: number): Vec3 {
  const z = floorZ(baseBy);
  return [round(viewX(bx)), round(heightAt(by, z) + 0.95), z];
}

/** Item colocado en el suelo en el pixel (bx, by). */
export const itemAt = (bx: number, by: number): Vec3 => [round(viewX(bx)), ITEM_Y, floorZ(by, ITEM_Y)];

/**
 * Caja de click que tapa el rectangulo (bx0, by0)-(bx1, by1) del fondo, a la profundidad del
 * suelo en la fila `baseBy` (donde el objeto toca el suelo o la pared del fondo).
 */
export function boxOver(bx0: number, by0: number, bx1: number, by1: number, baseBy: number, depth = 0.5) {
  const z = floorZ(baseBy);
  return {
    position: [round(viewX((bx0 + bx1) / 2)), round(heightAt((by0 + by1) / 2, z)), z] as Vec3,
    halfSize: [round(((bx1 - bx0) / 2) * UNIT), round(((by1 - by0) / 2) * UNIT / COS), depth] as Vec3,
  };
}

/** Zona del suelo bajo el rectangulo (bx0, by0)-(bx1, by1): transiciones. */
export function floorZone(bx0: number, by0: number, bx1: number, by1: number, height = 2.5) {
  const z0 = floorZ(by0);
  const z1 = floorZ(by1);
  return {
    position: [round(viewX((bx0 + bx1) / 2)), BODY_Y, round((z0 + z1) / 2)] as Vec3,
    halfSize: [round(((bx1 - bx0) / 2) * UNIT), height, round(Math.abs(z1 - z0) / 2)] as Vec3,
  };
}

/** Muro invisible sobre el suelo bajo el rectangulo (bx0, by0)-(bx1, by1): muebles y obstaculos. */
export function floorBlock(bx0: number, by0: number, bx1: number, by1: number): GameSceneWall {
  const zone = floorZone(bx0, by0, bx1, by1, 2);
  return { position: [zone.position[0], GROUND_Y + 2, zone.position[2]], rotationY: 0, halfSize: zone.halfSize };
}

/**
 * Altura de mundo de un sprite que mide `px` pixeles del fondo. El sprite esta de pie y la camara
 * lo ve inclinada (`sceneProjection`), asi que en pantalla se acorta por el coseno.
 */
const spriteHeight = (px: number) => round((px * UNIT) / COS);

/**
 * `depthScale` de una escena a partir de dos filas del fondo: David mide `far.px` pixeles con los
 * pies en la fila `far.by` y `near.px` con los pies en `near.by`. `maxPx` es el tope opcional.
 */
export function depthScaleRows(far: { by: number; px: number }, near: { by: number; px: number }, maxPx?: number) {
  return {
    far: { z: floorZ(far.by), height: spriteHeight(far.px) },
    near: { z: floorZ(near.by), height: spriteHeight(near.px) },
    ...(maxPx === undefined ? {} : { maxHeight: spriteHeight(maxPx) }),
  };
}

/**
 * Caja de click de un NPC de tamano por defecto en `position` que cubre su sprite de los pies
 * (`y - 0.95`) a la cabeza con la escala de la escena. La caja por defecto del motor cubre un
 * sprite de 5.8 de alto, que con `depthScale` puede quedarse corta o sobrar.
 */
export function npcClickBox(depthScale: SceneDepthScale, position: Vec3) {
  const height = characterHeightAt(depthScale, position[2]);
  return {
    halfSize: [round((1.1 * height) / 5.8), round(height / 2), 0.5] as Vec3,
    offset: [0, round(height / 2 - 0.95), 0] as Vec3,
  };
}

/**
 * Punto de mundo que se ve en el pixel (bx, by) del fondo a la profundidad del suelo en la fila
 * `baseBy`: la posición de una luz pintada (la misma proyección que /lab/scene-tuner).
 */
export const lightAt = (bx: number, by: number, baseBy: number): Vec3 => {
  const z = floorZ(baseBy);
  return [round(viewX(bx)), round(heightAt(by, z)), z];
};

/** Tamaño en mundo de una luz de área que tapa `w` x `h` píxeles del fondo (rectángulo vertical). */
export const areaSize = (w: number, h: number): [number, number] => [round(w * UNIT), round((h * UNIT) / COS)];

/** Pixel del fondo -> punto de la pantalla de 1280x720 del smoke. */
export const screenOf = (bx: number, by: number): [number, number] => [Math.round((bx * 2) / 3), Math.round((by * 2) / 3)];
