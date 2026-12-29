"use client";

import { useMemo, useState } from "react";
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, type Texture } from "three";
import {
  useSceneStore,
  type ConditionContext,
  type GameScene,
  type GameVec2,
  type GameVec3,
  type SceneLight,
  type ScenePlane,
  type CompiledShadowWall,
  type ShadowOccluder,
  type ShadowView,
  type ShadowWall,
} from "@pointclick-engine/engine-core";
import { scoped,
  castShadowOptions,
  compileShadowWalls,
  pointInPolygon,
  wallBaseRow,
  shadowCasters,
  visiblePlanes,
} from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

import { PackedTextureLoader } from "../scene/imagePacks";
import type { LightingQuality } from "./backgroundLights";
import type { SharedLightingUniforms } from "./lightingMaterial";
import { PLAYER_BOUND_MARGIN } from "../hooks/playerPlacement";
import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import { createPlaneMaskTexture } from "../scene/ScenePlanes";

// Shadows cast by the planes (ADR-0017) in the renderer: the textures of the occluders, their shared uniforms (read by the background, its layers and
// the planes) and the CPU occluders for the tint of the sprites. The formulas are those of the core (`lightTransmission`).

const FULL_FRAME: [number, number, number, number] = [0, 0, 1, 1];
/** Longest side of the CPU copy of a piece's alpha (little is enough for the sprites). */
const CPU_ALPHA_SIZE = 256;

/** How many occluders the shader compiles: those of the scene, except at `low` quality (no shadows). */
export function shadowCount(planes: readonly ScenePlane[] | undefined, quality: LightingQuality): number {
  return quality === "low" ? 0 : shadowCasters(planes).length;
}

/** `shadowCount` of the active scene. */
export function useShadowCount(quality: LightingQuality): number {
  const planes = useSceneStore((s) => s.scene.planes);
  return useMemo(() => shadowCount(planes, quality), [planes, quality]);
}

/**
 * Texture with the alpha of each occluder: its shadow silhouette, its image, or its cut-out if it is cut out of the background. `rect` is the frame
 * of that texture: that of the plane, or the whole frame for the silhouette.
 */
type OccluderTexture = { texture: Texture; fromMask: boolean; rect: [number, number, number, number]; shape?: GameVec2[] };

export function useOccluderTextures(planes: readonly ScenePlane[] | undefined): Record<string, OccluderTexture> {
  const casters = useMemo(() => shadowCasters(planes), [planes]);
  const [loaded, setLoaded] = useState<Record<string, OccluderTexture>>({});
  useEffect(() => {
    let mounted = true;
    const owned: Texture[] = [];
    const loader = new PackedTextureLoader();
    for (const plane of casters) {
      const silhouette = castShadowOptions(plane)?.silhouette;
      if (silhouette) {
        const texture = createPlaneMaskTexture(silhouette);
        if (texture) {
          owned.push(texture);
          setLoaded((prev) => ({ ...prev, [plane.id]: { texture, fromMask: true, rect: FULL_FRAME, shape: silhouette } }));
        }
      } else if (plane.image) {
        loader.load(plane.image, (texture) => {
          if (!mounted) return texture.dispose();
          owned.push(texture);
          setLoaded((prev) => ({ ...prev, [plane.id]: { texture, fromMask: false, rect: plane.rect ?? FULL_FRAME } }));
        });
      } else if (plane.mask) {
        const texture = createPlaneMaskTexture(plane.mask);
        if (texture) {
          owned.push(texture);
          setLoaded((prev) => ({ ...prev, [plane.id]: { texture, fromMask: true, rect: plane.rect ?? FULL_FRAME, shape: plane.mask } }));
        }
      }
    }
    return () => {
      mounted = false;
      for (const texture of owned) texture.dispose();
      setLoaded({});
    };
  }, [casters]);
  return loaded;
}

