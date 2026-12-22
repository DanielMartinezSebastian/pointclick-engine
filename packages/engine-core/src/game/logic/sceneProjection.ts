import type { GameVec2, GameVec3 } from "../types";

/**
 * La cámara fija de una escena (21.00a): ortográfica, en `position`, inclinada `tilt` radianes en x, con
 * `viewHeight` unidades de mundo de alto visibles y el fondo de referencia de `frame` píxeles ocupando la
 * vista entera. Es la única definición del motor: renderer, contenido y herramientas la leen de aquí.
 */
export interface SceneCamera {
  position: GameVec3;
  tilt: number;
  viewHeight: number;
  frame: GameVec2;
}

export const DEFAULT_SCENE_CAMERA: SceneCamera = { position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [1920, 1080] };

/**
 * Conversiones entre píxeles del fondo (origen arriba a la izquierda) y mundo para una cámara. `offset` es
 * el desplazamiento de la cámara respecto a su reposo en sus ejes derecha/arriba (seguimiento del jugador).
 */
export interface SceneProjection {
  camera: SceneCamera;
  /** Unidades de mundo por píxel del fondo (igual en x y en y). */
  unit: number;
  /** Ancho visible en mundo. */
  viewWidth: number;
  cos: number;
  sin: number;
  /** x de mundo de la columna `px` (con la cámara en reposo). */
  viewX(px: number): number;
  /** Coordenada vertical de la vista (hacia arriba, centrada) de la fila `py`. */
  viewY(py: number): number;
  /** z del punto a la altura `y` que se ve en la fila `row`. */
  floorZ(row: number, y: number): number;
  /** Fila en la que se ve el punto a la altura `y` y profundidad `z`. */
  floorRow(z: number, y: number): number;
  /** Altura del punto que se ve en la fila `row` a la profundidad `z`. */
  heightAt(row: number, z: number): number;
  /** Altura de mundo de algo vertical que mide `pixels` en el fondo (la inclinación lo acorta). */
  pixelsToHeight(pixels: number): number;
  heightToPixels(height: number): number;
  worldToPixel(point: GameVec3, offset?: GameVec2): GameVec2;
  pixelToWorld(pixel: GameVec2, z: number, offset?: GameVec2): GameVec3;
}

/** Pura. Las fórmulas son las de `adventure-content/layout.ts` (mismo orden de operaciones). */
export function sceneProjection(camera: SceneCamera = DEFAULT_SCENE_CAMERA): SceneProjection {
  const [cx, cy, cz] = camera.position;
  const [width, height] = camera.frame;
  const cos = Math.cos(camera.tilt), sin = Math.sin(camera.tilt), unit = camera.viewHeight / height;
  const viewX = (px: number) => (px - width / 2) * unit + cx;
  const viewY = (py: number) => (height / 2 - py) * unit;
  return {
    camera, unit, viewWidth: width * unit, cos, sin, viewX, viewY,
    floorZ: (row, y) => cz + (viewY(row) - (y - cy) * cos) / sin,
    floorRow: (z, y) => height / 2 - ((y - cy) * cos + (z - cz) * sin) / unit,
    heightAt: (row, z) => cy + (viewY(row) - (z - cz) * sin) / cos,
    pixelsToHeight: (pixels) => (pixels * unit) / cos,
    heightToPixels: (h) => (h * cos) / unit,
    worldToPixel: ([x, y, z], offset = [0, 0]) =>
      [width / 2 + (x - cx - offset[0]) / unit, height / 2 - ((y - cy) * cos + (z - cz) * sin - offset[1]) / unit],
    pixelToWorld: ([px, py], z, offset = [0, 0]) =>
      [(px - width / 2) * unit + cx + offset[0], cy + ((height / 2 - py) * unit + offset[1] - (z - cz) * sin) / cos, z],
  };
}
