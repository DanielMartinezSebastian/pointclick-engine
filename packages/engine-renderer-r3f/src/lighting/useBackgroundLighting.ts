"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { TextureLoader, Vector3, type Texture } from "three";
import { getConditionContext, useSceneStore, type SceneLighting } from "@pointclick-engine/engine-core";

import {
  createLightUniformData,
  packLightUniforms,
  projectLight,
  type LightingQuality,
} from "./backgroundLights";
import { collectLights, getActivePlayerLight, lightingClock } from "./playerLight";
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
    new TextureLoader().load(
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
    const view = {
      cameraPosition: [camera.position.x, camera.position.y, camera.position.z] as [number, number, number],
      cameraUp: [UP.x, UP.y, UP.z] as [number, number, number],
      planeCenterX: centerX,
      depthScale,
    };
    const active = collectLights(lighting, getConditionContext(), quality, getActivePlayerLight(), lightingClock().now());
    packLightUniforms(active.map((light) => projectLight(light, view)), data);
    shared.uLightCount.value = data.count;
  });

  return { lighting, shared, dark, emissive };
}
