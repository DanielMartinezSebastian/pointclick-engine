"use client";

import { useEffect, useMemo, useState } from "react";
import { DoubleSide, TextureLoader, type Texture } from "three";

import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type SceneOverlay,
} from "@pointclick-engine/engine-core";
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
 * No recibe clicks ni tiene colision.
 */
export function SceneOverlayPlanes({ width, height }: { width: number; height: number }) {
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

  return (
    <>
      {visible.map((overlay, index) => {
        const texture = textures[overlay.image];
        if (!texture) return null;
        return (
          <mesh
            key={overlay.id}
            position={[0, 0, OVERLAY_Z_STEP * (index + 1)]}
            renderOrder={overlayRenderOrder(index)}
            frustumCulled={false}
            raycast={() => null}
          >
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial
              map={texture}
              side={DoubleSide}
              transparent
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </>
  );
}
