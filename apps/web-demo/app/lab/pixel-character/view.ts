import type { CameraView } from "@pointclick-engine/engine-studio/pixel";

export type View = CameraView & { light: number };
export type ChangeView = (update: (current: View) => Partial<View>) => void;
export const VIEW_LIMITS = {
  angle: { min: 0, max: 359, step: 1 }, elevation: { min: -60, max: 80, step: 1 },
  span: { min: .05, max: 14, step: .05 }, light: { min: -180, max: 180, step: 1 },
};
export const VIEW_FIELDS = [
  { key: "angle", label: "Dirección", unit: "°" }, { key: "elevation", label: "Elevación", unit: "°" },
  { key: "span", label: "Encuadre", unit: "" }, { key: "light", label: "Luz", unit: "°" },
] as const;
export const wrapAngle = (angle: number) => ((Math.round(angle) % 360) + 360) % 360;
export const clampElevation = (value: number) => Math.max(VIEW_LIMITS.elevation.min, Math.min(VIEW_LIMITS.elevation.max, Math.round(value)));
