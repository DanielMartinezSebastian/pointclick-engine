"use client";

import { useEffect, useMemo, useState } from "react";
import { TextureLoader, type Texture } from "three";
import {
  castShadowOptions,
  pointInPolygon,
  shadowCasters,
  useSceneStore,
  visiblePlanes,
  type ConditionContext,
  type GameScene,
  type GameVec2,
  type GameVec3,
  type SceneLight,
  type ScenePlane,
  type ShadowOccluder,
  type ShadowView,
} from "@pointclick-engine/engine-core";

import type { LightingQuality } from "./backgroundLights";
import type { SharedLightingUniforms } from "./lightingMaterial";
import { PLAYER_BOUND_MARGIN } from "../hooks/playerPlacement";
import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import { createPlaneMaskTexture } from "../scene/ScenePlanes";

// Sombras proyectadas por los planos (ADR-0017) en el renderer: las texturas de los oclusores, sus
// uniformes compartidos (el fondo, sus capas y los planos los leen) y los oclusores de la CPU para
// el tinte de los sprites. Las fórmulas son las del core (`lightTransmission`).

const FULL_FRAME: [number, number, number, number] = [0, 0, 1, 1];
/** Lado máximo de la copia en la CPU del alfa de una pieza (para los sprites basta con poco). */
const CPU_ALPHA_SIZE = 256;

/** Cuántos oclusores compila el shader: los de la escena, salvo en calidad `low` (sin sombras). */
export function shadowCount(planes: readonly ScenePlane[] | undefined, quality: LightingQuality): number {
  return quality === "low" ? 0 : shadowCasters(planes).length;
}

/** `shadowCount` de la escena activa. */
export function useShadowCount(quality: LightingQuality): number {
  const planes = useSceneStore((s) => s.scene.planes);
  return useMemo(() => shadowCount(planes, quality), [planes, quality]);
}

/** Textura del alfa de cada oclusor: su imagen, o su recorte si es un recorte del fondo. */
type OccluderTexture = { texture: Texture; fromMask: boolean };

export function useOccluderTextures(planes: readonly ScenePlane[] | undefined): Record<string, OccluderTexture> {
  const casters = useMemo(() => shadowCasters(planes), [planes]);
  const [loaded, setLoaded] = useState<Record<string, OccluderTexture>>({});
  useEffect(() => {
    let mounted = true;
    const owned: Texture[] = [];
    const loader = new TextureLoader();
    for (const plane of casters) {
      if (plane.image) {
        loader.load(plane.image, (texture) => {
          if (!mounted) return texture.dispose();
          owned.push(texture);
          setLoaded((prev) => ({ ...prev, [plane.id]: { texture, fromMask: false } }));
        });
      } else if (plane.mask) {
        const texture = createPlaneMaskTexture(plane.mask);
        if (texture) {
          owned.push(texture);
          setLoaded((prev) => ({ ...prev, [plane.id]: { texture, fromMask: true } }));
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

/** Cómo ve la cámara en reposo el fondo de `size` (centrado en `centerX`) y el suelo de la escena. */
export function sceneShadowView(scene: Pick<GameScene, "ground">, size: { width: number; height: number; centerX: number }): ShadowView {
  return {
    cameraY: CAMERA_POSITION[1],
    cameraZ: CAMERA_POSITION[2],
    tilt: CAMERA_ROTATION[0],
    width: size.width,
    height: size.height,
    centerX: size.centerX,
    // Los pies: la cara de arriba del colisionador del suelo.
    floorY: scene.ground.y + 0.2,
    // La pared del fondo: donde llegan los pies más al fondo.
    farZ: scene.ground.minZ + PLAYER_BOUND_MARGIN,
    nearZ: scene.ground.maxZ,
  };
}

// Copia en la CPU del alfa de cada imagen (por URL), para los sprites.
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

/** Oclusores para la CPU (los sprites): los visibles con su textura ya cargada. */
export function cpuOccluders(planes: readonly ScenePlane[], textures: Record<string, OccluderTexture>): ShadowOccluder[] {
  const out: ShadowOccluder[] = [];
  for (const plane of planes) {
    const options = castShadowOptions(plane);
    const entry = textures[plane.id];
    if (!options || !entry || plane.baseZ === undefined) continue;
    const rect = plane.rect ?? FULL_FRAME;
    const mask = plane.mask;
    const alphaAt = entry.fromMask && mask
      ? ([u, v]: GameVec2) => (pointInPolygon([rect[0] + u * rect[2], rect[1] + v * rect[3]], mask) ? 1 : 0)
      : imageAlpha(plane.image!, entry.texture);
    if (!alphaAt) continue;
    out.push({ id: plane.id, z: plane.baseZ, rect, alphaAt, strength: options.strength, softness: options.softness, ...(options.lights ? { lights: options.lights } : {}) });
  }
  return out;
}

/** Último estado de las sombras, para el tinte de los sprites (lo escribe el fondo cada frame). */
let frameShadows: { occluders: ShadowOccluder[]; view: ShadowView } | null = null;
export const getFrameShadows = () => frameShadows;
export function setFrameShadows(value: { occluders: ShadowOccluder[]; view: ShadowView } | null): void {
  frameShadows = value;
}

/**
 * Escribe los uniformes de las sombras: cada oclusor visible (textura, encuadre, línea de suelo,
 * fuerza, suavidad, si el alfa va en el rojo) y a qué luces empaquetadas tapa (`lights`, en el
 * orden de `packed`, los ids de las luces empaquetadas). Los oclusores ocultos o sin textura, con fuerza 0.
 */
export function writeShadowUniforms(
  shared: SharedLightingUniforms,
  scene: Pick<GameScene, "planes">,
  ctx: ConditionContext,
  textures: Record<string, OccluderTexture>,
  packed: readonly string[],
  view: ShadowView,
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
    shared.uOccRect.value.set(plane.rect ?? FULL_FRAME, k * 4);
    params.set([plane.baseZ!, options.strength, options.softness, entry.fromMask ? 1 : 0], k * 4);
    let mask = 0;
    packed.forEach((id, i) => {
      if (!options.lights || options.lights.includes(id)) mask += 2 ** i;
    });
    shared.uOccLights.value[k] = mask;
  }
  return out;
}

const OCC_MAPS = ["uOccMap0", "uOccMap1", "uOccMap2", "uOccMap3"] as const;

/** El punto del cuerpo de un sprite donde se mira la luz (pies `feet`): varias muestras, para una sombra parcial. */
export function spriteShadowPoints(feet: GameVec3): GameVec3[] {
  const [x, y, z] = feet;
  return [[x - 0.3, y + 0.5, z], [x + 0.3, y + 0.5, z], [x, y + 1.5, z], [x, y + 2.6, z]];
}
