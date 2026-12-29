import type { GameVec2, GameVec3, ScenePlane, SceneLight, ShadowWall } from "../types";
import { pointInPolygon } from "./planes";

// Shadows cast by planes (ADR-0017). A plane with `castShadow` is an upright occluder on its floor line (`baseZ`): a point does not get the light of
// a source if the segment between the two crosses that plane through an opaque part of the piece. Pure formulas: the shader of the renderer does the
// same per pixel.

/** How the camera sees the frame: a tilted orthographic camera, and the scene on the plane of the background. */
export interface ShadowView {
  /** Height and z of the camera, and its tilt in x (radians, -0.24 for example). */
  cameraY: number;
  cameraZ: number;
  tilt: number;
  /** Width and height of the frame in the world, and its centre in x. */
  width: number;
  height: number;
  centerX: number;
  /** Height of the floor (the feet), and z of the back wall and of the front edge. */
  floorY: number;
  farZ: number;
  nearZ: number;
}

/** An occluder ready to compute: its floor line, its frame and its alpha. */
export interface ShadowOccluder {
  id: string;
  z: number;
  /** Where its image goes in the frame ([x, y, width, height], origin at the top left). */
  rect: readonly [number, number, number, number];
  /** Alpha (0..1) of the piece in the UV of its image (origin at the top left). */
  alphaAt: (uv: GameVec2) => number;
  strength: number;
  softness: number;
  /** Only these lights; without it, all of them. */
  lights?: readonly string[];
}

export const DEFAULT_SHADOW_STRENGTH = 0.85;
export const DEFAULT_SHADOW_SOFTNESS = 0.01;
/** Occluders per scene that the shader paints (ADR-0017: a small N, in uniforms). */
export const MAX_SHADOW_OCCLUDERS = 4;

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Shadow options of a plane (with their defaults), or `null` if it casts none. */
export function castShadowOptions(plane: Pick<ScenePlane, "castShadow" | "baseZ">): { strength: number; softness: number; lights?: string[]; silhouette?: GameVec2[] } | null {
  if (!plane.castShadow || plane.baseZ === undefined) return null;
  const o = plane.castShadow === true ? {} : plane.castShadow;
  return {
    strength: clamp(o.strength ?? DEFAULT_SHADOW_STRENGTH, 0, 1),
    softness: Math.max(0, o.softness ?? DEFAULT_SHADOW_SOFTNESS),
    ...(o.lights ? { lights: o.lights } : {}),
    ...(o.silhouette ? { silhouette: o.silhouette } : {}),
  };
}

/** The planes of the scene that cast a shadow, in order (`MAX_SHADOW_OCCLUDERS` at most). */
export function shadowCasters(planes: readonly ScenePlane[] | undefined): ScenePlane[] {
  return (planes ?? []).filter((p) => castShadowOptions(p) !== null).slice(0, MAX_SHADOW_OCCLUDERS);
}

/** Point of the world -> frame (normalised, origin at the top left), with the camera at rest. */
export function worldToFrame(point: GameVec3, view: ShadowView): GameVec2 {
  const viewY = (point[1] - view.cameraY) * Math.cos(view.tilt) + (point[2] - view.cameraZ) * Math.sin(view.tilt);
  return [(point[0] - view.centerX) / view.width + 0.5, 0.5 - viewY / view.height];
}

/**
 * The point of the world seen at a pixel of the background's frame: the floor, if it falls between the back wall and the front edge; if not, the back
 * wall (at `farZ`) or the edge (`nearZ`).
 */
export function frameToReceiver(frame: GameVec2, view: ShadowView): GameVec3 {
  const cos = Math.cos(view.tilt);
  const sin = Math.sin(view.tilt);
  const viewY = (0.5 - frame[1]) * view.height;
  const groundZ = view.cameraZ + (viewY - (view.floorY - view.cameraY) * cos) / sin;
  const z = clamp(groundZ, view.farZ, view.nearZ);
  return [(frame[0] - 0.5) * view.width + view.centerX, view.cameraY + (viewY - (z - view.cameraZ) * sin) / cos, z];
}

/** A wall ready to compute: its mask and its foot line, sorted by x. */
export interface CompiledShadowWall {
  id: string;
  mask: readonly GameVec2[];
  base: readonly GameVec2[];
}

/** Sorts the foot line of each wall by x (`receiverAt` goes along it by x). Pure. */
export function compileShadowWalls(walls: readonly ShadowWall[] | undefined): CompiledShadowWall[] {
  return (walls ?? []).map((wall) => ({ id: wall.id, mask: wall.mask, base: [...wall.base].sort((a, b) => a[0] - b[0]) }));
}

