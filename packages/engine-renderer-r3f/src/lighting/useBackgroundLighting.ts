"use client";

import { useMemo, useRef, useState } from "react";
import { Vector3, type Texture } from "three";
import { useSceneStore, type SceneLighting } from "@pointclick-engine/engine-core";
import { castShadowOptions, getConditionContext, planeGroups, shadowCasters } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { PackedTextureLoader } from "../scene/imagePacks";
import { cpuOccluders, ensureReceiverMap, sceneShadowView, setFrameShadows, shadowCount, useOccluderTextures, writeShadowUniforms } from "./planeShadows";

import {
  createLightUniformData,
  packLightUniforms,
  projectLight,
  type LightingQuality,
} from "./backgroundLights";
import { CAMERA_POSITION } from "../scene/cameraConstants";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { getStudioOverrides } from "../viewport/studioOverrides";
import { lightsForFrame } from "./frameLights";
import { getActivePlayerLights } from "./playerLight";
import { FRAME_PHASE } from "./framePhases";
import {
  createSharedLightingUniforms,
  setAmbientUniforms,
  setNeutralUniforms,
  type SharedLightingUniforms,
} from "./lightingMaterial";

/** Loads an optional image of the light (`dark`, `emissive`); `null` while there is none. */
function useOptionalTexture(url: string | undefined): Texture | null {
  const [loaded, setLoaded] = useState<{ url: string; texture: Texture } | null>(null);
  useEffect(() => {
    if (!url) return;
    let mounted = true;
    let texture: Texture | null = null;
    new PackedTextureLoader().load(
      url,
      (tex) => {
        if (!mounted) return tex.dispose();
        texture = tex;
        setLoaded({ url, texture: tex });
      },
      undefined,
      (err) => console.warn(`[lighting] texture load error (${url})`, err),
    );
    return () => {
      mounted = false;
      texture?.dispose();
    };
  }, [url]);
  return url && loaded?.url === url ? loaded.texture : null;
}

export type BackgroundLighting = {
  /** Light of the active scene; `null` if it has none (painted as usual). */
  lighting: SceneLighting | null;
  shared: SharedLightingUniforms;
  dark: Texture | null;
  emissive: Texture | null;
};

const UP = new Vector3();

/**
 * Light of the background: it loads `dark` and `emissive` and, on every frame, projects the lights that are on (the player's first) onto the plane of
 * the background (of size `size`, centred on `planeCenterX`) and updates the shared uniforms.
 */
export function useBackgroundLighting(
  quality: LightingQuality,
  plane: { width: number; height: number; centerX: number },
): BackgroundLighting {
  const lighting = useSceneStore((s) => s.scene.lighting) ?? null;
  const depthScale = useSceneStore((s) => s.scene.depthScale);
  const data = useMemo(() => createLightUniformData(), []);
  // Shadows of the planes (ADR-0017): the textures of the occluders of the scene.
  const planes = useSceneStore((s) => s.scene.planes);
  const occluderTextures = useOccluderTextures(planes);
  const shadows = shadowCount(planes, quality);
  const shared = useMemo(() => createSharedLightingUniforms(data), [data]);
  const dark = useOptionalTexture(lighting?.dark);
  const emissive = useOptionalTexture(lighting?.emissive);
  const planeRef = useRef(plane);
  useEffect(() => {
    planeRef.current = plane;
  });

  useFrame(({ camera }) => {
    const { width, height, centerX } = planeRef.current;
    shared.uSize.value.set(width, height);
    // Without `lighting` (but with layered focus) the shader paints the layers as they are.
    // A studio can work with the lights off: the background as it is painted.
    if (!lighting || !getStudioOverrides().lights) { setFrameShadows(null); return setNeutralUniforms(shared); }
    setAmbientUniforms(shared, lighting);
    UP.set(0, 1, 0).applyQuaternion(camera.quaternion);
    // The background is fixed in the world, facing the camera at rest (`CAMERA_POSITION`): the lights are projected relative to it, not to the camera
    // shifted by the following.
    const view = {
      cameraPosition: CAMERA_POSITION,
      cameraUp: [UP.x, UP.y, UP.z] as [number, number, number],
      planeCenterX: centerX,
      // With light in the world (ADR-0022) the radius is that of the light: scaling by depth is a matter of the image.
      depthScale: lighting.space === "world" ? undefined : depthScale,
    };
    shared.uWorldLighting.value = lighting.space === "world" ? 1 : 0;
    const ctx = getConditionContext();
    // Profiles and emitted lights go by the live time: the clock of the runtime, still with reduced motion or with the tab hidden.
    const t = getLivingTime();
    const scene = useSceneStore.getState().scene;
    const active = lightsForFrame(lighting, scene, ctx, quality, getActivePlayerLights(), t, getCameraFollowOffset());
    packLightUniforms(active.map((light) => projectLight(light, view)), data, planeGroups(scene.planes));
    shared.uLightCount.value = data.count;
    if (shadows > 0) {
      const shadowView = sceneShadowView(scene, planeRef.current);
      ensureReceiverMap(shared, lighting.shadowWalls, shadowView);
      const shaded = getStudioOverrides().shadows, unshadowed = new Set(active.filter((l) => !shaded || l.castShadows === false).map((l) => l.id));
      const casting = writeShadowUniforms(shared, scene, ctx, occluderTextures, data.ids, shadowView, unshadowed);
      setFrameShadows(!shaded ? null : { occluders: cpuOccluders(casting, occluderTextures), view: shadowView, uniforms: shared,
        casterLights: shadowCasters(scene.planes).map((plane) => castShadowOptions(plane)?.lights) });
    } else {
      setFrameShadows(null);
    }
  }, FRAME_PHASE.backgroundLight);

  return { lighting, shared, dark, emissive };
}