/** Even-odd rule without allocating memory (the baking calls it for every pixel). */
function insidePolygon(polygon: readonly GameVec2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** Resolution of the receiver map: a quarter of the background (1920x1080) is enough for hard shadows of posts. */
export const RECEIVER_MAP_SIZE = [480, 270] as const;

/**
 * Bakes the receiver map on the CPU: for each pixel of the background (centre of the texel), the point of the world seen there (`receiverAt`: floor,
 * back wall or side wall), in half float RGBA (row 0 is the bottom one, as in a texture). Pure.
 */
export function bakeReceiverMap(
  walls: readonly CompiledShadowWall[],
  view: ShadowView,
  width: number = RECEIVER_MAP_SIZE[0],
  height: number = RECEIVER_MAP_SIZE[1],
): Uint16Array {
  // The same formulas as `receiverAt` (tested against it), without allocating per pixel: the floor depends only on the row, and the wall, on the row
  // and on the column of its foot.
  const cos = Math.cos(view.tilt);
  const sin = Math.sin(view.tilt);
  const data = new Uint16Array(width * height * 4);
  const one = DataUtils.toHalfFloat(1);
  const columnX = Array.from({ length: width }, (_, i) => DataUtils.toHalfFloat(((i + 0.5) / width - 0.5) * view.width + view.centerX));
  const groundAt = (row: number) => {
    const viewY = (0.5 - row) * view.height;
    const z = Math.min(view.nearZ, Math.max(view.farZ, view.cameraZ + (viewY - (view.floorY - view.cameraY) * cos) / sin));
    return { z, y: view.cameraY + (viewY - (z - view.cameraZ) * sin) / cos };
  };
  const bounds = walls.map((wall) => {
    const xs = wall.mask.map((q) => q[0]);
    const ys = wall.mask.map((q) => q[1]);
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
  });
  // For each wall, the z (in half float) of the foot of each column, and the row of its foot.
  const feet = walls.map((wall) => Array.from({ length: width }, (_, i) => {
    const row = wallBaseRow(wall.base, (i + 0.5) / width);
    return { row, z: groundAt(row).z };
  }));
  for (let j = 0; j < height; j++) {
    const frameY = (j + 0.5) / height;
    const out = (height - 1 - j) * width * 4;
    const ground = groundAt(frameY);
    const groundY = DataUtils.toHalfFloat(ground.y);
    const groundZ = DataUtils.toHalfFloat(ground.z);
    const viewY = (0.5 - frameY) * view.height;
    for (let i = 0; i < width; i++) {
      const o = out + i * 4;
      data[o] = columnX[i]!;
      data[o + 3] = one;
      let wallIndex = -1;
      const frameX = (i + 0.5) / width;
      for (let w = 0; w < walls.length; w++) {
        const bound = bounds[w]!;
        if (frameX < bound[0] || frameX > bound[1] || frameY < bound[2] || frameY > bound[3]) continue;
        if (insidePolygon(walls[w]!.mask, frameX, frameY)) { wallIndex = w; break; }
      }
      const foot = wallIndex >= 0 ? feet[wallIndex]![i]! : null;
      if (foot && frameY < foot.row) {
        data[o + 1] = DataUtils.toHalfFloat(view.cameraY + (viewY - (foot.z - view.cameraZ) * sin) / cos);
        data[o + 2] = DataUtils.toHalfFloat(foot.z);
      } else {
        data[o + 1] = groundY;
        data[o + 2] = groundZ;
      }
    }
  }
  return data;
}

// The baked map of the active scene: made again only if its walls or the view of the background change.
const receivers = scoped(() => ({ key: "", texture: null as DataTexture | null }));

/**
 * Leaves the receiver map of the scene in the uniforms if it declares `shadowWalls` (it is baked on loading or when the frame changes) and, if not,
 * switches it off: the formula of the floor, at no cost. Returns how long the baking took (ms) when it did it, to measure it.
 */
export function ensureReceiverMap(shared: SharedLightingUniforms, walls: readonly ShadowWall[] | undefined, view: ShadowView): number | null {
  if (!walls?.length) {
    shared.uReceiverOn.value = 0;
    return null;
  }
  const key = JSON.stringify([walls, view.width, view.height, view.centerX, view.floorY, view.farZ, view.nearZ]);
  const receiver = receivers.get();
  let baked: number | null = null;
  if (key !== receiver.key || !receiver.texture) {
    const start = performance.now();
    const data = bakeReceiverMap(compileShadowWalls(walls), view);
    receiver.texture?.dispose();
    const receiverTexture = new DataTexture(data, RECEIVER_MAP_SIZE[0], RECEIVER_MAP_SIZE[1], RGBAFormat, HalfFloatType);
    receiverTexture.minFilter = receiverTexture.magFilter = LinearFilter;
    receiverTexture.generateMipmaps = false;
    receiverTexture.needsUpdate = true;
    receiver.key = key;
    receiver.texture = receiverTexture;
    baked = performance.now() - start;
  }
  shared.uReceiverMap.value = receiver.texture;
  shared.uReceiverOn.value = 1;
  return baked;
}

/** How the camera at rest sees the background of `size` (centred on `centerX`) and the floor of the scene. */
export function sceneShadowView(scene: Pick<GameScene, "ground">, size: { width: number; height: number; centerX: number }): ShadowView {
  return {
    cameraY: CAMERA_POSITION[1],
    cameraZ: CAMERA_POSITION[2],
    tilt: CAMERA_ROTATION[0],
    width: size.width,
    height: size.height,
    centerX: size.centerX,
    // The feet: the upper side of the floor's collider.
    floorY: scene.ground.y + 0.2,
    // The back wall: where the feet can get furthest back.
    farZ: scene.ground.minZ + PLAYER_BOUND_MARGIN,
    nearZ: scene.ground.maxZ,
  };
}

// CPU copy of the alpha of each image (by URL), for the sprites.
const cpuAlpha = new Map<string, { data: Uint8ClampedArray; width: number; height: number } | null>();
function imageAlpha(url: string, texture: Texture): ((uv: GameVec2) => number) | null {
  if (!cpuAlpha.has(url)) {
    const image = texture.image as CanvasImageSource & { width?: number; height?: number } | undefined;
    if (!image?.width || !image?.height || typeof document === "undefined") return null;
    const scale = Math.min(1, CPU_ALPHA_SIZE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) { cpuAlpha.set(url, null); return null; }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    try {
      cpuAlpha.set(url, { data: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height });
    } catch {
      cpuAlpha.set(url, null);
    }
  }
  const copy = cpuAlpha.get(url);
  if (!copy) return null;
  return ([u, v]) => {
    const x = Math.min(copy.width - 1, Math.max(0, Math.floor(u * copy.width)));
    const y = Math.min(copy.height - 1, Math.max(0, Math.floor(v * copy.height)));
    return copy.data[(y * copy.width + x) * 4 + 3]! / 255;
  };
}

/** Occluders for the CPU (the sprites): the visible ones whose texture has loaded. */
export function cpuOccluders(planes: readonly ScenePlane[], textures: Record<string, OccluderTexture>): ShadowOccluder[] {
  const out: ShadowOccluder[] = [];
  for (const plane of planes) {
    const options = castShadowOptions(plane);
    const entry = textures[plane.id];
    if (!options || !entry || plane.baseZ === undefined) continue;
    const rect = entry.rect;
    const mask = entry.shape;
    const alphaAt = entry.fromMask && mask
      ? ([u, v]: GameVec2) => (pointInPolygon([rect[0] + u * rect[2], rect[1] + v * rect[3]], mask) ? 1 : 0)
      : imageAlpha(plane.image!, entry.texture);
    if (!alphaAt) continue;
    out.push({ id: plane.id, z: plane.baseZ, rect, alphaAt, strength: options.strength, softness: options.softness, ...(options.lights ? { lights: options.lights } : {}) });
  }
  return out;
}

/** Last state of the shadows, for the tint of the sprites (the background writes it on every frame). */
/**
 * `uniforms` and `casterLights` (optional): the uniforms of the occluders the background has just written and, by occluder index, which lights each
 * one covers (without a list, all of them). The halos use them to clip themselves pixel by pixel with the pieces in front.
 */
export type FrameShadows = { occluders: ShadowOccluder[]; view: ShadowView; uniforms?: SharedLightingUniforms; casterLights?: (readonly string[] | undefined)[] };
const frameShadows = scoped<FrameShadows | null>(() => null);
export const getFrameShadows = () => frameShadows.get();
export function setFrameShadows(value: FrameShadows | null): void {
  frameShadows.set(value);
}

/**
 * Writes the uniforms of the shadows: each visible occluder (texture, frame, floor line, strength, softness, whether the alpha is in red) and which
 * packed lights it covers (`lights`, in the order of `packed`, the ids of the packed lights). Hidden occluders, or those without a texture, with
 * strength 0.
 */
export function writeShadowUniforms(
  shared: SharedLightingUniforms,
  scene: Pick<GameScene, "planes">,
  ctx: ConditionContext,
  textures: Record<string, OccluderTexture>,
  packed: readonly string[],
  view: ShadowView,
  /** The lights without shadows (`castShadows: false`): no plane covers them. */
  unshadowed: ReadonlySet<string> = new Set(),
): ScenePlane[] {
  const casters = shadowCasters(scene.planes);
  const visible = new Set(visiblePlanes(casters, ctx).map((p) => p.id));
  shared.uShadowView.value.set(view.centerX, view.floorY, view.farZ, view.nearZ);
  shared.uShadowCamera.value.set(view.cameraY, view.cameraZ, view.tilt);
  const out: ScenePlane[] = [];
  for (let k = 0; k < 4; k++) {
    const plane = casters[k];
    const entry = plane ? textures[plane.id] : undefined;
    const options = plane ? castShadowOptions(plane) : null;
    const params = shared.uOccParams.value;
    if (!plane || !entry || !options || !visible.has(plane.id)) {
      params[k * 4 + 1] = 0;
      continue;
    }
    out.push(plane);
    shared[OCC_MAPS[k]!].value = entry.texture;
    shared.uOccRect.value.set(entry.rect, k * 4);
    params.set([plane.baseZ!, options.strength, options.softness, entry.fromMask ? 1 : 0], k * 4);
    let mask = 0;
    packed.forEach((id, i) => {
      if (!unshadowed.has(id) && (!options.lights || options.lights.includes(id))) mask += 2 ** i;
    });
    shared.uOccLights.value[k] = mask;
  }
  return out;
}

const OCC_MAPS = ["uOccMap0", "uOccMap1", "uOccMap2", "uOccMap3"] as const;

/** The point of a sprite's body where the light is looked at (feet `feet`): several samples, for a partial shadow. */
export function spriteShadowPoints(feet: GameVec3): GameVec3[] {
  const [x, y, z] = feet;
  return [[x - 0.3, y + 0.5, z], [x + 0.3, y + 0.5, z], [x, y + 1.5, z], [x, y + 2.6, z]];
}
