"use client";

import { useMemo, useRef, useState } from "react";
import { DoubleSide, MeshBasicMaterial, NearestFilter, SRGBColorSpace, type ShaderMaterial, type Texture } from "three";

import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type SceneOverlay,
} from "@pointclick-engine/engine-core";
import { useEffect, useFrame } from "../game";
import { PackedTextureLoader } from "./imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { createLightingMaterial, syncLightCount, type SharedLightingUniforms } from "../lighting/lightingMaterial";
import { useShadowCount } from "../lighting/planeShadows";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { filterVisibleOverlays, overlayRenderOrder } from "./visibleOverlays";
import { getStudioOverrides } from "../viewport/studioOverrides";
import { overlayFrame, overlayOpacity, overlayPlacement } from "./overlayAnimation";

const NO_OVERLAYS: SceneOverlay[] = [];
/** Distance of each layer from the background, towards the camera (local units of the plane). */
const OVERLAY_Z_STEP = 0.01;

/** Visible layers of the active scene; worked out again when the state changes. */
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
 * Planes of the layers of the scene (`scene.overlays`). They go inside the plane of the background, so they inherit its position, turn and size. The
 * textures of every layer are loaded on mounting, visible or not, so that a layer does not flicker when its condition comes to hold. They take no
 * clicks and do not collide. With `lighting` (the scene has light) they use the same composition as the background, so that the layers do not shine
 * in the dark.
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
  /** Light uniforms of the background; with them the layers use its composition and the layered focus. */
  lighting?: SharedLightingUniforms | null;
  /** Dark version of the background (with `lighting` in the scene): that of the layers in the dark. */
  backgroundDark?: Texture | null;
  /** Emissive mask of the background (with `lighting`): what shines in the layers. */
  backgroundEmissive?: Texture | null;
  lightingQuality?: LightingQuality;
}) {
  const allOverlays = useSceneStore((s) => s.scene.overlays);
  const sharp = useSceneStore((s) => s.scene.pixelArt !== undefined);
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
          if (sharp) {
            tex.magFilter = tex.minFilter = NearestFilter;
            tex.generateMipmaps = false;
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
  }, [imageKey, sharp]);

  // Layered focus: a background layer uses the radius `background`; one in the foreground, `foreground`.
  const focusActive = useFocusActive();
  // A layer is part of the background: it receives the shadows of the planes like it (ADR-0017).
  const shadows = useShadowCount(lightingQuality);
  // One lit material per layer texture (they share the light uniforms of the background).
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
            // A layer is a state of the background: in the dark it uses the dark version of the background, and shines where the background shines.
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
    if (!document.hidden && getStudioOverrides().time) elapsed.current += Math.min(delta, 0.1) * 1000;
    const focus = focusActive ? readFocus() : null;
    const blur = BLUR_QUALITY[lightingQuality];
    for (const overlay of visible) {
      const material = materials[overlay.id];
      if (!material) continue;
      // Waiting for every frame avoids a flash of the fallback while loading.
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