/** The row of the frame (y) of the foot line at column `x`: interpolated, and flat beyond its ends. */
export function wallBaseRow(base: readonly GameVec2[], x: number): number {
  const first = base[0];
  const last = base[base.length - 1];
  if (!first || !last) return 1;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < base.length; i++) {
    const a = base[i - 1]!;
    const b = base[i]!;
    if (x <= b[0]) return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return last[1];
}

/**
 * The point of the world seen at a pixel of a wall: the foot is the point of the foot line on the same column (it gives `x` and `z` as for the floor)
 * and the height comes from how far the pixel rises above the foot in the image (the wall is upright at the `z` of the foot). A pixel below the foot
 * is floor. The back wall is the case of a level foot line on the row of `farZ`.
 */
export function frameToWallReceiver(frame: GameVec2, wall: CompiledShadowWall, view: ShadowView): GameVec3 {
  const footRow = wallBaseRow(wall.base, frame[0]);
  if (frame[1] >= footRow) return frameToReceiver(frame, view);
  const foot = frameToReceiver([frame[0], footRow], view);
  const cos = Math.cos(view.tilt);
  const sin = Math.sin(view.tilt);
  const viewY = (0.5 - frame[1]) * view.height;
  return [foot[0], view.cameraY + (viewY - (foot[2] - view.cameraZ) * sin) / cos, foot[2]];
}

/** `frameToReceiver`, but a pixel inside the mask of a wall belongs to that wall. */
export function receiverAt(frame: GameVec2, walls: readonly CompiledShadowWall[], view: ShadowView): GameVec3 {
  for (const wall of walls) {
    if (pointInPolygon(frame, wall.mask)) return frameToWallReceiver(frame, wall, view);
  }
  return frameToReceiver(frame, view);
}

/** Where the segment from light to receiver crosses the upright plane `z`, or `null` if it does not cross it between the two. */
export function occluderCrossing(light: GameVec3, receiver: GameVec3, z: number): GameVec3 | null {
  const dz = receiver[2] - light[2];
  if (Math.abs(dz) < 1e-8) return null;
  const t = (z - light[2]) / dz;
  if (!(t > 0 && t < 1)) return null;
  return [light[0] + (receiver[0] - light[0]) * t, light[1] + (receiver[1] - light[1]) * t, z];
}

/** Point of the frame -> UV of the image in `rect`, or `null` if it falls outside. */
export function frameToPlaneUv(frame: GameVec2, rect: readonly [number, number, number, number]): GameVec2 | null {
  const u = (frame[0] - rect[0]) / rect[2];
  const v = (frame[1] - rect[1]) / rect[3];
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
}

/**
 * How much light of `light` reaches `receiver` (0..1): the product, for each occluder in the way, of `1 - strength * alpha` at the point where the
 * ray crosses the piece. With `softness`, the alpha is the average of five samples (the centre and four at that distance in UV): a soft edge.
 */
export function lightTransmission(
  light: Pick<SceneLight, "id" | "position" | "castShadows">,
  receiver: GameVec3,
  occluders: readonly ShadowOccluder[],
  view: ShadowView,
): number {
  // Nothing covers a light without shadows (`castShadows: false`).
  if (light.castShadows === false) return 1;
  let transmission = 1;
  for (const occluder of occluders) {
    if (occluder.lights && !occluder.lights.includes(light.id)) continue;
    const crossing = occluderCrossing(light.position, receiver, occluder.z);
    if (!crossing) continue;
    const uv = frameToPlaneUv(worldToFrame(crossing, view), occluder.rect);
    if (!uv) continue;
    const s = occluder.softness;
    const taps: GameVec2[] = s > 0
      ? [uv, [uv[0] + s, uv[1]], [uv[0] - s, uv[1]], [uv[0], uv[1] + s], [uv[0], uv[1] - s]]
      : [uv];
    const alpha = taps.reduce((sum, t) => sum + occluder.alphaAt([clamp(t[0], 0, 1), clamp(t[1], 0, 1)]), 0) / taps.length;
    transmission *= 1 - occluder.strength * clamp(alpha, 0, 1);
  }
  return transmission;
}

/** Average of `lightTransmission` over several points (the body of a sprite): partial shadow. */
export function averageTransmission(
  light: Pick<SceneLight, "id" | "position" | "castShadows">,
  receivers: readonly GameVec3[],
  occluders: readonly ShadowOccluder[],
  view: ShadowView,
): number {
  if (!receivers.length || !occluders.length) return 1;
  return receivers.reduce((sum, r) => sum + lightTransmission(light, r, occluders, view), 0) / receivers.length;
}
