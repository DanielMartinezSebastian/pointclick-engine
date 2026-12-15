"use client";

import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace, TextureLoader, type ShaderMaterial, type Texture } from "three";
import {
  planeFocusRadius,
  planeParallaxShift,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  visiblePlanes,
  type PlaneMask,
  type ScenePlane,
} from "@pointclick-engine/engine-core";

import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { createLightingMaterial, type SharedLightingUniforms } from "../lighting/lightingMaterial";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { lightingClock } from "../lighting/playerLight";
import { getCameraFollowOffset, planeRenderOrder } from "./cameraFollow";
import { advanceLivingTime, usePrefersReducedMotion } from "./livingClock";
import { overlayPlacement } from "./overlayAnimation";
import { createFlowMap, PlaneGlyphs } from "./PlaneGlyphs";

const NO_PLANES: ScenePlane[] = [];
const FULL_FRAME: [number, number, number, number] = [0, 0, 1, 1];
/** Resolucion de la textura de un recorte (proporcion del fondo). */
const MASK_SIZE: [number, number] = [1024, 576];

/** Planos visibles de la escena activa; se recalcula al cambiar el estado. */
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

/** Textura del recorte: el polígono en blanco sobre negro, con la orientacion de las imagenes. */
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
 * Planos de la escena (`scene.planes`, ADR-0015). Van dentro del plano del fondo, con su encuadre:
 * cada uno es su imagen (o el propio fondo, si no tiene) recortada por `mask`, desplazada cada
 * frame con el parallax de su `depth` y pintada en el orden de los pies (`planeRenderOrder`).
 * Usan la composicion de luz y foco del fondo, asi que las luces y el desenfoque siguen al plano.
 * No reciben clicks: lo que es clicable va en hotspots con `plane`.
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
  /** Uniformes de luz del fondo (neutros si la escena no tiene `lighting`). */
  lighting: SharedLightingUniforms;
  /** Texturas del fondo, para los planos sin imagen. */
  background: { lit: Texture; dark: Texture | null; emissive: Texture | null };
  /** Si la escena tiene `lighting` (entonces cuentan `dark` y `emissive` de los planos). */
  hasLighting?: boolean;
  lightingQuality?: LightingQuality;
}) {
  const allPlanes = useSceneStore((s) => s.scene.planes) ?? NO_PLANES;
  const visible = useVisiblePlanes();
  const [textures, setTextures] = useState<Record<string, Texture>>({});

  // Imagen, version oscura y mascara emisiva de cada plano (la emisiva es una mascara: sin sRGB).
  const imageKey = allPlanes.flatMap((p) => [p.image, p.dark].filter((u): u is string => !!u)).join("\n");
  const emissiveKey = allPlanes.flatMap((p) => (p.emissive ? [p.emissive] : [])).join("\n");
  useEffect(() => {
    const colorImages = new Set(imageKey ? imageKey.split("\n") : []);
    const images = [...new Set([...colorImages, ...(emissiveKey ? emissiveKey.split("\n") : [])])];
    const loader = new TextureLoader();
    const loaded: Texture[] = [];
    let mounted = true;
    for (const image of images) {
      loader.load(
        image,
        (tex) => {
          if (!mounted) return tex.dispose();
          if (colorImages.has(image)) tex.colorSpace = SRGBColorSpace;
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
  }, [imageKey, emissiveKey]);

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

  // Capas vivas con flujo: su mapa (dirección y fuerza por texel).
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

  const materials = useMemo(() => {
    const out: Record<string, ShaderMaterial> = {};
    for (const plane of allPlanes) {
      const own = plane.image ? textures[plane.image] : null;
      if (plane.image && !own) continue;
      // Con luz en la escena, la imagen del plano usa sus propias capas oscura y emisiva (si
      // las tiene); un plano recortado del fondo, las del fondo.
      const lit = hasLighting;
      // Un plano con imagen a la profundidad del fondo y sin version oscura propia es arte del
      // fondo (un estado recortado): usa la version oscura del fondo en su sitio del encuadre.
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
      });
    }
    return out;
  }, [allPlanes, textures, masks, flowMaps, lighting, hasLighting, background.lit, background.dark, background.emissive]);
  useEffect(() => () => {
    for (const m of Object.values(materials)) m.dispose();
  }, [materials]);

  const focusActive = useFocusActive();
  const reducedMotion = usePrefersReducedMotion();
  useFrame(() => {
    // Tiempo de las capas vivas: quieto con movimiento reducido o con la pestaña oculta.
    const t = advanceLivingTime(lightingClock().now(), !reducedMotion && !document.hidden) / 1000;
    const offset = getCameraFollowOffset();
    const focus = focusActive ? readFocus() : null;
    const blur = BLUR_QUALITY[lightingQuality];
    for (const plane of visible) {
      const material = materials[plane.id];
      if (!material) continue;
      const [sx, sy] = planeParallaxShift(plane.depth, offset);
      // El contenido se desplaza en UV de su malla (que mide `rect`); el recorte, en UV del encuadre.
      const [, , rw, rh] = plane.rect ?? FULL_FRAME;
      material.uniforms.uContentShift.value.set(sx / (width * rw), sy / (height * rh));
      // Un plano de detras se ve por un hueco del fondo: el recorte no se mueve con el.
      if (plane.depth < 0) material.uniforms.uClipShift.value.set(0, 0);
      else material.uniforms.uClipShift.value.set(sx / width, sy / height);
      const [u, v] = fullscreenBlurUv(planeFocusRadius(plane, focus));
      material.uniforms.uBlur.value.set(u, v);
      material.uniforms.uBlurTaps.value = blur.taps;
      material.uniforms.uBlurBias.value = blur.bias;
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
        const placement = overlayPlacement(plane.rect, width, height);
        return (
          <mesh
            key={plane.id}
            position={[placement.x, placement.y, 0.02 + index * 0.001]}
            renderOrder={planeRenderOrder(plane, index)}
            frustumCulled={false}
            raycast={() => null}
          >
            <planeGeometry args={[placement.width, placement.height]} />
            <primitive object={material} attach="material" />
            {plane.living?.glyphs && (
              <PlaneGlyphs plane={plane} width={width} height={height} renderOrder={planeRenderOrder(plane, index) + 0.0001} />
            )}
          </mesh>
        );
      })}
    </>
  );
}
