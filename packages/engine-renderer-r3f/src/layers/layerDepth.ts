/** Reference framing: 16 × 9 world units at a camera distance of 20. */
export const LAYER_CAMERA_DISTANCE = 20;
export const LAYER_VIEW_HEIGHT = 9;
export const LAYER_VIEW_WIDTH = 16;
export const LAYER_CAMERA_FOV = 2 * Math.atan(LAYER_VIEW_HEIGHT / (2 * LAYER_CAMERA_DISTANCE)) * 180 / Math.PI;

export type LayerRect = [number, number, number, number];
export type LayerProjection = "perspective" | "orthographic";

export interface DepthLayer {
  id: string;
  label: string;
  image: string;
  /** Image placement in the reference framing, origin at the top left. */
  rect: LayerRect;
  /** Distance from the reference camera; smaller values are closer. */
  distance: number;
  color: string;
}

export interface DepthLayerState {
  visible: boolean;
  distance: number;
  opacity: number;
  blur: number;
}

export interface LayerViewSettings {
  projection: LayerProjection;
  depth: number;
  panX: number;
  panY: number;
  dolly: number;
  zoom: number;
  yaw: number;
  pitch: number;
  roll: number;
  pointer: boolean;
  travel: boolean;
  focus: number;
  aperture: number;
  outlines: boolean;
  exploded: boolean;
  occlusion: boolean;
  actorX: number;
  actorWalk: boolean;
  quality: "low" | "medium" | "high";
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Collapse to a flat composition at strength 0, or exaggerate the separation above 1. */
export function effectiveLayerDistance(distance: number, strength: number): number {
  return Math.max(5, LAYER_CAMERA_DISTANCE + (distance - LAYER_CAMERA_DISTANCE) * clamp(strength, 0, 1.5));
}

/**
 * Preserve the authored framing at rest. In perspective the reference image size is
 * compensated once using the authored distance; moving a layer then changes its apparent size.
 */
export function layerPlacement(layer: DepthLayer, state: DepthLayerState, view: LayerViewSettings) {
  const compensation = view.projection === "perspective"
    ? effectiveLayerDistance(layer.distance, view.depth) / LAYER_CAMERA_DISTANCE : 1;
  const [x, y, w, h] = layer.rect;
  return {
    x: (x + w / 2 - 0.5) * LAYER_VIEW_WIDTH * compensation,
    y: (0.5 - y - h / 2) * LAYER_VIEW_HEIGHT * compensation,
    z: LAYER_CAMERA_DISTANCE - effectiveLayerDistance(state.distance, view.depth),
    width: w * LAYER_VIEW_WIDTH * compensation,
    height: h * LAYER_VIEW_HEIGHT * compensation,
  };
}

/** Orthographic cameras need authored layer offsets to reproduce translational parallax. */
export function orthographicParallax(pan: number, distance: number): number {
  return pan * (1 - LAYER_CAMERA_DISTANCE / Math.max(3, distance));
}

/** Artist-controlled circle of confusion, in pixels at 1080p; this is not physical lens DOF. */
export function layerFocusBlur(distance: number, focus: number, aperture: number, manual = 0): number {
  const difference = Math.abs(1 / Math.max(3, distance) - 1 / Math.max(3, focus));
  return clamp(Math.max(0, aperture) * difference * 210 + Math.max(0, manual), 0, 32);
}

/** Painter order gives transparent cutouts correct occlusion without a painted depth map. */
export function layerPaintOrder(distance: number, actor: boolean, occlusion: boolean): number {
  return actor && !occlusion ? 1000 : -distance;
}
