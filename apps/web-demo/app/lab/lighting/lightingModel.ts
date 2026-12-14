import { facingToDirection, type NpcFacing, type SceneLight } from "@pointclick-engine/engine-core";

// Coordenadas de una mesa 2D de 16 × 9: arriba en pantalla equivale a norte (-z).
// Este laboratorio no usa la geometría ni los guardados de la aventura.
export const BACKGROUNDS = [
  { id: "room", label: "Habitación" },
  { id: "town", label: "Pueblo" },
  { id: "backlog", label: "Mazmorra del backlog" },
  { id: "engine", label: "Sala del motor" },
  { id: "heap", label: "Volcán del heap" },
] as const;

export const DEFAULT_SETTINGS = {
  ambient: 0.08,
  flashlight: true,
  lamp: true,
  intensity: 1.4,
  radius: 7,
  angle: 65,
  softness: 0.4,
  color: "#fff1d0",
  original: false,
};

export type LightingSettings = typeof DEFAULT_SETTINGS;
export type Pose = { x: number; y: number; facing: NpcFacing };
export const INITIAL_POSE: Pose = { x: 0, y: -2.6, facing: "east" };
export const AMBIENT_COLOR = "#b5cbeb";
export const DARK_TINT = [0.025, 0.035, 0.065] as const;

export function lightsForPose(settings: LightingSettings, pose: Pose): SceneLight[] {
  const lights: SceneLight[] = [];
  if (settings.flashlight) lights.push({
    id: "flashlight", kind: "spot", position: [pose.x, 0, -pose.y],
    direction: facingToDirection(pose.facing), color: settings.color,
    intensity: settings.intensity, radius: settings.radius,
    angle: settings.angle * Math.PI / 180, softness: settings.softness,
  });
  if (settings.lamp) lights.push({
    id: "lamp", kind: "point", position: [-4.3, 0, -0.5],
    color: "#ffc376", intensity: 1.2, radius: 4.5,
  });
  return lights;
}

export function clampPosition(x: number, y: number) {
  return { x: Math.max(-7.3, Math.min(7.3, x)), y: Math.max(-4, Math.min(-0.9, y)) };
}
