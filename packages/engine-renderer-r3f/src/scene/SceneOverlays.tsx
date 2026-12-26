"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, MeshBasicMaterial, SRGBColorSpace, type ShaderMaterial, type Texture } from "three";

import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type SceneOverlay,
} from "@pointclick-engine/engine-core";
import { PackedTextureLoader } from "./imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { createLightingMaterial, syncLightCount, type SharedLightingUniforms } from "../lighting/lightingMaterial";
import { useShadowCount } from "../lighting/planeShadows";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { filterVisibleOverlays, overlayRenderOrder } from "./visibleOverlays";
import { overlayFrame, overlayOpacity, overlayPlacement } from "./overlayAnimation";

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
  backgroundDark = null,
  backgroundEmissive = null,
  lightingQuality = "medium",
}: {
  width: number;
  height: number;
  /** Uniformes de luz del fondo; con ellos las capas usan su composicion y el foco por capas. */
  lighting?: SharedLightingUniforms | null;
  /** Version oscura del fondo (con `lighting` en la escena): la de las capas en la oscuridad. */
  backgroundDark?: Texture | null;
  /** Mascara emisiva del fondo (con `lighting`): lo que brilla de las capas. */
  backgroundEmissive?: Texture | null;
  lightingQuality?: LightingQuality;
}) {
  const allOverlays = useSceneStore((s) => s.scene.overlays);
  const visible = useVisibleOverlays();
  const [textures, setTextures] = useState<Record<string, Texture>>({});
  const sceneId = useSceneStore((s) => s.sceneId);
  const elapsed = useRef(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => { elapsed.current = 0; }, [sceneId]);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const imageKey = (allOverlays ?? []).flatMap((o) => [o.image, ...(o.animation?.frames ?? [])]).join("\n");
  useEffect(() => {
    const images = imageKey ? [...new Set(imageKey.split("\n"))] : [];
    const loader = new PackedTextureLoader();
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
          tex.colorSpace = SRGBColorSpace;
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

  // Foco por capas: una capa de fondo usa el radio `background`; una de primer plano, `foreground`.
  const focusActive = useFocusActive();
  // Una capa es parte del fondo: recibe las sombras de los planos como él (ADR-0017).
  const shadows = useShadowCount(lightingQuality);
  // Un material con luz por textura de capa (comparten los uniformes de luz del fondo).
  const materials = useMemo(() => {
    const out: Record<string, ShaderMaterial | MeshBasicMaterial> = {};
    for (const overlay of allOverlays ?? []) {
      const tex = textures[overlay.image];
      if (!tex) continue;
      out[overlay.id] = lighting
        ? createLightingMaterial(lighting, {
            lit: tex,
            transparent: true,
            rect: overlay.rect,
            // Una capa es un estado del fondo: en la oscuridad usa la version oscura del fondo, y
            // brilla donde brilla el fondo (el goteo de lava del heap).
            dark: backgroundDark,
            darkFromFrame: true,
            emissive: backgroundEmissive,
            emissiveFromFrame: true,
            blur: focusActive,
            shadows,
          })
        : new MeshBasicMaterial({ map: tex, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false });
    }
    return out;
  }, [lighting, backgroundDark, backgroundEmissive, textures, allOverlays, focusActive, shadows]);
  useEffect(
    () => () => {
      for (const m of Object.values(materials)) m.dispose();
    },
    [materials],
  );

  useFrame((_state, delta) => {
    if (!document.hidden) elapsed.current += Math.min(delta, 0.1) * 1000;
    const focus = focusActive ? readFocus() : null;
    const blur = BLUR_QUALITY[lightingQuality];
    for (const overlay of visible) {
      const material = materials[overlay.id];
      if (!material) continue;
      // Esperar todos los frames evita un destello de fallback durante la precarga.
      const ready = overlay.animation?.frames.every((url) => textures[url]) ?? true;
      const texture = textures[ready ? overlayFrame(overlay, elapsed.current, reducedMotion) : overlay.image];
      const opacity = overlayOpacity(overlay, elapsed.current, reducedMotion);
      if (material instanceof MeshBasicMaterial) {
        material.map = texture ?? textures[overlay.image]!;
        material.opacity = opacity;
        continue;
      }
      syncLightCount(material);
      material.uniforms.uLit.value = texture ?? textures[overlay.image];
      material.uniforms.uLayerOpacity.value = opacity;
      const radius = focus ? (overlay.layer === "foreground" ? focus.foreground : focus.background) : 0;
      const [u, v] = fullscreenBlurUv(radius);
      material.uniforms.uBlur.value.set(u / (overlay.rect?.[2] ?? 1), v / (overlay.rect?.[3] ?? 1));
      material.uniforms.uBlurTaps.value = blur.taps;
      material.uniforms.uBlurBias.value = blur.bias;
    }
  });

  return (
    <>
      {visible.map((overlay, index) => {
        const texture = textures[overlay.image];
        if (!texture) return null;
        const material = materials[overlay.id];
        if (!material) return null;
        const placement = overlayPlacement(overlay.rect, width, height);
        return (
          <mesh
            key={overlay.id}
            position={[placement.x, placement.y, OVERLAY_Z_STEP * (index + 1)]}
            renderOrder={overlayRenderOrder(index)}
            frustumCulled={false}
            raycast={() => null}
          >
            <planeGeometry args={[placement.width, placement.height]} />
            <primitive object={material} attach="material" />
          </mesh>
        );
      })}
    </>
  );
}
