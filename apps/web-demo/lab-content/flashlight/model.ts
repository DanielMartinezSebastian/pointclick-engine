import { type GameVec3, type NpcFacing, type SceneDepthScale } from "@pointclick-engine/engine-core";
import { characterHeightAt, facingToDirection } from "@pointclick-engine/engine-core/advanced";

export type Quality = "low" | "medium" | "high";
export type Point = readonly [number, number];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Medidas relativas al plano de David (alto 2×scale, pies a body.y−0.95). */
export function handPose(body: GameVec3, facing: NpcFacing, depth: SceneDepthScale) {
  const scale = characterHeightAt(depth, body[2]) / 2;
  const axis = facingToDirection(facing);
  const x = { north: -0.31, south: 0.31, east: 0.29, west: -0.29 }[facing];
  const hand: GameVec3 = [body[0] + x * scale, body[1] - 0.95 + scale * 0.82, body[2]];
  const tip: GameVec3 = [hand[0] + axis[0] * scale * 0.55, hand[1], hand[2] + axis[2] * scale * 0.55];
  return { hand, tip, axis, scale, order: body[2] + (facing === "north" ? -0.002 : 0.002) };
}

/** Muestras de un pequeño disco óptico, en píxeles de pantalla. */
export function aperture(quality: Quality): Point[] {
  if (quality === "low") return [];
  const n = quality === "high" ? 16 : 8;
  return [[0, 0], ...Array.from({ length: n }, (_, i): Point => [Math.cos(i * Math.PI * 2 / n) * 7, Math.sin(i * Math.PI * 2 / n) * 7])];
}

/** Lee el alfa de la textura real. UV fuera de la imagen no puede tapar la fuente. */
export function textureAlpha(data: ArrayLike<number>, width: number, height: number, u: number, v: number): number {
  if (u < 0 || u > 1 || v < 0 || v > 1 || !width || !height) return 0;
  const x = Math.min(width - 1, Math.floor(u * width));
  const y = Math.min(height - 1, Math.floor((1 - v) * height));
  return (data[(y * width + x) * 4 + 3] ?? 0) / 255;
}

/** Transparencias superpuestas: una muestra puede pasar por un hueco de ambos objetos. */
export function transmission(alphas: readonly number[]) { return alphas.reduce((pass, alpha) => pass * (1 - clamp(alpha)), 1); }
export function coverage(samples: readonly number[]) { return samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 0; }
export function fadeVisibility(current: number, target: number, dt: number) { return current + (clamp(target) - current) * (1 - Math.exp(-Math.max(0, dt) / 0.12)); }

export function flareStrength(quality: Quality, enabled: boolean, intensity: number, alignment = 1) {
  return enabled && quality !== "low" ? Math.min(1.5, Math.max(0, intensity)) * (quality === "medium" ? 0.7 : 1) * smooth(0.84, 0.99, alignment) : 0;
}
export function frameVisibility([x, y]: Point, z: number) {
  return z < -1 || z > 1 ? 0 : smooth(-0.02, 0.06, Math.min(x, y, 1 - x, 1 - y));
}
export function ghosts(source: Point): Point[] {
  return [0, 0.55, 1.05, 1.5].map((t): Point => [source[0] + (0.5 - source[0]) * t, source[1] + (0.5 - source[1]) * t]);
}
