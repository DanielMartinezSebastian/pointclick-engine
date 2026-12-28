"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Texture } from "three";
import { useSceneStore, type SceneLighting } from "@pointclick-engine/engine-core";
import { castShadowOptions, getConditionContext, planeGroups, shadowCasters } from "@pointclick-engine/engine-core/advanced";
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
import { lightsForFrame } from "./frameLights";
import { getActivePlayerLights } from "./playerLight";
import { FRAME_PHASE } from "./framePhases";
import {
  createSharedLightingUniforms,
  setAmbientUniforms,
  setNeutralUniforms,
  type SharedLightingUniforms,
} from "./lightingMaterial";

/** Carga una imagen opcional de la luz (`dark`, `emissive`); `null` mientras no hay. */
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
  /** Luz de la escena activa; `null` si no tiene (se pinta como siempre). */
  lighting: SceneLighting | null;
  shared: SharedLightingUniforms;
  dark: Texture | null;
  emissive: Texture | null;
};

const UP = new Vector3();

/**
 * Luz del fondo: carga `dark` y `emissive` y, cada frame, proyecta las luces encendidas (la del
 * jugador primero) al plano del fondo (de tamano `size` y centrado en `planeCenterX`) y actualiza
 * los uniformes compartidos.
 */
export function useBackgroundLighting(
  quality: LightingQuality,
  plane: { width: number; height: number; centerX: number },
): BackgroundLighting {
  const lighting = useSceneStore((s) => s.scene.lighting) ?? null;
  const depthScale = useSceneStore((s) => s.scene.depthScale);
  const data = useMemo(() => createLightUniformData(), []);
  // Sombras de los planos (ADR-0017): las texturas de los oclusores de la escena.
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
    // Sin `lighting` (pero con foco por capas) el shader pinta las capas tal cual.
    if (!lighting) return setNeutralUniforms(shared);
    setAmbientUniforms(shared, lighting);
    UP.set(0, 1, 0).applyQuaternion(camera.quaternion);
    // El fondo esta fijo en el mundo frente a la camara en reposo (`CAMERA_POSITION`): las luces se
    // proyectan respecto a ella, no a la camara desplazada por el seguimiento.
    const view = {
      cameraPosition: CAMERA_POSITION,
      cameraUp: [UP.x, UP.y, UP.z] as [number, number, number],
      planeCenterX: centerX,
      // Con luz en el mundo (ADR-0022) el radio es el de la luz: la escala de profundidad es cosa de la imagen.
      depthScale: lighting.space === "world" ? undefined : depthScale,
    };
    shared.uWorldLighting.value = lighting.space === "world" ? 1 : 0;
    const ctx = getConditionContext();
    // Perfiles y luces emitidas van con el tiempo vivo: el reloj del runtime, quieto con movimiento
    // reducido o con la pestaña oculta.
    const t = getLivingTime();
    const scene = useSceneStore.getState().scene;
    const active = lightsForFrame(lighting, scene, ctx, quality, getActivePlayerLights(), t, getCameraFollowOffset());
    packLightUniforms(active.map((light) => projectLight(light, view)), data, planeGroups(scene.planes));
    shared.uLightCount.value = data.count;
    if (shadows > 0) {
      const shadowView = sceneShadowView(scene, planeRef.current);
      ensureReceiverMap(shared, lighting.shadowWalls, shadowView);
      const unshadowed = new Set(active.filter((l) => l.castShadows === false).map((l) => l.id));
      const casting = writeShadowUniforms(shared, scene, ctx, occluderTextures, data.ids, shadowView, unshadowed);
      setFrameShadows({ occluders: cpuOccluders(casting, occluderTextures), view: shadowView, uniforms: shared,
        casterLights: shadowCasters(scene.planes).map((plane) => castShadowOptions(plane)?.lights) });
    } else {
      setFrameShadows(null);
    }
  }, FRAME_PHASE.backgroundLight);

  return { lighting, shared, dark, emissive };
}
