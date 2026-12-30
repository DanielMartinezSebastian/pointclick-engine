"use client";

import { useMemo, useRef, useState } from "react";
import { CanvasTexture, NearestFilter, PlaneGeometry, SRGBColorSpace, type ShaderMaterial, type Texture } from "three";
import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type AtmosphereState,
  type PlaneMask,
  type ScenePlane,
} from "@pointclick-engine/engine-core";
import {
  activeAtmospheres,
  atmosphereState,
  blendAtmosphere,
  getConditionContext,
  groupBit,
  unlitGroupBit,
  planeFocusRadius,
  planeGroups,
  planeParallaxShift,
  shadowCasters,
  visiblePlanes,
} from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";

import { PackedTextureLoader } from "./imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { createLightingMaterial, syncLightCount, type SharedLightingUniforms } from "../lighting/lightingMaterial";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { useShadowCount } from "../lighting/planeShadows";
import { lightingClock } from "../lighting/playerLight";
import { getCameraFollowOffset, pixelStep, planeRenderOrder, toPixels } from "./cameraFollow";
import { getStudioOverrides } from "../viewport/studioOverrides";
import { advanceLivingTime, usePrefersReducedMotion } from "./livingClock";
import { overlayPlacement } from "./overlayAnimation";
import { createFlowMap, PlaneGlyphs } from "./PlaneGlyphs";

const NO_PLANES: ScenePlane[] = [];
/** sRGB colour [0, 1] to linear (the sRGB curve). */
const srgbToLinear = (c: readonly [number, number, number]): [number, number, number] =>
  c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
/** Time constant of the blending of the atmosphere (s): after ~1 s, 95% of the change is done. */
const ATMOSPHERE_FADE_S = 0.33;
const FULL_FRAME: [number, number, number, number] = [0, 0, 1, 1];
/** Resolution of the texture of a cut-out (proportions of the background). */
const MASK_SIZE: [number, number] = [1024, 576];

/** Box of a plane that is painted: in the frame (normalised, origin at the top) and in UV of its image. */
export interface PlaneBounds {
  frame: [number, number, number, number];
  uv: [number, number, number, number];
}

/**
 * What has to be painted of a plane: its `rect` cut to the box of its mask, so as not to shade fragments that the mask throws away. A plane in front
 * moves its cut-out with it: the box grows by how far it can shift (`margin`, normalised, per axis). Without a mask, the whole `rect`. `uv` = [u0,
 * v0, u1, v1] with v upwards, like the UV of the mesh. Pure.
 */
export function planeBounds(plane: ScenePlane, margin: [number, number] = [0, 0]): PlaneBounds {
  const [rx, ry, rw, rh] = plane.rect ?? FULL_FRAME;
  let [x0, y0, x1, y1] = [rx, ry, rx + rw, ry + rh];
  if (plane.mask?.length) {
    const mx = plane.mask.map((p) => p[0]);
    const my = plane.mask.map((p) => p[1]);
    const [mx0, mx1] = [Math.min(...mx) - margin[0], Math.max(...mx) + margin[0]];
    const [my0, my1] = [Math.min(...my) - margin[1], Math.max(...my) + margin[1]];
    [x0, y0, x1, y1] = [Math.max(x0, mx0), Math.max(y0, my0), Math.min(x1, mx1), Math.min(y1, my1)];
    if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [rx, ry, rx, ry];
  }
  const u = (fx: number) => (fx - rx) / rw;
  const v = (fy: number) => 1 - (fy - ry) / rh;
  return { frame: [x0, y0, x1 - x0, y1 - y0], uv: [u(x0), v(y1), u(x1), v(y0)] };
}

/** Geometry of `bounds` (frame in units of the `width` x `height` frame), with its UV of the image. */
function boundsGeometry(bounds: PlaneBounds, width: number, height: number): PlaneGeometry {
  const [, , fw, fh] = bounds.frame;
  const geometry = new PlaneGeometry(Math.max(1e-4, fw * width), Math.max(1e-4, fh * height));
  const [u0, v0, u1, v1] = bounds.uv;
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  uv.needsUpdate = true;
  return geometry;
}

