export type View = { angle: number; elevation: number; span: number; light: number };
export type ChangeView = (update: (current: View) => Partial<View>) => void;
export const VIEW_LIMITS = {
  angle: { min: 0, max: 359, step: 1 }, elevation: { min: -60, max: 80, step: 1 },
  span: { min: 1.8, max: 8, step: .1 }, light: { min: -180, max: 180, step: 1 },
};
export const VIEW_FIELDS = [
  { key: "angle", label: "Dirección", unit: "°" }, { key: "elevation", label: "Elevación", unit: "°" },
  { key: "span", label: "Encuadre", unit: "" }, { key: "light", label: "Luz", unit: "°" },
] as const;
export const wrapAngle = (angle: number) => ((Math.round(angle) % 360) + 360) % 360;
export function clampView(key: keyof View, value: number) {
  const { min, max } = VIEW_LIMITS[key];
  return Math.max(min, Math.min(max, key === "span" ? Math.round(value * 10) / 10 : Math.round(value)));
}
