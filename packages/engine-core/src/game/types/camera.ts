import type { GameVec3 } from "./vectors";

/** Blur radii in px at 1080p for the layered focus. */
/** Blur radii of the layered focus, in px at 1080p (0 = sharp). */
export interface FocusRadii {
  /** The background and the background `overlays`. */
  background?: number;
  /** The `overlays` with `layer: "foreground"`. */
  foreground?: number;
  /** Player, NPCs and placed items. */
  sprites?: number;
}

export interface SceneCameraFocusLayers extends FocusRadii {
  mode: "layers";
}

/**
 * A camera in perspective, for a scene with volume: where it is and where it looks. Without it, the fixed one, that is made for painted backgrounds.
 */
export interface SceneCameraView {
  position: GameVec3;
  target: GameVec3;
  /** In (0, 180): how much it takes in from top to bottom, in degrees. 42 by default. */
  fov?: number;
  /** It goes with the player, without turning: how far at most from its place, across (x) and in depth (z), in world units. Without it, it does not move. */
  follow?: { x?: number; z?: number; /** >= 0. Seconds it takes, more or less. 0.35 by default. */ smoothing?: number };
}

export interface SceneCameraEffects {
  vignette?: number;
  grain?: number;
  chromaticAberration?: number;
  focus?: SceneCameraFocusLayers;
}

/**
 * Camera following (ADR-0015): the camera moves smoothly towards the player, at most `x` units across and `y` up or down (on the plane of the view).
 * Without it, a fixed camera.
 */
export interface SceneCameraFollow {
  /** >= 0. Furthest it moves across, in world units. 0 by default. */
  x?: number;
  /** >= 0. Furthest it moves up or down, in world units. 0 by default. */
  y?: number;
  /** >= 0. Time constant of the smoothing, in seconds (0 = none). 0.35 by default. */
  smoothing?: number;
}

export interface SceneCameraConfig {
  effects?: SceneCameraEffects;
  follow?: SceneCameraFollow;
  /** In perspective, for a scene with volume. `follow` is then that of the view. */
  view?: SceneCameraView;
}