/** Visible planes of the active scene; worked out again when the state changes. */
export function useVisiblePlanes(): ScenePlane[] {
  const planes = useSceneStore((s) => s.scene.planes);
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(
    () =>
      planes?.length
        ? visiblePlanes(planes, { flags, inventory, placedItems, sceneId, visitedSceneIds })
        : NO_PLANES,
    [planes, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
}

/** Texture of the cut-out: the polygon in white over black, oriented like the images. */
export function createPlaneMaskTexture(mask: PlaneMask): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = MASK_SIZE;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#fff";
  context.beginPath();
  mask.forEach(([x, y], i) => {
    const px = x * canvas.width;
    const py = y * canvas.height;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  });
  context.closePath();
  context.fill("evenodd");
  return new CanvasTexture(canvas);
}

/**
 * Planes of the scene (`scene.planes`, ADR-0015). They go inside the plane of the background, with its frame: each one is its image (or the
 * background itself, if it has none) cut by `mask`, shifted on every frame with the parallax of its `depth` and painted in the order of the feet
 * (`planeRenderOrder`). They use the light and focus composition of the background, so lights and blur follow the plane. They take no clicks: what
 * can be clicked goes in hotspots with `plane`.
 */
export function ScenePlaneMeshes({
  width,
  height,
  lighting,
  background,
  hasLighting = false,
  lightingQuality = "medium",
}: {
  width: number;
  height: number;
  /** Light uniforms of the background (neutral if the scene has no `lighting`). */
  lighting: SharedLightingUniforms;
  /** Textures of the background, for the planes without an image. */
  background: { lit: Texture; dark: Texture | null; emissive: Texture | null };
  /** Whether the scene has `lighting` (then the `dark` and `emissive` of the planes count). */
  hasLighting?: boolean;
  lightingQuality?: LightingQuality;
}) {
  const allPlanes = useSceneStore((s) => s.scene.planes) ?? NO_PLANES;
  const pixelArt = useSceneStore((s) => s.scene.pixelArt);
  const visible = useVisiblePlanes();
  const [textures, setTextures] = useState<Record<string, Texture>>({});
  // Pixel art, without smoothing: like the background.
  const sharp = pixelArt !== undefined;

  // Image, dark version, emissive mask and depth map of each plane (the emissive one and the map are data: no sRGB).
  const imageKey = allPlanes.flatMap((p) => [p.image, p.dark, p.nightImage].filter((u): u is string => !!u)).join("\n");
  const emissiveKey = allPlanes.flatMap((p) => [p.emissive, p.depthMap].filter((u): u is string => !!u)).join("\n");
  useEffect(() => {
    const colorImages = new Set(imageKey ? imageKey.split("\n") : []);
    const images = [...new Set([...colorImages, ...(emissiveKey ? emissiveKey.split("\n") : [])])];
    const loader = new PackedTextureLoader();
    const loaded: Texture[] = [];
    let mounted = true;
    for (const image of images) {
      loader.load(
        image,
        (tex) => {
          if (!mounted) return tex.dispose();
          if (colorImages.has(image)) tex.colorSpace = SRGBColorSpace;
          if (sharp) {
            tex.magFilter = tex.minFilter = NearestFilter;
            tex.generateMipmaps = false;
          }
          loaded.push(tex);
          setTextures((prev) => ({ ...prev, [image]: tex }));
        },
        undefined,
        (err) => console.warn(`ScenePlaneMeshes: texture load error (${image})`, err),
      );
    }
    return () => {
      mounted = false;
      for (const tex of loaded) tex.dispose();
      setTextures({});
    };
  }, [imageKey, emissiveKey, sharp]);

  const masks = useMemo(() => {
    const out: Record<string, Texture> = {};
    for (const plane of allPlanes) {
      const tex = plane.mask ? createPlaneMaskTexture(plane.mask) : null;
      if (tex) out[plane.id] = tex;
    }
    return out;
  }, [allPlanes]);
  useEffect(() => () => {
    for (const tex of Object.values(masks)) tex.dispose();
  }, [masks]);

  // Living layers with flow: their map (direction and strength per texel).
  const flowMaps = useMemo(() => {
    const out: Record<string, Texture> = {};
    for (const plane of allPlanes) {
      if (plane.living?.flow) out[plane.id] = createFlowMap(plane.living.flow);
    }
    return out;
  }, [allPlanes]);
  useEffect(() => () => {
    for (const tex of Object.values(flowMaps)) tex.dispose();
  }, [flowMaps]);

  // Geometry of each plane, fitted to its mask. A plane in front moves its cut-out: the box grows by how far the camera following can shift it.
  const follow = useSceneStore((s) => s.scene.camera?.follow);
  const geometries = useMemo(() => {
    const out: Record<string, { geometry: PlaneGeometry; x: number; y: number }> = {};
    for (const plane of allPlanes) {
      const reach = plane.depth >= 0 ? Math.abs(plane.depth) : 0;
      const margin: [number, number] = [(reach * (follow?.x ?? 0)) / width, (reach * (follow?.y ?? 0)) / height];
      const bounds = planeBounds(plane, margin);
      const [fx, fy, fw, fh] = bounds.frame;
      out[plane.id] = {
        geometry: boundsGeometry(bounds, width, height),
        x: (fx + fw / 2 - 0.5) * width,
        y: (0.5 - fy - fh / 2) * height,
      };
    }
    return out;
  }, [allPlanes, follow, width, height]);
  useEffect(() => () => {
    for (const g of Object.values(geometries)) g.geometry.dispose();
  }, [geometries]);

  // Groups (ADR-0016): the bit of each plane for the lights with `groups`, and which groups have an atmosphere (their planes compile that pass of the
  // shader).
  const atmosphere = useSceneStore((s) => s.scene.atmosphere);
  const groups = useMemo(() => planeGroups(allPlanes), [allPlanes]);
  const atmosphereGroups = useMemo(() => new Set((atmosphere ?? []).map((a) => a.group)), [atmosphere]);
  // State of the atmosphere of each group, blending towards that of the active entry.
  const atmosphereNow = useRef<Record<string, AtmosphereState>>({});

  // Shadows (ADR-0017): the planes that are not in front receive them; an occluder casts none on itself.
  const shadows = useShadowCount(lightingQuality);
  const casters = useMemo(() => shadowCasters(allPlanes).map((p) => p.id), [allPlanes]);

  // With the layered focus active, the materials compile the blur (`blur`).
  const focusActive = useFocusActive();
  const materials = useMemo(() => {
    const out: Record<string, ShaderMaterial> = {};
    for (const plane of allPlanes) {
      const own = plane.image ? textures[plane.image] : null;
      if (plane.image && !own) continue;
      // With a depth map, wait for it: without it, the whole plane would shift.
      const depthMap = own && plane.depthMap ? textures[plane.depthMap] ?? null : null;
      if (own && plane.depthMap && !depthMap) continue;
      const hasAtmosphere = !!plane.group && atmosphereGroups.has(plane.group);
      const night = hasAtmosphere && own && plane.nightImage ? textures[plane.nightImage] ?? null : null;
      if (hasAtmosphere && own && plane.nightImage && !night) continue;
      // With light in the scene, the image of the plane uses its own dark and emissive layers (if it has them); a plane cut out of the background,
      // those of the background.
      const lit = hasLighting;
      // A plane with an image at the depth of the background and without a dark version of its own is art of the background (a cut-out state): it
      // uses the dark version of the background at its place in the frame.
      const ownDark = lit && plane.dark ? textures[plane.dark] ?? null : null;
      const borrowDark = !!own && !plane.dark && plane.depth === 0 && !!background.dark;
      out[plane.id] = createLightingMaterial(lighting, {
        lit: own ?? background.lit,
        darkFromFrame: borrowDark,
        dark: own ? (borrowDark ? background.dark : ownDark) : background.dark,
        emissive: own ? (lit && plane.emissive ? textures[plane.emissive] ?? null : null) : background.emissive,
        transparent: true,
        rect: plane.rect,
        mask: masks[plane.id] ?? null,
        flow: flowMaps[plane.id] ?? null,
        depthMap,
        atmosphere: hasAtmosphere,
        night,
        // Without light (`receivesLight: false`): a bit that no light has; only the ambient.
        groupBit: plane.receivesLight === false ? unlitGroupBit(groups) : groupBit(plane.group, groups),
        shadows: plane.depth <= 0 ? shadows : 0,
        shadowSkip: casters.indexOf(plane.id),
        blur: focusActive,
        drift: plane.drift !== undefined,
        baseZ: plane.baseZ,
      });
    }
    return out;
  }, [allPlanes, textures, masks, flowMaps, lighting, hasLighting, focusActive, background.lit, background.dark, background.emissive, groups, atmosphereGroups, shadows, casters]);
  useEffect(() => () => {
    for (const m of Object.values(materials)) m.dispose();
  }, [materials]);

  const reducedMotion = usePrefersReducedMotion();
  useFrame((_, delta) => {
    // Atmosphere by group: the active entry (`when`), blending from the previous state.
    const states = atmosphereNow.current;
    if (atmosphereGroups.size) {
      const active = getStudioOverrides().atmosphere ? activeAtmospheres(atmosphere, getConditionContext()) : {};
      const k = 1 - Math.exp(-Math.max(0, delta) / ATMOSPHERE_FADE_S);
      for (const group of atmosphereGroups) {
        const target = atmosphereState(active[group]);
        const now = states[group];
        states[group] = now ? blendAtmosphere(now, target, k) : target;
      }
    }
    // Time of the living layers: still with reduced motion or with the tab hidden.
    const t = advanceLivingTime(lightingClock().now(), !reducedMotion && !document.hidden && getStudioOverrides().time) / 1000;
    const offset = getCameraFollowOffset();
    const focus = focusActive ? readFocus() : null;
    const blur = BLUR_QUALITY[lightingQuality];
    const step = pixelStep(pixelArt, height);
    for (const plane of visible) {
      const material = materials[plane.id];
      if (!material) continue;
      syncLightCount(material);
      const [sx, sy] = toPixels(planeParallaxShift(plane.depth, offset), step);
      // The content shifts in UV of its mesh (which measures `rect`); the cut-out, in UV of the frame.
      const [, , rw, rh] = plane.rect ?? FULL_FRAME;
      material.uniforms.uContentShift.value.set(sx / (width * rw), sy / (height * rh));
      if (plane.drift) {
        const [dx, dy] = toPixels([plane.drift[0] * t * width * rw, plane.drift[1] * t * height * rh], step);
        material.uniforms.uDrift.value.set((dx / (width * rw)) % 1, (-dy / (height * rh)) % 1);
      }
      // A plane behind is seen through a gap in the background: the cut-out does not move with it.
      if (plane.depth < 0) material.uniforms.uClipShift.value.set(0, 0);
      else material.uniforms.uClipShift.value.set(sx / width, sy / height);
      const [u, v] = fullscreenBlurUv(planeFocusRadius(plane, focus));
      material.uniforms.uBlur.value.set(u, v);
      material.uniforms.uBlurTaps.value = blur.taps;
      material.uniforms.uBlurBias.value = blur.bias;
      const state = plane.group ? states[plane.group] : undefined;
      if (state && material.defines.HAS_ATMOSPHERE !== undefined) {
        const u = material.uniforms;
        // The shader mixes in linear space (sRGB textures arrive already converted): the colours of the scene, which are sRGB, are converted to
        // linear; otherwise the fog weighs too much on dark areas.
        u.uFogColor.value.set(...srgbToLinear(state.fogColor));
        u.uFogParams.value.set(state.fogDensity, state.fogNear, state.fogFar);
        u.uTint.value.set(...srgbToLinear(state.tintColor), state.tintStrength);
        u.uGrade.value.set(state.exposure, state.saturation, state.night);
        u.uPlaneDepth.value = plane.depth;
      }
      const flow = plane.living?.flow;
      if (flow) {
        material.uniforms.uFlowPhase.value = t * flow.speed * 0.12;
        material.uniforms.uFlowPulse.value = (flow.pulse ?? 0) * Math.sin(t * 1.7);
      }
    }
  });

  return (
    <>
      {visible.map((plane) => {
        const material = materials[plane.id];
        if (!material) return null;
        const index = allPlanes.indexOf(plane);
        const shape = geometries[plane.id];
        if (!shape) return null;
        // The glyphs are placed relative to the `rect` of the plane, not to the box that is painted.
        const placement = overlayPlacement(plane.rect, width, height);
        return (
          <group key={plane.id}>
            <mesh
              position={[shape.x, shape.y, 0.02 + index * 0.001]}
              renderOrder={planeRenderOrder(plane, index)}
              frustumCulled={false}
              raycast={() => null}
            >
              <primitive object={shape.geometry} attach="geometry" />
              <primitive object={material} attach="material" />
            </mesh>
            {plane.living?.glyphs && (
              <group position={[placement.x, placement.y, 0.02 + index * 0.001]}>
                <PlaneGlyphs plane={plane} width={width} height={height} renderOrder={planeRenderOrder(plane, index) + 0.0001} />
              </group>
            )}
          </group>
        );
      })}
    </>
  );
}
