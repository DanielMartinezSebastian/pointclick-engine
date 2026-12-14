import type { DepthLayer, DepthLayerState, LayerViewSettings } from "@pointclick-engine/engine-renderer-r3f";

const ART = "/assets/lab/depth";
export const DEPTH_LAYERS: readonly DepthLayer[] = [
  { id: "outside", label: "Exterior", image: `${ART}/outside.svg`, rect: [-0.25, -0.25, 1.5, 1.5], distance: 30, color: "#829caf" },
  { id: "room", label: "Pared y suelo", image: `${ART}/room.svg`, rect: [-0.25, -0.25, 1.5, 1.5], distance: 24, color: "#72bfc2" },
  { id: "window", label: "Ventana", image: `${ART}/window.svg`, rect: [0, 0, 1, 1], distance: 23.5, color: "#82b1ab" },
  { id: "bed", label: "Cama", image: `${ART}/bed.svg`, rect: [0.48, 0.30, 0.49, 0.62], distance: 19, color: "#a4bca3" },
  { id: "david", label: "David", image: "/assets/sprites/david/david_idle.png", rect: [0.4675, 0.49, 0.065, 0.30], distance: 17, color: "#ead1a2" },
  { id: "rack", label: "Perchero", image: `${ART}/coat-rack.svg`, rect: [-0.055, 0.10, 0.27, 0.87], distance: 9.5, color: "#d79b77" },
  { id: "desk", label: "Escritorio", image: `${ART}/desk.svg`, rect: [0.60, 0.63, 0.57, 0.53], distance: 8, color: "#e9b86f" },
];

export const DEFAULT_VIEW: LayerViewSettings = {
  projection: "perspective", depth: 1, panX: 0, panY: 0, dolly: 0, zoom: 1,
  yaw: 0, pitch: 0, roll: 0, pointer: true, travel: false,
  focus: 17, aperture: 1.2, outlines: false, exploded: false, occlusion: true,
  actorX: 0.5, actorWalk: false, quality: "medium",
};

export function initialLayerStates(): Record<string, DepthLayerState> {
  return Object.fromEntries(DEPTH_LAYERS.map((layer) => [layer.id, {
    visible: true, distance: layer.distance, opacity: 1, blur: 0,
  }]));
}

export function depthPreset(name: "flat" | "depth" | "foreground" | "travel"): LayerViewSettings {
  if (name === "flat") return { ...DEFAULT_VIEW, projection: "orthographic", depth: 0, aperture: 0, pointer: false };
  if (name === "foreground") return { ...DEFAULT_VIEW, focus: 8, aperture: 2, panX: 0.3 };
  if (name === "travel") return { ...DEFAULT_VIEW, travel: true, pointer: false, aperture: 0.8 };
  return { ...DEFAULT_VIEW };
}
