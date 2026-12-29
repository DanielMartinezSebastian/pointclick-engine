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
}
