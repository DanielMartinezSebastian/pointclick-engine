import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";

// The fixed camera comes from the core (`DEFAULT_SCENE_CAMERA`): these names stay for the public API.

/** Visible height of the world (units) with the fixed orthographic camera. */
export const WORLD_VIEW_HEIGHT = DEFAULT_SCENE_CAMERA.viewHeight;

/** Position of the game's default OrthographicCamera. */
export const CAMERA_POSITION: [number, number, number] = [...DEFAULT_SCENE_CAMERA.position];

/** Rotation (Euler XYZ) of the game's default OrthographicCamera. */
export const CAMERA_ROTATION: [number, number, number] = [DEFAULT_SCENE_CAMERA.tilt, 0, 0];
