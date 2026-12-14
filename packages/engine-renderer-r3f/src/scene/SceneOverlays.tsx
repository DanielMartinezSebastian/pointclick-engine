"use client";

import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, TextureLoader, type ShaderMaterial, type Texture } from "three";

import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type SceneOverlay,
} from "@pointclick-engine/engine-core";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { createLightingMaterial, type SharedLightingUniforms } from "../lighting/lightingMaterial";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { filterVisibleOverlays, overlayRenderOrder } from "./visibleOverlays";

const NO_OVERLAYS: SceneOverlay[] = [];
/** Separacion de cada capa sobre el fondo, hacia la camara (unidades locales del plano). */
const OVERLAY_Z_STEP = 0.01;

/** Capas visibles de la escena activa; se recalcula al cambiar el estado. */
export function useVisibleOverlays(): SceneOverlay[] {
  const overlays = useSceneStore((s) => s.scene.overlays);
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(
    () =>
      overlays?.length
        ? filterVisibleOverlays(overlays, { flags, inventory, placedItems, sceneId, visitedSceneIds })
        : NO_OVERLAYS,
    [overlays, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
}

/**
 * Planos de las capas de la escena (`scene.overlays`). Va dentro del plano del fondo, asi que
 * hereda su posicion, giro y tamano. Carga las texturas de todas las capas de la escena al
 * montarse, visibles o no, para que una capa no parpadee al cumplirse su condicion.
 * No recibe clicks ni tiene colision. Con `lighting` (la escena tiene luz) usa la misma
 * composicion que el fondo, para que las capas no brillen en la oscuridad.
 */
export function SceneOverlayPlanes({
  width,
  height,
  lighting = null,
  lightingQuality = "medium",
}: {
  width: number;
  height: number;
  /** Uniformes de luz del fondo; con ellos las capas usan su composicion y el foco por capas. */
  lighting?: SharedLightingUniforms | null;
  lightingQuality?: LightingQuality;
}) {
  const allOverlays = useSceneStore((s) => s.scene.overlays);
  const visible = useVisibleOverlays();
  const [textures, setTextures] = useState<Record<string, Texture>>({});

  const imageKey = (allOverlays ?? []).map((o) => o.image).join("\n");
  useEffect(() => {
    const images = imageKey ? [...new Set(imageKey.split("\n"))] : [];
    const loader = new TextureLoader();
    const loaded: Texture[] = [];
    let mounted = true;
    for (const image of images) {
      loader.load(
        image,
        (tex) => {
          if (!mounted) {
            tex.dispose();
            return;
          }
          loaded.push(tex);
          setTextures((prev) => ({ ...prev, [image]: tex }));
        },
        undefined,
        (err) => console.warn(`SceneOverlayPlanes: texture load error (${image})`, err),
      );
    }
    return () => {
      mounted = false;
      for (const tex of loaded) tex.dispose();
      setTextures({});
    };
  }, [imageKey]);

  // Un material con luz por textura de capa (comparten los uniformes de luz del fondo).
  const lightingMaterials = useMemo(() => {
    if (!lighting) return null;
    const out: Record<string, ShaderMaterial> = {};
    for (const [image, tex] of Object.entries(textures)) {
      out[image] = createLightingMaterial(lighting, { lit: tex, transparent: true });
    }
    return out;
  }, [lighting, textures]);
  useEffect(
    () => () => {
      for (const m of Object.values(lightingMaterials ?? {})) m.dispose();
    },
    [lightingMaterials],
  );

  // Foco por capas: una capa de fondo usa el radio `background`; una de primer plano, `foreground`.
  const focusActive = useFocusActive();
  useFrame(() => {
    if (!lightingMaterials) return;
    const focus = focusActive ? readFocus() : null;
    const blur = BLUR_QUALITY[lightingQuality];
    for (const overlay of visible) {
      const material = lightingMaterials[overlay.image];
      if (!material) continue;
      const radius = focus ? (overlay.layer === "foreground" ? focus.foreground : focus.background) : 0;
      const [u, v] = fullscreenBlurUv(radius);
      material.uniforms.uBlur.value.set(u, v);
      material.uniforms.uBlurTaps.value = blur.taps;
      material.uniforms.uBlurBias.value = blur.bias;
    }
  });

  return (
    <>
      {visible.map((overlay, index) => {
        const texture = textures[overlay.image];
        if (!texture) return null;
        const litMaterial = lightingMaterials?.[overlay.image];
        return (
          <mesh
            key={overlay.id}
            position={[0, 0, OVERLAY_Z_STEP * (index + 1)]}
            renderOrder={overlayRenderOrder(index)}
            frustumCulled={false}
            raycast={() => null}
          >
            <planeGeometry args={[width, height]} />
            {litMaterial ? (
              <primitive object={litMaterial} attach="material" />
            ) : (
              <meshBasicMaterial
                map={texture}
                side={DoubleSide}
                transparent
                depthTest={false}
                depthWrite={false}
              />
            )}
          </mesh>
        );
      })}
    </>
  );
}
