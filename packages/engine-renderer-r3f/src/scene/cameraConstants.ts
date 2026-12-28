import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";

// La cámara fija sale del core (`DEFAULT_SCENE_CAMERA`, 21.00a): estos nombres se mantienen por la API pública.

/** Altura del mundo visible (unidades) con camara ortografica fija. */
export const WORLD_VIEW_HEIGHT = DEFAULT_SCENE_CAMERA.viewHeight;

/** Posicion de la OrthographicCamera por defecto del juego. */
export const CAMERA_POSITION: [number, number, number] = [...DEFAULT_SCENE_CAMERA.position];

/** Rotacion (Euler XYZ) de la OrthographicCamera por defecto del juego. */
export const CAMERA_ROTATION: [number, number, number] = [DEFAULT_SCENE_CAMERA.tilt, 0, 0];
